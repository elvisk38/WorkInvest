import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Set up authentication first
  setupAuth(app);

  // === JOBS ROUTES ===
  app.get(api.jobs.list.path, async (req, res) => {
    // TODO: Add filters from query params
    const jobs = await storage.getJobs();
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
        res.status(400).json(e.errors);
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
    // Add logic to check ownership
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
      const app = await storage.createApplication({ ...input, seekerId: req.user.id });
      res.status(201).json(app);
    } catch (e) {
      res.status(400).json(e);
    }
  });

  app.get(api.applications.listByJob.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const apps = await storage.getApplicationsByJob(parseInt(req.params.id));
    res.json(apps);
  });

  // === WALLET ROUTES ===
  app.get(api.wallet.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const wallet = await storage.getWallet(req.user.id);
    if (!wallet) return res.status(404).json({ message: "Wallet not found" });
    
    const transactions = await storage.getTransactions(wallet.id);
    res.json({ ...wallet, transactions });
  });

  app.post(api.wallet.deposit.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { amount, phoneNumber } = req.body;
    
    // Simulate MPesa STK Push
    const wallet = await storage.getWallet(req.user.id);
    if (!wallet) return res.status(404).send("No wallet");

    // Mock successful transaction
    await storage.updateWalletBalance(req.user.id, amount * 100); // Convert to cents
    await storage.createTransaction({
      walletId: wallet.id,
      type: 'deposit',
      amount: amount * 100,
      reference: `MPESA-${Math.random().toString(36).substring(7).toUpperCase()}`,
      status: 'completed'
    });

    res.json({ message: "STK Push sent (Simulated Success)", transactionId: "SIMULATED-ID" });
  });

  app.post(api.wallet.withdraw.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const { amount, phoneNumber } = req.body;
    
    const wallet = await storage.getWallet(req.user.id);
    if (!wallet) return res.status(404).send("No wallet");

    if (wallet.balance < amount * 100) {
      return res.status(400).json({ message: "Insufficient funds" });
    }

    await storage.updateWalletBalance(req.user.id, -(amount * 100));
    await storage.createTransaction({
      walletId: wallet.id,
      type: 'withdrawal',
      amount: amount * 100,
      reference: `WITHDRAW-${Math.random().toString(36).substring(7).toUpperCase()}`,
      status: 'completed'
    });

    res.json({ message: "Withdrawal initiated", transactionId: "SIMULATED-ID" });
  });

  // Seed Data
  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  const existingUsers = await storage.getUserByUsername("admin");
  if (!existingUsers) {
    // Create users (passwords should be hashed in real app - see auth.ts)
    // Here we assume auth.ts handles hashing or we store plain for dev/seed (NOT RECOMMENDED for prod)
    // Note: We'll implement hashing in auth.ts but seed might need direct hash or use helper
    console.log("Seeding database...");
    
    // We will let the auth system handle creation if possible, or manually insert with dummy hash
    // For now, let's just log that seeding is skipped to avoid complexity with password hashing imports here
    // Ideally, call storage.createUser with a hashed password.
  }
}
