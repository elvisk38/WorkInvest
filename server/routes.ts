import type { Express } from "express";
import type { Server } from "http";
import { setupAuth, hashPassword } from "./auth";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { initializeTransaction, verifyTransaction, verifyWebhookSignature, getPaystackPublicKey, clearPaystackKeyCache } from "./services/paystack";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupAuth(app);

  // === JOBS ROUTES ===
  app.get(api.jobs.list.path, async (req, res) => {
    const { category, search } = req.query;
    const jobs = await storage.getJobs(
      category as string | undefined, 
      search as string | undefined
    );
    res.json(jobs);
  });

  app.get(api.jobs.myJobs.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const jobs = await storage.getJobsByEmployer(req.user.id);
    res.json(jobs);
  });

  app.post(api.jobs.create.path, async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'employer') {
      return res.status(401).json({ message: "Only employers can post jobs" });
    }
    try {
      const input = api.jobs.create.input.parse(req.body);
      const job = await storage.createJob({ ...input, employerId: req.user.id });
      res.status(201).json(job);
    } catch (e) {
      if (e instanceof z.ZodError) {
        res.status(400).json({ message: e.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  app.get(api.jobs.get.path, async (req, res) => {
    const job = await storage.getJob(parseInt(req.params.id));
    if (!job) return res.status(404).json({ message: "Job not found" });
    res.json(job);
  });

  app.patch(api.jobs.updateStatus.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { status } = req.body;
    const job = await storage.updateJobStatus(parseInt(req.params.id), status);
    res.json(job);
  });

  // === APPLICATIONS ROUTES ===
  app.post(api.applications.create.path, async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'seeker') {
      return res.status(401).json({ message: "Only job seekers can apply" });
    }
    try {
      const input = api.applications.create.input.parse(req.body);
      
      // Validate job exists and is open
      const job = await storage.getJob(input.jobId);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      if (job.status !== 'open') {
        return res.status(400).json({ message: "This job is no longer accepting applications" });
      }
      
      // Check for duplicate application
      const existingApplications = await storage.getApplicationsBySeeker(req.user.id);
      const alreadyApplied = existingApplications.some(app => app.jobId === input.jobId);
      if (alreadyApplied) {
        return res.status(400).json({ message: "You have already applied to this job" });
      }
      
      // Validate CV requirement based on job type
      if (job.jobType !== 'casual' && !input.cvUrl) {
        return res.status(400).json({ message: "CV/Resume is required for professional and contract jobs" });
      }
      
      const application = await storage.createApplication({ ...input, seekerId: req.user.id });
      
      // Notify employer
      await storage.createNotification({
        userId: job.employerId,
        title: "New Application",
        message: `${req.user.fullName} applied for "${job.title}"`,
        type: "info"
      });
      
      res.status(201).json(application);
    } catch (e) {
      console.error("Application error:", e);
      res.status(400).json({ message: "Failed to submit application" });
    }
  });

  app.get(api.applications.listByJob.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const apps = await storage.getApplicationsByJob(parseInt(req.params.id));
    res.json(apps);
  });

  app.get(api.applications.myApplications.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const apps = await storage.getApplicationsBySeeker(req.user.id);
    res.json(apps);
  });

  app.patch(api.applications.updateStatus.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const { status } = req.body;
    const appId = parseInt(req.params.id);
    
    const application = await storage.getApplication(appId);
    if (!application) return res.status(404).json({ message: "Application not found" });
    
    const updated = await storage.updateApplicationStatus(appId, status);

    // Notify seeker about application status change
    const job = await storage.getJob(application.jobId);
    if (job) {
      await storage.createNotification({
        userId: application.seekerId,
        title: status === 'approved' ? "Application Approved!" : "Application Update",
        message: status === 'approved' 
          ? `Congratulations! Your application for "${job.title}" has been approved.`
          : `Your application for "${job.title}" has been ${status}.`,
        type: status === 'approved' ? "success" : status === 'rejected' ? "error" : "info"
      });
    }

    res.json(updated);
  });

  // === JOB WORKFLOW ROUTES ===

  // Employer assigns job to an approved applicant
  app.post("/api/jobs/:id/assign", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'employer') {
      return res.status(401).json({ message: "Only employers can assign jobs" });
    }

    const jobId = parseInt(req.params.id);
    const { applicationId } = req.body;

    const job = await storage.getJob(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (job.employerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to assign this job" });
    }
    if (job.status !== 'open') {
      return res.status(400).json({ message: "Job is not open for assignment" });
    }

    const application = await storage.getApplication(applicationId);
    if (!application || application.jobId !== jobId) {
      return res.status(404).json({ message: "Application not found" });
    }

    // Approve the selected application
    await storage.updateApplicationStatus(applicationId, 'approved');

    // Assign job to the seeker
    const updatedJob = await storage.assignJobToSeeker(jobId, application.seekerId);

    // Notify the seeker
    const seeker = await storage.getUser(application.seekerId);
    await storage.createNotification({
      userId: application.seekerId,
      title: "Job Assigned!",
      message: `You have been assigned to "${job.title}". Please start working and submit when complete.`,
      type: "success"
    });

    res.json(updatedJob);
  });

  // Seeker pays allocation fee to start working on assigned job
  const ALLOCATION_FEE = 100; // KES 100
  app.post("/api/applications/:id/pay-allocation-fee", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'seeker') {
      return res.status(401).json({ message: "Only job seekers can pay allocation fees" });
    }

    const applicationId = parseInt(req.params.id);
    const application = await storage.getApplication(applicationId);
    
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (application.seekerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized" });
    }
    if (application.status !== 'approved') {
      return res.status(400).json({ message: "Application must be approved first" });
    }
    if (application.allocationFeePaid) {
      return res.status(400).json({ message: "Allocation fee already paid" });
    }

    // Verify job is assigned to this seeker
    const job = await storage.getJob(application.jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.assignedSeekerId !== req.user.id) {
      return res.status(400).json({ message: "Job must be assigned to you before paying allocation fee" });
    }

    // Get seeker's wallet
    const seekerWallet = await storage.getUserWallet(req.user.id);
    if (!seekerWallet) {
      return res.status(400).json({ message: "Wallet not found. Please contact support." });
    }
    if (seekerWallet.balance < ALLOCATION_FEE) {
      return res.status(400).json({
        status: "error",
        title: "Insufficient Balance",
        message: `You need KES ${ALLOCATION_FEE} to pay the allocation fee.`,
        currentBalance: seekerWallet.balance,
        suggestion: "Please top up your wallet to proceed."
      });
    }

    // Get platform wallet
    const platformWallet = await storage.getPlatformWallet();
    if (!platformWallet) {
      return res.status(500).json({ message: "Platform wallet not configured" });
    }

    try {
      const reference = `ALLOC-${applicationId}-${Date.now()}`;
      
      // Use atomic transfer for safe money transfer
      const transferResult = await storage.atomicTransfer(
        seekerWallet.id,
        platformWallet.id,
        ALLOCATION_FEE,
        'payment_out',
        reference,
        `Allocation fee for job: ${job.title}`
      );

      if (!transferResult.success) {
        return res.status(400).json({ message: transferResult.message || "Failed to process allocation fee" });
      }

      // Mark allocation fee as paid
      await storage.updateApplicationAllocationFee(applicationId, true);

      // Notify seeker
      await storage.createNotification({
        userId: req.user.id,
        title: "Allocation Fee Paid",
        message: `You have paid KES ${ALLOCATION_FEE} allocation fee for "${job.title}". You can now start working on the job.`,
        type: "success"
      });

      res.json({ success: true, message: "Allocation fee paid successfully. You can now start working." });
    } catch (error) {
      console.error("Error processing allocation fee:", error);
      return res.status(500).json({ message: "Failed to process allocation fee" });
    }
  });

  app.post("/api/applications/:id/pay-allocation-fee-paystack", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'seeker') {
      return res.status(401).json({ message: "Only job seekers can pay allocation fees" });
    }

    const applicationId = parseInt(req.params.id);
    const application = await storage.getApplication(applicationId);

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (application.seekerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized" });
    }
    if (application.status !== 'approved') {
      return res.status(400).json({ message: "Application must be approved first" });
    }
    if (application.allocationFeePaid) {
      return res.status(400).json({ message: "Allocation fee already paid" });
    }

    const job = await storage.getJob(application.jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.assignedSeekerId !== req.user.id) {
      return res.status(400).json({ message: "Job must be assigned to you before paying allocation fee" });
    }

    const email = req.user.email || `${req.user.username}@workinvest.co.ke`;
    const reference = `ALLOC-PS-${applicationId}-${Date.now()}`;

    try {
      const appUrl = process.env.APP_URL || `https://${process.env.REPLIT_DOMAINS?.split(",")[0] || "localhost:5000"}`;
      const paystackRes = await initializeTransaction({
        email,
        amount: ALLOCATION_FEE * 100,
        reference,
        callbackUrl: `${appUrl}/my-applications`,
        metadata: {
          userId: req.user.id,
          applicationId,
          jobId: application.jobId,
          type: "allocation_fee",
        },
      });

      if (!paystackRes.status) {
        return res.status(400).json({ message: paystackRes.message || "Failed to initialize payment" });
      }

      const platformWallet = await storage.getPlatformWallet();
      if (platformWallet) {
        await storage.createTransaction({
          walletId: platformWallet.id,
          type: 'deposit',
          amount: ALLOCATION_FEE * 100,
          reference,
          description: `Allocation fee (pending) - ${job.title}`,
          status: 'pending'
        });
      }

      res.json({
        transactionId: reference,
        accessCode: paystackRes.data.access_code,
      });
    } catch (error: any) {
      console.error("Allocation fee Paystack init error:", error);
      res.status(500).json({ message: error.message || "Payment initialization failed" });
    }
  });

  app.get("/api/applications/:id/verify-allocation-fee", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'seeker') {
      return res.sendStatus(401);
    }

    const applicationId = parseInt(req.params.id);
    const reference = req.query.reference as string;
    if (!reference) {
      return res.status(400).json({ message: "Reference is required" });
    }

    if (!reference.startsWith(`ALLOC-PS-${applicationId}-`)) {
      return res.status(400).json({ message: "Invalid reference for this application" });
    }

    const application = await storage.getApplication(applicationId);
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (application.seekerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const existingTx = await storage.getTransactionByReference(reference);
    if (!existingTx) {
      return res.status(400).json({ message: "No pending payment found for this reference" });
    }
    if (existingTx.status === 'completed') {
      if (!application.allocationFeePaid) {
        await storage.updateApplicationAllocationFee(applicationId, true);
      }
      return res.json({ success: true, alreadyPaid: true });
    }

    try {
      const verification = await verifyTransaction(reference);
      if (verification.data.status !== "success") {
        return res.status(400).json({ message: "Payment not completed" });
      }

      if (verification.data.amount < ALLOCATION_FEE * 100) {
        return res.status(400).json({ message: "Payment amount insufficient" });
      }

      const metadata = verification.data.metadata || {};
      if (metadata.type !== "allocation_fee" || String(metadata.applicationId) !== String(applicationId)) {
        return res.status(400).json({ message: "Payment metadata does not match this application" });
      }

      const platformWallet = await storage.getPlatformWallet();
      if (platformWallet) {
        await storage.updateTransactionStatus(existingTx.id, 'completed', `Allocation fee via Paystack - Job application #${applicationId}`);
        await storage.updateWalletBalance(platformWallet.userId, ALLOCATION_FEE * 100);
      }

      await storage.updateApplicationAllocationFee(applicationId, true);

      const job = await storage.getJob(application.jobId);
      await storage.createNotification({
        userId: req.user.id,
        title: "Allocation Fee Paid",
        message: `You have paid KES ${ALLOCATION_FEE} allocation fee for "${job?.title || 'the job'}". You can now start working.`,
        type: "success"
      });

      res.json({ success: true, message: "Allocation fee paid successfully via Paystack." });
    } catch (error: any) {
      console.error("Allocation fee verify error:", error);
      res.status(500).json({ message: error.message || "Verification failed" });
    }
  });

  // Seeker submits completed work
  app.post("/api/jobs/:id/submit", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'seeker') {
      return res.status(401).json({ message: "Only job seekers can submit work" });
    }

    const jobId = parseInt(req.params.id);
    const { submissionNotes } = req.body;

    const job = await storage.getJob(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (job.assignedSeekerId !== req.user.id) {
      return res.status(403).json({ message: "You are not assigned to this job" });
    }
    if (job.status !== 'assigned') {
      return res.status(400).json({ message: "Job is not in assigned status" });
    }

    const updatedJob = await storage.updateJobStatus(jobId, 'submitted');

    // Notify the employer
    await storage.createNotification({
      userId: job.employerId,
      title: "Work Submitted",
      message: `Work has been submitted for "${job.title}". Please review and approve.`,
      type: "info"
    });

    res.json(updatedJob);
  });

  // Employer approves or rejects submitted work
  app.post("/api/jobs/:id/review", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'employer') {
      return res.status(401).json({ message: "Only employers can review work" });
    }

    const jobId = parseInt(req.params.id);
    const { approved, feedback } = req.body;

    const job = await storage.getJob(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (job.employerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to review this job" });
    }
    if (job.status !== 'submitted') {
      return res.status(400).json({ message: "Job has not been submitted yet" });
    }

    const newStatus = approved ? 'approved' : 'rejected';
    const updatedJob = await storage.updateJobStatus(jobId, newStatus);

    // Notify the seeker
    if (job.assignedSeekerId) {
      await storage.createNotification({
        userId: job.assignedSeekerId,
        title: approved ? "Work Approved!" : "Work Needs Revision",
        message: approved 
          ? `Your work on "${job.title}" has been approved. Payment will be processed shortly.`
          : `Your work on "${job.title}" needs revision. ${feedback || 'Please check with the employer.'}`,
        type: approved ? "success" : "warning"
      });
    }

    res.json(updatedJob);
  });

  // Employer pays the seeker for completed work
  app.post("/api/jobs/:id/pay", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'employer') {
      return res.status(401).json({ message: "Only employers can process payments" });
    }

    const jobId = parseInt(req.params.id);
    // SECURITY: Ignore client-supplied amount - always use job.budget from database

    const job = await storage.getJob(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (job.employerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to pay for this job" });
    }
    if (job.status !== 'approved') {
      return res.status(400).json({ message: "Work must be approved before payment" });
    }
    if (job.isPaid) {
      return res.status(400).json({ message: "This job has already been paid" });
    }
    if (!job.assignedSeekerId) {
      return res.status(400).json({ message: "No seeker assigned to this job" });
    }

    // SECURITY: Always use job budget from database, never client input
    const paymentAmount = job.budget;

    const result = await storage.processJobPayment(
      req.user.id,
      job.assignedSeekerId,
      jobId,
      paymentAmount
    );

    if (!result.success) {
      return res.status(400).json({ message: result.message });
    }

    // Mark job as completed
    await storage.updateJobStatus(jobId, 'completed');

    // Notify the seeker
    await storage.createNotification({
      userId: job.assignedSeekerId,
      title: "Payment Received!",
      message: `You received KES ${(paymentAmount / 100).toLocaleString()} for completing "${job.title}".`,
      type: "success"
    });

    res.json({ message: "Payment processed successfully", jobId });
  });

  // === WALLET ROUTES ===
  app.get(api.wallet.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    let wallet = await storage.getWallet(req.user.id);
    if (!wallet) {
      wallet = await storage.createWallet(req.user.id);
    }
    
    const transactions = await storage.getTransactions(wallet.id);
    res.json({ ...wallet, transactions });
  });

  app.get("/api/paystack/public-key", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const publicKey = await getPaystackPublicKey();
    if (!publicKey) {
      return res.status(500).json({ message: "Payment system not configured" });
    }
    res.json({ publicKey });
  });

  app.post(api.wallet.deposit.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { amount } = req.body;

    if (!amount || amount < 10) {
      return res.status(400).json({ message: "Minimum deposit is KES 10" });
    }

    let wallet = await storage.getWallet(req.user.id);
    if (!wallet) {
      wallet = await storage.createWallet(req.user.id);
    }

    const email = req.user.email || `${req.user.username}@workinvest.co.ke`;
    const reference = `WI-DEP-${req.user.id}-${Date.now()}`;
    const appUrl = process.env.APP_URL || `https://${process.env.REPLIT_DOMAINS?.split(",")[0] || "localhost:5000"}`;
    const callbackUrl = `${appUrl}/wallet?deposit=callback`;

    try {
      const paystackRes = await initializeTransaction({
        email,
        amount: amount * 100,
        reference,
        callbackUrl,
        metadata: {
          userId: req.user.id,
          walletId: wallet.id,
          type: "wallet_deposit",
        },
      });

      if (!paystackRes.status) {
        return res.status(400).json({ message: paystackRes.message || "Failed to initialize payment" });
      }

      await storage.createTransaction({
        walletId: wallet.id,
        type: 'deposit',
        amount: amount * 100,
        reference,
        description: `Paystack deposit (pending)`,
        status: 'pending'
      });

      res.json({
        message: "Payment initialized",
        transactionId: reference,
        authorizationUrl: paystackRes.data.authorization_url,
        accessCode: paystackRes.data.access_code,
      });
    } catch (error: any) {
      console.error("Paystack init error:", error);
      res.status(500).json({ message: error.message || "Payment initialization failed" });
    }
  });

  app.get("/api/wallet/verify-deposit", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const reference = req.query.reference as string;
    if (!reference) {
      return res.status(400).json({ message: "Reference is required" });
    }

    try {
      const verification = await verifyTransaction(reference);

      if (!verification.status || verification.data.status !== "success") {
        return res.status(400).json({ message: "Payment not successful", status: verification.data?.status });
      }

      const userId = Number(verification.data.metadata?.userId);

      if (userId !== Number(req.user.id)) {
        return res.status(403).json({ message: "Not authorized to verify this transaction" });
      }

      const amountInCents = verification.data.amount;
      
      const existingTx = await storage.getTransactionByReference(reference);
      if (existingTx && existingTx.status !== 'pending') {
        return res.json({ message: "Deposit already credited", alreadyCredited: true, amount: existingTx.amount });
      }

      if (existingTx && existingTx.amount !== amountInCents) {
        console.error(`Paystack amount mismatch: expected ${existingTx.amount}, got ${amountInCents} for ref ${reference}`);
        return res.status(400).json({ message: "Payment amount mismatch. Please contact support." });
      }

      const credited = await storage.creditWalletDeposit(reference, req.user.id, amountInCents, `Paystack deposit via ${verification.data.channel}`);

      if (credited.success && !credited.alreadyCredited) {
        await storage.createNotification({
          userId: req.user.id,
          title: "Deposit Successful",
          message: `KES ${(amountInCents / 100).toLocaleString()} has been added to your wallet.`,
          type: "success"
        });
      }

      res.json({ message: "Deposit verified and credited", amount: amountInCents, alreadyCredited: credited.alreadyCredited });
    } catch (error: any) {
      console.error("Paystack verify error:", error);
      res.status(500).json({ message: error.message || "Verification failed" });
    }
  });

    app.post("/api/paystack/webhook", async (req, res) => {
      console.log("Paystack webhook received");

      if (!process.env.PAYSTACK_SECRET_KEY) {
        console.error("PAYSTACK_SECRET_KEY not configured");
        return res.sendStatus(500);
      }
    

    const signature = req.headers["x-paystack-signature"] as string;
    if (!signature) {
      return res.sendStatus(400);
    }

    const rawBody = (req as any).rawBody ? (req as any).rawBody.toString() : JSON.stringify(req.body);
    if (!(await verifyWebhookSignature(rawBody, signature))) {
      console.error("Paystack webhook: signature verification failed");
      return res.sendStatus(401);
    }

    const event = req.body;
    if (event.event === "charge.success") {
      const data = event.data;
      const reference = data.reference;
      const metadata = data.metadata || {};

      if (metadata.type === "wallet_deposit" && metadata.userId && metadata.walletId) {
        try {
          const credited = await storage.creditWalletDeposit(reference, metadata.userId, data.amount, `Paystack deposit via ${data.channel}`);
          if (credited.success && !credited.alreadyCredited) {
            await storage.createNotification({
              userId: metadata.userId,
              title: "Deposit Successful",
              message: `KES ${(data.amount / 100).toLocaleString()} has been added to your wallet.`,
              type: "success"
            });
          }
        } catch (err) {
          console.error("Paystack webhook processing error:", err);
        }
      }
    }

    res.sendStatus(200);
  });

  app.post(api.wallet.withdraw.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { amount, phoneNumber } = req.body;
    
    const wallet = await storage.getWallet(req.user.id);
    if (!wallet) return res.status(404).json({ message: "Wallet not found" });

    if (wallet.balance < amount * 100) {
      return res.status(400).json({ message: "Insufficient funds" });
    }

    await storage.updateWalletBalance(req.user.id, -(amount * 100));
    await storage.createTransaction({
      walletId: wallet.id,
      type: 'withdrawal',
      amount: amount * 100,
      reference: `WITHDRAW-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
      description: `Withdrawal to ${phoneNumber}`,
      status: 'completed'
    });

    res.json({ message: "Withdrawal initiated", transactionId: "WITHDRAW-DEMO" });
  });

  // === NOTIFICATIONS ROUTES ===
  app.get(api.notifications.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const notifications = await storage.getNotifications(req.user.id);
    res.json(notifications);
  });

  app.patch(api.notifications.markRead.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const notification = await storage.markNotificationRead(parseInt(req.params.id));
    res.json(notification);
  });

  // === STATS ROUTE ===
  app.get(api.stats.dashboard.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const allJobs = await storage.getJobs();
    const wallet = await storage.getWallet(req.user.id);
    
    let myApplications: any[] = [];
    let myJobs: any[] = [];
    
    if (req.user.role === 'seeker') {
      myApplications = await storage.getApplicationsBySeeker(req.user.id);
    } else if (req.user.role === 'employer') {
      myJobs = await storage.getJobsByEmployer(req.user.id);
    }

    const totalEarnings = wallet ? await storage.getTotalEarnings(wallet.id) : 0;

    res.json({
      totalJobs: req.user.role === 'employer' ? myJobs.length : allJobs.filter(j => j.status === 'open').length,
      activeJobs: req.user.role === 'employer' 
        ? myJobs.filter(j => j.status !== 'completed').length 
        : myApplications.filter(a => a.status === 'approved').length,
      totalApplications: myApplications.length,
      walletBalance: wallet?.balance || 0,
      totalEarnings
    });
  });

  // === ESCROW ROUTES ===
  
  // Initialize escrow for a job
  app.post("/api/escrow/initialize", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'employer') {
      return res.status(401).json({ message: "Only employers can initialize escrow" });
    }
    
    try {
      const { jobId } = req.body;
      const job = await storage.getJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      if (job.employerId !== req.user.id) {
        return res.status(403).json({ message: "You don't own this job" });
      }
      
      // Check if escrow already exists
      const existingFunding = await storage.getEscrowFunding(jobId);
      if (existingFunding) {
        return res.status(400).json({ message: "Escrow already initialized for this job", funding: existingFunding });
      }
      
      // Create escrow wallet
      const escrowWallet = await storage.createEscrowWallet(jobId);
      
      // Create escrow funding record
      const funding = await storage.createEscrowFunding(
        jobId,
        req.user.id,
        escrowWallet.id,
        job.budget
      );
      
      res.status(201).json({ 
        message: "Escrow initialized successfully",
        funding,
        escrowWallet 
      });
    } catch (e) {
      console.error("Initialize escrow error:", e);
      res.status(500).json({ message: "Failed to initialize escrow" });
    }
  });

  // Get escrow status for a job
  app.get("/api/escrow/:jobId/status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const jobId = parseInt(req.params.jobId as string);
    const funding = await storage.getEscrowFunding(jobId);
    
    if (!funding) {
      return res.json({ status: 'not_initialized', funded: false, balance: 0 });
    }
    
    const escrowWallet = await storage.getWalletById(funding.escrowWalletId);
    
    res.json({
      status: funding.status,
      funded: funding.status === 'funded',
      balance: escrowWallet?.balance || 0,
      amount: funding.amount,
      fundedAt: funding.fundedAt,
      pesapalVerified: funding.pesapalVerified
    });
  });

  // Pesapal IPN callback (webhook)
  app.post("/api/pesapal/ipn", async (req, res) => {
    try {
      const { OrderTrackingId, OrderMerchantReference, OrderNotificationType } = req.body;
      
      console.log("Pesapal IPN received:", { OrderTrackingId, OrderMerchantReference, OrderNotificationType });
      
      if (OrderNotificationType !== 'IPNCHANGE') {
        return res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
      }
      
      // Find escrow funding by order ID FIRST to validate the reference
      const funding = await storage.getEscrowFundingByOrderId(OrderMerchantReference);
      if (!funding) {
        console.log("Escrow funding not found for order:", OrderMerchantReference);
        return res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
      }
      
      // IDEMPOTENCY: Check if already funded to prevent double-crediting
      if (funding.status === 'funded') {
        console.log("Escrow already funded, ignoring duplicate IPN:", OrderMerchantReference);
        return res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
      }
      
      // Import pesapal service dynamically to avoid startup issues
      const { verifyTransaction } = await import("./services/pesapal");
      
      // Verify transaction with Pesapal API
      const verification = await verifyTransaction(OrderTrackingId);
      
      if (!verification.verified) {
        console.log("Pesapal transaction not verified:", verification);
        return res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
      }
      
      // AMOUNT VALIDATION: Verify paid amount matches expected escrow amount
      const paidAmount = Math.round((verification.amount || 0) * 100); // Convert to cents
      const expectedAmount = funding.amount;
      
      if (paidAmount < expectedAmount) {
        console.error(`Amount mismatch: Paid ${paidAmount}, Expected ${expectedAmount} for order ${OrderMerchantReference}`);
        // Update funding status to reflect partial payment
        await storage.updateEscrowFundingStatus(funding.id, 'failed', {
          pesapalTrackingId: OrderTrackingId,
          pesapalVerified: false
        });
        
        await storage.createNotification({
          userId: funding.employerId,
          title: "Payment Mismatch",
          message: `Your payment was less than expected. Please contact support.`,
          type: "error"
        });
        
        return res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
      }
      
      // MERCHANT REFERENCE VALIDATION: Double-check the order reference matches
      if (verification.merchantReference && verification.merchantReference !== OrderMerchantReference) {
        console.error(`Reference mismatch: IPN ${OrderMerchantReference}, Verified ${verification.merchantReference}`);
        return res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
      }
      
      // Fund the escrow
      const result = await storage.fundEscrow(
        funding.id,
        OrderTrackingId,
        verification.transactionId,
        verification.paymentMethod
      );
      
      if (result.success) {
        // Notify employer
        await storage.createNotification({
          userId: funding.employerId,
          title: "Escrow Funded",
          message: `Your escrow for job has been funded successfully via ${verification.paymentMethod}`,
          type: "success"
        });
      }
      
      res.json({ orderNotificationType: "IPNCHANGE", orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 });
    } catch (e) {
      console.error("Pesapal IPN error:", e);
      res.status(500).json({ message: "IPN processing failed" });
    }
  });

  // Release escrow to seeker (after job approval)
  app.post("/api/escrow/:jobId/release", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const jobId = parseInt(req.params.jobId as string);
    const job = await storage.getJob(jobId);
    
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    
    // Only employer or admin can release escrow
    if (req.user.role !== 'admin' && job.employerId !== req.user.id) {
      return res.status(403).json({ message: "You don't have permission to release escrow" });
    }
    
    // Job must be approved
    if (job.status !== 'approved') {
      return res.status(400).json({ message: "Job must be approved before releasing escrow" });
    }
    
    if (!job.assignedSeekerId) {
      return res.status(400).json({ message: "No seeker assigned to this job" });
    }
    
    if (job.isPaid) {
      return res.status(400).json({ message: "Escrow already released for this job" });
    }
    
    const result = await storage.releaseEscrowWithCommission(jobId, job.assignedSeekerId);
    
    if (result.success) {
      // Notify seeker
      await storage.createNotification({
        userId: job.assignedSeekerId,
        title: "Payment Received",
        message: `You received KES ${(result.seekerAmount! / 100).toLocaleString()} for completing "${job.title}"`,
        type: "success"
      });
      
      res.json({ 
        message: "Escrow released successfully",
        seekerAmount: result.seekerAmount,
        platformFee: result.platformFee
      });
    } else {
      res.status(400).json({ message: result.message });
    }
  });

  // Refund escrow to employer
  app.post("/api/escrow/:jobId/refund", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const jobId = parseInt(req.params.jobId as string);
    const { reason } = req.body;
    const job = await storage.getJob(jobId);
    
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    
    // Only employer or admin can refund escrow
    if (req.user.role !== 'admin' && job.employerId !== req.user.id) {
      return res.status(403).json({ message: "You don't have permission to refund escrow" });
    }
    
    // Can only refund if job is not completed/paid
    if (job.isPaid) {
      return res.status(400).json({ message: "Cannot refund after payment was released" });
    }
    
    const result = await storage.refundEscrow(jobId, reason);
    
    if (result.success) {
      // Update job status
      await storage.updateJobStatus(jobId, 'rejected');
      
      res.json({ message: "Escrow refunded successfully" });
    } else {
      res.status(400).json({ message: result.message });
    }
  });

  // === WITHDRAWAL ROUTES ===
  
  // Request withdrawal
  app.post("/api/withdrawals/request", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'seeker') {
      return res.status(401).json({ message: "Only job seekers can request withdrawals" });
    }
    
    try {
      const { amount, phoneNumber } = req.body;
      
      if (!amount || amount <= 0) {
        return res.status(400).json({ message: "Invalid withdrawal amount" });
      }
      
      if (!phoneNumber) {
        return res.status(400).json({ message: "Phone number is required" });
      }
      
      // Get min/max withdrawal limits
      const minWithdrawal = parseInt(await storage.getPlatformConfig('MIN_WITHDRAWAL_AMOUNT') || '100') * 100;
      const maxWithdrawal = parseInt(await storage.getPlatformConfig('MAX_WITHDRAWAL_AMOUNT') || '150000') * 100;
      
      if (amount < minWithdrawal) {
        return res.status(400).json({ message: `Minimum withdrawal is KES ${minWithdrawal / 100}` });
      }
      
      if (amount > maxWithdrawal) {
        return res.status(400).json({ message: `Maximum withdrawal is KES ${maxWithdrawal / 100}` });
      }
      
      const wallet = await storage.getUserWallet(req.user.id);
      if (!wallet) {
        return res.status(400).json({ message: "Wallet not found" });
      }
      
      if (wallet.balance < amount) {
        return res.status(400).json({ message: "Insufficient balance" });
      }
      
      // Block withdrawal from escrow wallets
      if (wallet.walletType === 'escrow') {
        return res.status(400).json({ message: "Cannot withdraw from escrow wallets" });
      }
      
      const request = await storage.createWithdrawalRequest(
        req.user.id,
        wallet.id,
        amount,
        phoneNumber
      );
      
      res.status(201).json({ 
        message: "Withdrawal request created. Processing will begin shortly.",
        request 
      });
    } catch (e) {
      console.error("Withdrawal request error:", e);
      res.status(500).json({ message: "Failed to create withdrawal request" });
    }
  });

  // Get user's withdrawals
  app.get("/api/withdrawals", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const withdrawals = await storage.getWithdrawalsByUser(req.user.id);
    res.json(withdrawals);
  });

  // Get withdrawal by ID
  app.get("/api/withdrawals/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const withdrawal = await storage.getWithdrawalRequest(parseInt(req.params.id as string));
    
    if (!withdrawal) {
      return res.status(404).json({ message: "Withdrawal not found" });
    }
    
    if (withdrawal.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Access denied" });
    }
    
    res.json(withdrawal);
  });

  // Process withdrawal (admin only - triggers M-Pesa B2C)
  app.post("/api/withdrawals/:id/process", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    const withdrawalId = parseInt(req.params.id as string);
    const withdrawal = await storage.getWithdrawalRequest(withdrawalId);
    
    if (!withdrawal) {
      return res.status(404).json({ message: "Withdrawal not found" });
    }
    
    if (withdrawal.status !== 'pending') {
      return res.status(400).json({ message: "Withdrawal already processed" });
    }
    
    try {
      const { initiateB2CPayment, generateConversationId } = await import("./services/mpesa");
      
      const conversationId = generateConversationId();
      const baseUrl = process.env.APP_URL || 'https://workinvest.replit.app';
      
      const result = await initiateB2CPayment(
        withdrawal.phoneNumber,
        withdrawal.amount,
        conversationId,
        `${baseUrl}/api/mpesa/b2c/callback`,
        `${baseUrl}/api/mpesa/b2c/timeout`,
        `WorkInvest Withdrawal #${withdrawalId}`
      );
      
      // Update withdrawal status to processing
      await storage.updateWithdrawalStatus(withdrawalId, 'processing', {
        mpesaConversationId: result.ConversationID
      });
      
      res.json({ 
        message: "Withdrawal processing initiated",
        conversationId: result.ConversationID
      });
    } catch (e) {
      console.error("M-Pesa B2C error:", e);
      
      // Mark as failed
      await storage.processWithdrawalFailure(withdrawalId, (e as Error).message);
      
      res.status(500).json({ message: "Failed to process withdrawal" });
    }
  });

  // M-Pesa B2C callback
  app.post("/api/mpesa/b2c/callback", async (req, res) => {
    try {
      const { parseB2CCallback } = await import("./services/mpesa");
      const result = parseB2CCallback(req.body);
      
      console.log("M-Pesa B2C callback:", result);
      
      // Find withdrawal by conversation ID with status check
      const withdrawals = await storage.getPendingWithdrawals();
      const withdrawal = withdrawals.find(w => 
        (w.mpesaConversationId === result.conversationId || 
         w.mpesaConversationId === result.originatorConversationId) &&
        (w.status === 'pending' || w.status === 'processing')
      );
      
      if (!withdrawal) {
        console.log("Withdrawal not found or already processed for conversation:", result.conversationId);
        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
      }
      
      // IDEMPOTENCY: Check if already completed/failed
      if (withdrawal.status === 'completed' || withdrawal.status === 'failed') {
        console.log("Withdrawal already processed, ignoring duplicate callback:", withdrawal.id);
        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
      }
      
      if (result.success) { // AMOUNT VALIDATION: Verify the transacted amount matches expected const transactedAmount = result.amount ? Math.round(result.amount * 100) : 0; if (transactedAmount > 0 && transactedAmount !== withdrawal.amount) { console.error(M-Pesa amount mismatch: Transacted ${transactedAmount}, Expected ${withdrawal.amount}); // Still process as success but log the discrepancy }
        await storage.processWithdrawalSuccess(withdrawal.id, result.transactionId);
        
        // Notify user
        const user = await storage.getUser(withdrawal.userId);
        if (user) {
          await storage.createNotification({
            userId: user.id,
            title: "Withdrawal Successful",
            message: `KES ${(withdrawal.amount / 100).toLocaleString()} sent to ${withdrawal.phoneNumber}`,
            type: "success"
          });
        }
      } else {
        await storage.processWithdrawalFailure(withdrawal.id, result.resultDesc);
        
        // Notify user
        const user = await storage.getUser(withdrawal.userId);
        if (user) {
          await storage.createNotification({
            userId: user.id,
            title: "Withdrawal Failed",
            message: `Your withdrawal of KES ${(withdrawal.amount / 100).toLocaleString()} failed: ${result.resultDesc}`,
            type: "error"
          });
        }
      }
      
      res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    } catch (e) {
      console.error("M-Pesa callback error:", e);
      res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }
  });

  // M-Pesa B2C timeout
  app.post("/api/mpesa/b2c/timeout", async (req, res) => {
    console.log("M-Pesa B2C timeout:", req.body);
    res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  });

  // === PLATFORM CONFIG ROUTES (Admin only) ===
  app.get("/api/config/:key", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    const value = await storage.getPlatformConfig(req.params.key as string);
    if (value === undefined) {
      return res.status(404).json({ message: "Config not found" });
    }
    
    res.json({ key: req.params.key, value });
  });

  app.put("/api/config/:key", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    const { value, description } = req.body;
    const config = await storage.setPlatformConfig(req.params.key as string, value, description);
    res.json(config);
  });

  // Get platform wallet stats (admin only)
  app.get("/api/admin/platform-wallet", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    const platformWallet = await storage.getPlatformWallet();
    if (!platformWallet) {
      return res.status(404).json({ message: "Platform wallet not found" });
    }
    
    const transactions = await storage.getTransactions(platformWallet.id);
    
    res.json({
      wallet: platformWallet,
      totalCommissions: transactions
        .filter(t => t.type === 'platform_fee' && t.status === 'completed')
        .reduce((sum, t) => sum + t.amount, 0),
      recentTransactions: transactions.slice(0, 20)
    });
  });

  // Get pending withdrawals (admin only)
  app.get("/api/admin/withdrawals/pending", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    const withdrawals = await storage.getPendingWithdrawals();
    res.json(withdrawals);
  });

  // === ADMIN ROUTES ===
  app.get("/api/admin/stats", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    const allUsers = await storage.getAllUsers();
    const allJobs = await storage.getJobs();
    const allTransactions = await storage.getAllTransactions();
    
    const totalUsers = allUsers.length;
    const seekers = allUsers.filter(u => u.role === 'seeker').length;
    const employers = allUsers.filter(u => u.role === 'employer').length;
    const totalJobs = allJobs.length;
    const openJobs = allJobs.filter(j => j.status === 'open').length;
    const completedJobs = allJobs.filter(j => j.status === 'completed').length;
    const totalTransactionVolume = allTransactions.reduce((sum, t) => sum + t.amount, 0);
    
    res.json({
      totalUsers,
      seekers,
      employers,
      totalJobs,
      openJobs,
      completedJobs,
      totalTransactionVolume,
      recentTransactions: allTransactions.slice(0, 10)
    });
  });

  app.get("/api/admin/users", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    const users = await storage.getAllUsers();
    res.json(users.map(u => ({ ...u, password: undefined })));
  });

  app.get("/api/admin/jobs", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    const jobs = await storage.getJobs();
    res.json(jobs);
  });

  app.get("/api/admin/transactions", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    const transactions = await storage.getAllTransactions();
    res.json(transactions);
  });

  app.delete("/api/admin/users/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    const userId = parseInt(req.params.id);
    if (userId === req.user.id) {
      return res.status(400).json({ message: "Cannot delete your own account" });
    }
    await storage.deleteUser(userId);
    res.json({ message: "User deleted" });
  });

  app.delete("/api/admin/jobs/:id", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    await storage.deleteJob(parseInt(req.params.id));
    res.json({ message: "Job deleted" });
  });

  app.get("/api/admin/settings/paystack", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }

    const secretKey = await storage.getPlatformConfig("PAYSTACK_SECRET_KEY");
    const publicKey = await storage.getPlatformConfig("PAYSTACK_PUBLIC_KEY");

    const maskKey = (key: string | undefined) => {
      if (!key) return "";
      if (key.length <= 12) return "****";
      return key.substring(0, 8) + "****" + key.substring(key.length - 4);
    };

    res.json({
      secretKey: maskKey(secretKey || process.env.PAYSTACK_SECRET_KEY),
      publicKey: maskKey(publicKey || process.env.PAYSTACK_PUBLIC_KEY),
      secretKeySet: !!(secretKey || process.env.PAYSTACK_SECRET_KEY),
      publicKeySet: !!(publicKey || process.env.PAYSTACK_PUBLIC_KEY),
      source: secretKey ? "database" : (process.env.PAYSTACK_SECRET_KEY ? "environment" : "not_set"),
    });
  });

  app.put("/api/admin/settings/paystack", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }

    const { secretKey, publicKey } = req.body;

    if (secretKey !== undefined) {
      if (typeof secretKey !== 'string') {
        return res.status(400).json({ message: "Secret key must be a string" });
      }
      if (secretKey.trim()) {
        await storage.setPlatformConfig("PAYSTACK_SECRET_KEY", secretKey.trim(), "Paystack Secret Key");
      }
    }

    if (publicKey !== undefined) {
      if (typeof publicKey !== 'string') {
        return res.status(400).json({ message: "Public key must be a string" });
      }
      if (publicKey.trim()) {
        await storage.setPlatformConfig("PAYSTACK_PUBLIC_KEY", publicKey.trim(), "Paystack Public Key");
      }
    }

    clearPaystackKeyCache();

    res.json({ message: "Paystack API keys updated successfully" });
  });

  // Seed database
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingJobs = await storage.getJobs();
  if (existingJobs.length > 0) return;

  console.log("Initializing database...");

  // Create super admin account if not exists
  const existingAdmin = await storage.getUserByUsername("superadmin");
  if (!existingAdmin) {
    const hashedPassword = await hashPassword("admin@2024");
    await storage.createUser({
      username: "superadmin",
      email: "admin@workinvest.co.ke",
      password: hashedPassword,
      role: "admin",
      fullName: "System Administrator",
      mpesaNumber: null
    });
    console.log("Super admin account created");
  }

  // No demo content - users will create real jobs
  console.log("Database initialized. Ready for real users.");
}
