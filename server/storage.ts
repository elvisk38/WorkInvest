import { db } from "./db";
import {
  users, jobs, applications, wallets, transactions,
  type User, type InsertUser,
  type Job, type InsertJob,
  type Application, type InsertApplication,
  type Wallet, type Transaction
} from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // Auth & Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Jobs
  getJobs(): Promise<Job[]>;
  getJob(id: number): Promise<Job | undefined>;
  getJobsByEmployer(employerId: number): Promise<Job[]>;
  createJob(job: InsertJob): Promise<Job>;
  updateJobStatus(id: number, status: Job["status"]): Promise<Job>;
  
  // Applications
  createApplication(application: InsertApplication): Promise<Application>;
  getApplicationsByJob(jobId: number): Promise<(Application & { seeker: User })[]>;
  getApplicationsBySeeker(seekerId: number): Promise<(Application & { job: Job })[]>;
  updateApplicationStatus(id: number, status: Application["status"]): Promise<Application>;
  
  // Wallet & Transactions
  getWallet(userId: number): Promise<Wallet | undefined>;
  createWallet(userId: number): Promise<Wallet>;
  updateWalletBalance(userId: number, amount: number): Promise<Wallet>; // atomic increment/decrement
  createTransaction(transaction: Partial<Transaction> & { walletId: number }): Promise<Transaction>;
  getTransactions(walletId: number): Promise<Transaction[]>;

  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
  }

  // Users
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    // Create a wallet for the new user immediately
    await this.createWallet(user.id);
    return user;
  }

  // Jobs
  async getJobs(): Promise<Job[]> {
    return await db.select().from(jobs).orderBy(desc(jobs.createdAt));
  }

  async getJob(id: number): Promise<Job | undefined> {
    const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
    return job;
  }

  async getJobsByEmployer(employerId: number): Promise<Job[]> {
    return await db.select().from(jobs).where(eq(jobs.employerId, employerId)).orderBy(desc(jobs.createdAt));
  }

  async createJob(job: InsertJob): Promise<Job> {
    const [newJob] = await db.insert(jobs).values(job).returning();
    return newJob;
  }

  async updateJobStatus(id: number, status: Job["status"]): Promise<Job> {
    const [updatedJob] = await db.update(jobs)
      .set({ status })
      .where(eq(jobs.id, id))
      .returning();
    return updatedJob;
  }

  // Applications
  async createApplication(application: InsertApplication): Promise<Application> {
    const [app] = await db.insert(applications).values(application).returning();
    return app;
  }

  async getApplicationsByJob(jobId: number): Promise<(Application & { seeker: User })[]> {
    // Join with seekers
    const apps = await db.select({
      application: applications,
      seeker: users
    })
    .from(applications)
    .innerJoin(users, eq(applications.seekerId, users.id))
    .where(eq(applications.jobId, jobId));
    
    return apps.map(a => ({ ...a.application, seeker: a.seeker }));
  }

  async getApplicationsBySeeker(seekerId: number): Promise<(Application & { job: Job })[]> {
    const apps = await db.select({
      application: applications,
      job: jobs
    })
    .from(applications)
    .innerJoin(jobs, eq(applications.jobId, jobs.id))
    .where(eq(applications.seekerId, seekerId));

    return apps.map(a => ({ ...a.application, job: a.job }));
  }

  async updateApplicationStatus(id: number, status: Application["status"]): Promise<Application> {
    const [updated] = await db.update(applications)
      .set({ status })
      .where(eq(applications.id, id))
      .returning();
    return updated;
  }

  // Wallet
  async getWallet(userId: number): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId));
    return wallet;
  }

  async createWallet(userId: number): Promise<Wallet> {
    const [wallet] = await db.insert(wallets).values({ userId, balance: 0, frozenBalance: 0 }).returning();
    return wallet;
  }

  async updateWalletBalance(userId: number, amount: number): Promise<Wallet> {
    // Warning: Simple implementation. For production, use transactions or raw SQL increments to ensure atomicity
    const wallet = await this.getWallet(userId);
    if (!wallet) throw new Error("Wallet not found");
    
    const [updated] = await db.update(wallets)
      .set({ balance: wallet.balance + amount })
      .where(eq(wallets.userId, userId))
      .returning();
    return updated;
  }

  async createTransaction(transaction: Partial<Transaction> & { walletId: number }): Promise<Transaction> {
     // @ts-ignore
    const [tx] = await db.insert(transactions).values(transaction).returning();
    return tx;
  }

  async getTransactions(walletId: number): Promise<Transaction[]> {
    return await db.select().from(transactions)
      .where(eq(transactions.walletId, walletId))
      .orderBy(desc(transactions.createdAt));
  }
}

export const storage = new DatabaseStorage();
