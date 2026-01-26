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
      const application = await storage.createApplication({ ...input, seekerId: req.user.id });
      
      // Notify employer
      const job = await storage.getJob(input.jobId);
      if (job) {
        await storage.createNotification({
          userId: job.employerId,
          title: "New Application",
          message: `${req.user.fullName} applied for "${job.title}"`,
          type: "info"
        });
      }
      
      res.status(201).json(application);
    } catch (e) {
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

  // Seed database with Kenyan jobs
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingJobs = await storage.getJobs();
  if (existingJobs.length > 0) return;

  console.log("Seeding database with Kenyan jobs...");

  // Create demo employer
  const existingEmployer = await storage.getUserByUsername("safaricom_hr");
  let employerId = existingEmployer?.id;

  if (!existingEmployer) {
    const hashedPassword = await hashPassword("demo123");
    const employer = await storage.createUser({
      username: "safaricom_hr",
      email: "hr@safaricom.co.ke",
      password: hashedPassword,
      role: "employer",
      fullName: "Safaricom Recruitment",
      mpesaNumber: "254700000000"
    });
    employerId = employer.id;
  }

  // Create demo job seeker
  const existingSeeker = await storage.getUserByUsername("john_mwangi");
  if (!existingSeeker) {
    const hashedPassword = await hashPassword("demo123");
    await storage.createUser({
      username: "john_mwangi",
      email: "john.mwangi@gmail.com",
      password: hashedPassword,
      role: "seeker",
      fullName: "John Mwangi",
      mpesaNumber: "254712345678"
    });
  }

  if (!employerId) return;

  // Kenyan Jobs
  const kenyaJobs = [
    {
      title: "Data Entry Specialist - M-Pesa Reports",
      description: "Process and verify M-Pesa transaction reports. Must be detail-oriented and proficient in Excel. Work from home opportunity.",
      category: "data_entry",
      budget: 1500000, // KES 15,000
      location: "Nairobi",
      requirements: "Proficient in MS Excel, Good typing speed, Attention to detail"
    },
    {
      title: "Social Media Manager - Jumia Kenya",
      description: "Manage social media accounts for e-commerce brand. Create engaging content for Facebook, Twitter, and Instagram.",
      category: "digital",
      budget: 2500000,
      location: "Remote",
      requirements: "2+ years social media experience, Content creation skills, Analytics knowledge"
    },
    {
      title: "Content Writer - Swahili & English",
      description: "Write blog posts, product descriptions, and marketing copy in both Swahili and English for local businesses.",
      category: "content",
      budget: 800000,
      location: "Remote",
      requirements: "Fluent in Swahili and English, SEO knowledge, Portfolio required"
    },
    {
      title: "Field Research Assistant - IPSOS Kenya",
      description: "Conduct surveys and interviews in Nairobi estates. Training provided. Transport allowance included.",
      category: "field_work",
      budget: 1200000,
      location: "Nairobi",
      requirements: "Good communication skills, Own smartphone, Flexible schedule"
    },
    {
      title: "Customer Service Representative - Telkom",
      description: "Handle customer inquiries via phone and chat. Full training provided. Work in shifts.",
      category: "digital",
      budget: 3500000,
      location: "Nairobi CBD",
      requirements: "Excellent communication, Computer literate, Customer service experience"
    },
    {
      title: "Transcription - Kikuyu Language",
      description: "Transcribe audio recordings in Kikuyu to text. Pay per audio hour completed.",
      category: "content",
      budget: 500000,
      location: "Remote",
      requirements: "Native Kikuyu speaker, Good typing speed, Reliable internet"
    },
    {
      title: "Product Photography - Kilimall Sellers",
      description: "Take professional photos of products for online sellers. Must have own camera equipment.",
      category: "digital",
      budget: 2000000,
      location: "Nairobi",
      requirements: "DSLR camera, Lighting equipment, Photo editing skills"
    },
    {
      title: "Delivery Rider - Glovo Partner",
      description: "Deliver food and packages in Westlands area. Must have own motorcycle. Flexible hours.",
      category: "field_work",
      budget: 4000000,
      location: "Nairobi - Westlands",
      requirements: "Valid driving license, Own motorcycle, Smartphone"
    },
    {
      title: "Virtual Assistant - Tech Startup",
      description: "Manage emails, schedule meetings, and handle administrative tasks for growing startup.",
      category: "digital",
      budget: 2000000,
      location: "Remote",
      requirements: "Proficient in Google Workspace, Good communication, Organized"
    },
    {
      title: "Survey Data Collector - Mombasa",
      description: "Collect household survey data using tablets. 2-week project with daily allowance.",
      category: "field_work",
      budget: 600000,
      location: "Mombasa",
      requirements: "Available for 2 weeks, Can use tablet, Good with people"
    }
  ];

  for (const job of kenyaJobs) {
    await storage.createJob({ ...job, employerId });
  }

  console.log(`Seeded ${kenyaJobs.length} Kenyan jobs`);
}
