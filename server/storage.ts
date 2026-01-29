import { db } from "./db";
import {
  users, jobs, applications, wallets, transactions, notifications, passwordResetTokens,
  type User, type InsertUser,
  type Job, type InsertJob,
  type Application, type InsertApplication,
  type Wallet, type Transaction,
  type Notification, type InsertNotification,
  type PasswordResetToken
} from "@shared/schema";
import { eq, desc, and, like, or } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserPassword(userId: number, hashedPassword: string): Promise<void>;
  
  getJobs(category?: string, search?: string): Promise<Job[]>;
  getJob(id: number): Promise<Job | undefined>;
  getJobsByEmployer(employerId: number): Promise<Job[]>;
  createJob(job: InsertJob & { employerId: number }): Promise<Job>;
  updateJobStatus(id: number, status: Job["status"]): Promise<Job>;
  
  createApplication(application: InsertApplication & { seekerId: number }): Promise<Application>;
  getApplicationsByJob(jobId: number): Promise<(Application & { seeker: User })[]>;
  getApplicationsBySeeker(seekerId: number): Promise<(Application & { job: Job })[]>;
  updateApplicationStatus(id: number, status: Application["status"]): Promise<Application>;
  getApplication(id: number): Promise<Application | undefined>;
  
  getWallet(userId: number): Promise<Wallet | undefined>;
  createWallet(userId: number): Promise<Wallet>;
  updateWalletBalance(userId: number, amount: number): Promise<Wallet>;
  createTransaction(transaction: Partial<Transaction> & { walletId: number }): Promise<Transaction>;
  getTransactions(walletId: number): Promise<Transaction[]>;
  getTotalEarnings(walletId: number): Promise<number>;

  createPasswordResetToken(userId: number, token: string, expiresAt: Date): Promise<PasswordResetToken>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markTokenUsed(tokenId: number): Promise<void>;

  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(userId: number): Promise<Notification[]>;
  markNotificationRead(id: number): Promise<Notification>;

  getAllUsers(): Promise<User[]>;
  getAllTransactions(): Promise<Transaction[]>;
  deleteUser(id: number): Promise<void>;
  deleteJob(id: number): Promise<void>;
  updateUserProfile(userId: number, data: { fullName?: string; email?: string; mpesaNumber?: string }): Promise<User>;

  // Job assignment and payment methods
  assignJobToSeeker(jobId: number, seekerId: number): Promise<Job>;
  updateJobPaymentStatus(jobId: number, isPaid: boolean, paidAmount: number): Promise<Job>;
  processJobPayment(employerId: number, seekerId: number, jobId: number, amount: number): Promise<{ success: boolean; message: string }>;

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

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    await this.createWallet(user.id);
    return user;
  }

  async updateUserPassword(userId: number, hashedPassword: string): Promise<void> {
    await db.update(users).set({ password: hashedPassword }).where(eq(users.id, userId));
  }

  async getJobs(category?: string, search?: string): Promise<Job[]> {
    let query = db.select().from(jobs);
    
    if (category && search) {
      return await db.select().from(jobs)
        .where(and(
          eq(jobs.category, category),
          or(like(jobs.title, `%${search}%`), like(jobs.description, `%${search}%`))
        ))
        .orderBy(desc(jobs.createdAt));
    } else if (category) {
      return await db.select().from(jobs).where(eq(jobs.category, category)).orderBy(desc(jobs.createdAt));
    } else if (search) {
      return await db.select().from(jobs)
        .where(or(like(jobs.title, `%${search}%`), like(jobs.description, `%${search}%`)))
        .orderBy(desc(jobs.createdAt));
    }
    
    return await db.select().from(jobs).orderBy(desc(jobs.createdAt));
  }

  async getJob(id: number): Promise<Job | undefined> {
    const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
    return job;
  }

  async getJobsByEmployer(employerId: number): Promise<Job[]> {
    return await db.select().from(jobs).where(eq(jobs.employerId, employerId)).orderBy(desc(jobs.createdAt));
  }

  async createJob(job: InsertJob & { employerId: number }): Promise<Job> {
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

  async createApplication(application: InsertApplication & { seekerId: number }): Promise<Application> {
    const [app] = await db.insert(applications).values(application).returning();
    return app;
  }

  async getApplication(id: number): Promise<Application | undefined> {
    const [app] = await db.select().from(applications).where(eq(applications.id, id));
    return app;
  }

  async getApplicationsByJob(jobId: number): Promise<(Application & { seeker: User })[]> {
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

  async getWallet(userId: number): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId));
    return wallet;
  }

  async createWallet(userId: number): Promise<Wallet> {
    const [wallet] = await db.insert(wallets).values({ userId, balance: 0, frozenBalance: 0 }).returning();
    return wallet;
  }

  async updateWalletBalance(userId: number, amount: number): Promise<Wallet> {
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

  async getTotalEarnings(walletId: number): Promise<number> {
    const txs = await db.select().from(transactions)
      .where(and(eq(transactions.walletId, walletId), eq(transactions.type, 'payment_in')));
    return txs.reduce((sum, tx) => sum + tx.amount, 0);
  }

  async createPasswordResetToken(userId: number, token: string, expiresAt: Date): Promise<PasswordResetToken> {
    const [resetToken] = await db.insert(passwordResetTokens).values({ userId, token, expiresAt }).returning();
    return resetToken;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const [resetToken] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token, token));
    return resetToken;
  }

  async markTokenUsed(tokenId: number): Promise<void> {
    await db.update(passwordResetTokens).set({ used: true }).where(eq(passwordResetTokens.id, tokenId));
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [notif] = await db.insert(notifications).values(notification).returning();
    return notif;
  }

  async getNotifications(userId: number): Promise<Notification[]> {
    return await db.select().from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async markNotificationRead(id: number): Promise<Notification> {
    const [updated] = await db.update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id))
      .returning();
    return updated;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async getAllTransactions(): Promise<Transaction[]> {
    return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(applications).where(eq(applications.seekerId, id));
    await db.delete(notifications).where(eq(notifications.userId, id));
    const wallet = await this.getWallet(id);
    if (wallet) {
      await db.delete(transactions).where(eq(transactions.walletId, wallet.id));
      await db.delete(wallets).where(eq(wallets.userId, id));
    }
    await db.delete(jobs).where(eq(jobs.employerId, id));
    await db.delete(users).where(eq(users.id, id));
  }

  async deleteJob(id: number): Promise<void> {
    await db.delete(applications).where(eq(applications.jobId, id));
    await db.delete(jobs).where(eq(jobs.id, id));
  }

  async updateUserProfile(userId: number, data: { fullName?: string; email?: string; mpesaNumber?: string }): Promise<User> {
    const updateData: any = {};
    if (data.fullName) updateData.fullName = data.fullName;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.mpesaNumber !== undefined) updateData.mpesaNumber = data.mpesaNumber;
    
    const [updated] = await db.update(users)
      .set(updateData)
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  async assignJobToSeeker(jobId: number, seekerId: number): Promise<Job> {
    const [updatedJob] = await db.update(jobs)
      .set({ 
        assignedSeekerId: seekerId, 
        status: 'assigned' 
      })
      .where(eq(jobs.id, jobId))
      .returning();
    return updatedJob;
  }

  async updateJobPaymentStatus(jobId: number, isPaid: boolean, paidAmount: number): Promise<Job> {
    const [updatedJob] = await db.update(jobs)
      .set({ 
        isPaid, 
        paidAmount, 
        paidAt: new Date(),
        status: 'paid'
      })
      .where(eq(jobs.id, jobId))
      .returning();
    return updatedJob;
  }

  async processJobPayment(employerId: number, seekerId: number, jobId: number, amount: number): Promise<{ success: boolean; message: string }> {
    // Get employer wallet
    const employerWallet = await this.getWallet(employerId);
    if (!employerWallet) {
      return { success: false, message: "Employer wallet not found" };
    }

    // Check employer has sufficient funds
    if (employerWallet.balance < amount) {
      return { success: false, message: "Insufficient funds in employer wallet" };
    }

    // Get or create seeker wallet
    let seekerWallet = await this.getWallet(seekerId);
    if (!seekerWallet) {
      seekerWallet = await this.createWallet(seekerId);
    }

    // Deduct from employer (payment_out)
    await this.updateWalletBalance(employerId, -amount);
    const paymentRef = `PAY-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    await this.createTransaction({
      walletId: employerWallet.id,
      type: 'payment_out',
      amount: amount,
      reference: paymentRef,
      description: `Payment for job #${jobId}`,
      status: 'completed'
    });

    // Credit to seeker (payment_in)
    await this.updateWalletBalance(seekerId, amount);
    await this.createTransaction({
      walletId: seekerWallet.id,
      type: 'payment_in',
      amount: amount,
      reference: paymentRef,
      description: `Payment received for job #${jobId}`,
      status: 'completed'
    });

    // Update job payment status
    await this.updateJobPaymentStatus(jobId, true, amount);

    return { success: true, message: "Payment processed successfully" };
  }
}

export const storage = new DatabaseStorage();
