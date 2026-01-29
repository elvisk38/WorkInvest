import type { Express } from "express";
import type { Server } from "http";
import { setupAuth, hashPassword } from "./auth";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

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

  app.post(api.wallet.deposit.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { amount, phoneNumber } = req.body;
    
    let wallet = await storage.getWallet(req.user.id);
    if (!wallet) {
      wallet = await storage.createWallet(req.user.id);
    }

    await storage.updateWalletBalance(req.user.id, amount * 100);
    await storage.createTransaction({
      walletId: wallet.id,
      type: 'deposit',
      amount: amount * 100,
      reference: `MPESA-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
      description: `MPesa deposit from ${phoneNumber}`,
      status: 'completed'
    });

    res.json({ message: "Deposit successful (Simulated)", transactionId: "MPESA-DEMO" });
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
