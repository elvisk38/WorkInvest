import { db } from "./db";
import {
  users, jobs, applications, wallets, transactions, notifications, passwordResetTokens,
  withdrawalRequests, escrowFunding, platformConfig,
  type User, type InsertUser,
  type Job, type InsertJob,
  type Application, type InsertApplication,
  type Wallet, type Transaction,
  type Notification, type InsertNotification,
  type PasswordResetToken,
  type WithdrawalRequest, type EscrowFunding, type PlatformConfig
} from "@shared/schema";
import { eq, desc, and, like, or, sql } from "drizzle-orm";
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
  updateApplicationAllocationFee(id: number, paid: boolean): Promise<Application>;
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

  // Enhanced wallet methods
  getWalletById(walletId: number): Promise<Wallet | undefined>;
  getUserWallet(userId: number): Promise<Wallet | undefined>;
  getEscrowWallet(jobId: number): Promise<Wallet | undefined>;
  getPlatformWallet(): Promise<Wallet | undefined>;
  createEscrowWallet(jobId: number): Promise<Wallet>;
  updateWalletBalanceById(walletId: number, amount: number): Promise<Wallet>;
  freezeWalletBalance(walletId: number, amount: number): Promise<Wallet>;
  unfreezeWalletBalance(walletId: number, amount: number): Promise<Wallet>;

  // Atomic transfer operations
  atomicTransfer(fromWalletId: number, toWalletId: number, amount: number, type: Transaction['type'], reference: string, description: string, externalRef?: string): Promise<{ success: boolean; message: string; transactionId?: number }>;
  releaseEscrowWithCommission(jobId: number, seekerId: number): Promise<{ success: boolean; message: string; seekerAmount?: number; platformFee?: number }>;

  // Transaction lookup methods
  getTransactionByReference(reference: string): Promise<Transaction | undefined>;
  updateTransactionStatus(transactionId: number, status: string, description?: string): Promise<Transaction>;
  creditWalletDeposit(reference: string, userId: number, amount: number, description: string): Promise<{ success: boolean; alreadyCredited: boolean }>;

  // Escrow funding methods
  createEscrowFunding(jobId: number, employerId: number, escrowWalletId: number, amount: number, pesapalOrderId?: string): Promise<EscrowFunding>;
  getEscrowFunding(jobId: number): Promise<EscrowFunding | undefined>;
  getEscrowFundingByOrderId(orderId: string): Promise<EscrowFunding | undefined>;
  updateEscrowFundingStatus(id: number, status: EscrowFunding['status'], pesapalData?: Partial<EscrowFunding>): Promise<EscrowFunding>;
  fundEscrow(escrowFundingId: number, pesapalTrackingId: string, pesapalTransactionId: string, paymentMethod: string): Promise<{ success: boolean; message: string }>;

  // Withdrawal methods
  createWithdrawalRequest(userId: number, walletId: number, amount: number, phoneNumber: string): Promise<WithdrawalRequest>;
  getWithdrawalRequest(id: number): Promise<WithdrawalRequest | undefined>;
  getWithdrawalsByUser(userId: number): Promise<WithdrawalRequest[]>;
  getPendingWithdrawals(): Promise<WithdrawalRequest[]>;
  updateWithdrawalStatus(id: number, status: WithdrawalRequest['status'], mpesaData?: Partial<WithdrawalRequest>): Promise<WithdrawalRequest>;
  processWithdrawalSuccess(withdrawalId: number, mpesaTransactionId: string): Promise<{ success: boolean; message: string }>;
  processWithdrawalFailure(withdrawalId: number, reason: string): Promise<{ success: boolean; message: string }>;

  // Platform config methods
  getPlatformConfig(key: string): Promise<string | undefined>;
  setPlatformConfig(key: string, value: string, description?: string): Promise<PlatformConfig>;
  getPlatformFeePercent(): Promise<number>;

  // Refund methods
  refundEscrow(jobId: number, reason?: string): Promise<{ success: boolean; message: string }>;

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

  async updateApplicationAllocationFee(id: number, paid: boolean): Promise<Application> {
    const [updated] = await db.update(applications)
      .set({ 
        allocationFeePaid: paid,
        allocationFeePaidAt: paid ? new Date() : null
      })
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

  async getTransactionByReference(reference: string): Promise<Transaction | undefined> {
    const [tx] = await db.select().from(transactions).where(eq(transactions.reference, reference));
    return tx;
  }

  async updateTransactionStatus(transactionId: number, status: string, description?: string): Promise<Transaction> {
    const updates: any = { status };
    if (description) updates.description = description;
    const [tx] = await db.update(transactions).set(updates).where(eq(transactions.id, transactionId)).returning();
    return tx;
  }

  async creditWalletDeposit(reference: string, userId: number, amount: number, description: string): Promise<{ success: boolean; alreadyCredited: boolean }> {
    const result = await db.transaction(async (tx) => {
      const [existingTx] = await tx.select().from(transactions).where(eq(transactions.reference, reference)).for('update');

      if (existingTx && existingTx.status === 'completed') {
        return { success: true, alreadyCredited: true };
      }

      const wallet = await this.getWallet(userId);
      if (!wallet) {
        throw new Error("Wallet not found for user");
      }

      await tx.update(wallets).set({ balance: wallet.balance + amount }).where(eq(wallets.id, wallet.id));

      if (existingTx) {
        await tx.update(transactions).set({ status: 'completed', description }).where(eq(transactions.id, existingTx.id));
      } else {
        await tx.insert(transactions).values({
          walletId: wallet.id,
          type: 'deposit',
          amount,
          reference,
          description,
          status: 'completed'
        });
      }

      return { success: true, alreadyCredited: false };
    });

    return result;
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

  // Enhanced wallet methods
  async getWalletById(walletId: number): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.id, walletId));
    return wallet;
  }

  async getUserWallet(userId: number): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets)
      .where(and(eq(wallets.userId, userId), eq(wallets.walletType, 'user')));
    return wallet;
  }

  async getEscrowWallet(jobId: number): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets)
      .where(and(eq(wallets.jobId, jobId), eq(wallets.walletType, 'escrow')));
    return wallet;
  }

  async getPlatformWallet(): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets)
      .where(eq(wallets.walletType, 'platform'));
    if (wallet) return wallet;
    const [newWallet] = await db.insert(wallets).values({
      walletType: 'platform',
      balance: 0,
      frozenBalance: 0,
    }).returning();
    return newWallet;
  }

  async createEscrowWallet(jobId: number): Promise<Wallet> {
    const [wallet] = await db.insert(wallets).values({
      userId: null,
      walletType: 'escrow',
      jobId,
      balance: 0,
      frozenBalance: 0,
      currency: 'KES'
    }).returning();
    return wallet;
  }

  async updateWalletBalanceById(walletId: number, amount: number): Promise<Wallet> {
    const wallet = await this.getWalletById(walletId);
    if (!wallet) {
      throw new Error('Wallet not found');
    }
    const [updated] = await db.update(wallets)
      .set({ balance: wallet.balance + amount })
      .where(eq(wallets.id, walletId))
      .returning();
    return updated;
  }

  async freezeWalletBalance(walletId: number, amount: number): Promise<Wallet> {
    const wallet = await this.getWalletById(walletId);
    if (!wallet) {
      throw new Error('Wallet not found');
    }
    if (wallet.balance < amount) {
      throw new Error('Insufficient balance to freeze');
    }
    const [updated] = await db.update(wallets)
      .set({ 
        balance: wallet.balance - amount,
        frozenBalance: wallet.frozenBalance + amount 
      })
      .where(eq(wallets.id, walletId))
      .returning();
    return updated;
  }

  async unfreezeWalletBalance(walletId: number, amount: number): Promise<Wallet> {
    const wallet = await this.getWalletById(walletId);
    if (!wallet) {
      throw new Error('Wallet not found');
    }
    if (wallet.frozenBalance < amount) {
      throw new Error('Insufficient frozen balance');
    }
    const [updated] = await db.update(wallets)
      .set({ 
        balance: wallet.balance + amount,
        frozenBalance: wallet.frozenBalance - amount 
      })
      .where(eq(wallets.id, walletId))
      .returning();
    return updated;
  }

  // Atomic transfer operations - uses SQL transaction for atomicity
  async atomicTransfer(
    fromWalletId: number, 
    toWalletId: number, 
    amount: number, 
    type: Transaction['type'], 
    reference: string, 
    description: string,
    externalRef?: string
  ): Promise<{ success: boolean; message: string; transactionId?: number }> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Lock wallets for update to prevent race conditions
      const fromWalletResult = await client.query(
        'SELECT * FROM wallets WHERE id = $1 FOR UPDATE',
        [fromWalletId]
      );
      const toWalletResult = await client.query(
        'SELECT * FROM wallets WHERE id = $1 FOR UPDATE',
        [toWalletId]
      );
      
      const fromWallet = fromWalletResult.rows[0];
      const toWallet = toWalletResult.rows[0];
      
      if (!fromWallet || !toWallet) {
        await client.query('ROLLBACK');
        return { success: false, message: 'One or both wallets not found' };
      }
      
      if (parseInt(fromWallet.balance) < amount) {
        await client.query('ROLLBACK');
        return { success: false, message: 'Insufficient balance in source wallet' };
      }

      // LEDGER FIRST: Create transaction records before balance updates
      await client.query(
        `INSERT INTO transactions (wallet_id, from_wallet_id, to_wallet_id, type, amount, reference, external_ref, description, status, created_at) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'completed', NOW())`,
        [fromWalletId, fromWalletId, toWalletId, type, amount, reference, externalRef || null, `${description} (debit)`]
      );

      const creditResult = await client.query(
        `INSERT INTO transactions (wallet_id, from_wallet_id, to_wallet_id, type, amount, reference, external_ref, description, status, created_at) 
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'completed', NOW()) RETURNING id`,
        [toWalletId, fromWalletId, toWalletId, type, amount, reference, externalRef || null, `${description} (credit)`]
      );

      // Then update balances
      await client.query(
        'UPDATE wallets SET balance = balance - $1 WHERE id = $2',
        [amount, fromWalletId]
      );

      await client.query(
        'UPDATE wallets SET balance = balance + $1 WHERE id = $2',
        [amount, toWalletId]
      );

      await client.query('COMMIT');
      
      return { success: true, message: 'Transfer completed successfully', transactionId: creditResult.rows[0].id };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Atomic transfer error:', error);
      return { success: false, message: 'Transfer failed: ' + (error as Error).message };
    } finally {
      client.release();
    }
  }

  async releaseEscrowWithCommission(jobId: number, seekerId: number): Promise<{ success: boolean; message: string; seekerAmount?: number; platformFee?: number }> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get wallets with locks
      const escrowResult = await client.query(
        `SELECT w.* FROM wallets w WHERE w.job_id = $1 AND w.wallet_type = 'escrow' FOR UPDATE`,
        [jobId]
      );
      const escrowWallet = escrowResult.rows[0];
      
      if (!escrowWallet) {
        await client.query('ROLLBACK');
        return { success: false, message: 'Escrow wallet not found for this job' };
      }

      const totalAmount = parseInt(escrowWallet.balance);
      if (totalAmount <= 0) {
        await client.query('ROLLBACK');
        return { success: false, message: 'No funds in escrow' };
      }

      const seekerResult = await client.query(
        `SELECT w.* FROM wallets w WHERE w.user_id = $1 AND w.wallet_type = 'user' FOR UPDATE`,
        [seekerId]
      );
      const seekerWallet = seekerResult.rows[0];
      
      if (!seekerWallet) {
        await client.query('ROLLBACK');
        return { success: false, message: 'Seeker wallet not found' };
      }

      const platformResult = await client.query(
        `SELECT w.* FROM wallets w WHERE w.wallet_type = 'platform' FOR UPDATE`
      );
      const platformWallet = platformResult.rows[0];
      
      if (!platformWallet) {
        await client.query('ROLLBACK');
        return { success: false, message: 'Platform wallet not found' };
      }

      const feePercent = await this.getPlatformFeePercent();
      const platformFee = Math.floor(totalAmount * feePercent / 100);
      const seekerAmount = totalAmount - platformFee;
      const reference = `REL-${jobId}-${Date.now()}`;

      // LEDGER FIRST: Record all transactions before balance changes
      if (platformFee > 0) {
        // Platform fee - debit from escrow
        await client.query(
          `INSERT INTO transactions (wallet_id, from_wallet_id, to_wallet_id, type, amount, reference, description, status, created_at)
           VALUES ($1, $2, $3, 'platform_fee', $4, $5, $6, 'completed', NOW())`,
          [escrowWallet.id, escrowWallet.id, platformWallet.id, platformFee, reference, `Platform fee for job #${jobId} (debit)`]
        );
        // Platform fee - credit to platform
        await client.query(
          `INSERT INTO transactions (wallet_id, from_wallet_id, to_wallet_id, type, amount, reference, description, status, created_at)
           VALUES ($1, $2, $3, 'platform_fee', $4, $5, $6, 'completed', NOW())`,
          [platformWallet.id, escrowWallet.id, platformWallet.id, platformFee, reference, `Platform fee for job #${jobId} (credit)`]
        );
      }

      // Seeker payment - debit from escrow
      await client.query(
        `INSERT INTO transactions (wallet_id, from_wallet_id, to_wallet_id, type, amount, reference, description, status, created_at)
         VALUES ($1, $2, $3, 'release_escrow', $4, $5, $6, 'completed', NOW())`,
        [escrowWallet.id, escrowWallet.id, seekerWallet.id, seekerAmount, reference, `Payment release for job #${jobId} (debit)`]
      );
      // Seeker payment - credit to seeker
      await client.query(
        `INSERT INTO transactions (wallet_id, from_wallet_id, to_wallet_id, type, amount, reference, description, status, created_at)
         VALUES ($1, $2, $3, 'release_escrow', $4, $5, $6, 'completed', NOW())`,
        [seekerWallet.id, escrowWallet.id, seekerWallet.id, seekerAmount, reference, `Payment release for job #${jobId} (credit)`]
      );

      // Now update balances atomically
      // Empty escrow
      await client.query(
        'UPDATE wallets SET balance = 0 WHERE id = $1',
        [escrowWallet.id]
      );
      
      // Credit platform fee
      if (platformFee > 0) {
        await client.query(
          'UPDATE wallets SET balance = balance + $1 WHERE id = $2',
          [platformFee, platformWallet.id]
        );
      }
      
      // Credit seeker
      await client.query(
        'UPDATE wallets SET balance = balance + $1 WHERE id = $2',
        [seekerAmount, seekerWallet.id]
      );

      // Update escrow funding status
      await client.query(
        `UPDATE escrow_funding SET status = 'released', released_at = NOW() WHERE job_id = $1`,
        [jobId]
      );

      // Update job payment status
      await client.query(
        `UPDATE jobs SET is_paid = true, paid_amount = $1, paid_at = NOW(), status = 'paid' WHERE id = $2`,
        [totalAmount, jobId]
      );

      await client.query('COMMIT');

      return { 
        success: true, 
        message: 'Escrow released successfully',
        seekerAmount,
        platformFee
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Release escrow error:', error);
      return { success: false, message: 'Failed to release escrow: ' + (error as Error).message };
    } finally {
      client.release();
    }
  }

  // Escrow funding methods
  async createEscrowFunding(jobId: number, employerId: number, escrowWalletId: number, amount: number, pesapalOrderId?: string): Promise<EscrowFunding> {
    const [funding] = await db.insert(escrowFunding).values({
      jobId,
      employerId,
      escrowWalletId,
      amount,
      pesapalOrderId,
      status: 'pending'
    }).returning();
    return funding;
  }

  async getEscrowFunding(jobId: number): Promise<EscrowFunding | undefined> {
    const [funding] = await db.select().from(escrowFunding).where(eq(escrowFunding.jobId, jobId));
    return funding;
  }

  async getEscrowFundingByOrderId(orderId: string): Promise<EscrowFunding | undefined> {
    const [funding] = await db.select().from(escrowFunding).where(eq(escrowFunding.pesapalOrderId, orderId));
    return funding;
  }

  async updateEscrowFundingStatus(id: number, status: EscrowFunding['status'], pesapalData?: Partial<EscrowFunding>): Promise<EscrowFunding> {
    const updateData: any = { status };
    if (pesapalData) {
      Object.assign(updateData, pesapalData);
    }
    if (status === 'funded') {
      updateData.fundedAt = new Date();
    } else if (status === 'released') {
      updateData.releasedAt = new Date();
    } else if (status === 'refunded') {
      updateData.refundedAt = new Date();
    }
    const [updated] = await db.update(escrowFunding)
      .set(updateData)
      .where(eq(escrowFunding.id, id))
      .returning();
    return updated;
  }

  async fundEscrow(escrowFundingId: number, pesapalTrackingId: string, pesapalTransactionId: string, paymentMethod: string): Promise<{ success: boolean; message: string }> {
    try {
      const [funding] = await db.select().from(escrowFunding).where(eq(escrowFunding.id, escrowFundingId));
      if (!funding) {
        return { success: false, message: 'Escrow funding not found' };
      }

      if (funding.status === 'funded') {
        return { success: false, message: 'Escrow already funded' };
      }

      // Get or create escrow wallet
      let escrowWallet = await this.getWalletById(funding.escrowWalletId);
      if (!escrowWallet) {
        return { success: false, message: 'Escrow wallet not found' };
      }

      // Credit the escrow wallet
      await db.update(wallets)
        .set({ balance: escrowWallet.balance + funding.amount })
        .where(eq(wallets.id, escrowWallet.id));

      // Create transaction record
      await db.insert(transactions).values({
        walletId: escrowWallet.id,
        toWalletId: escrowWallet.id,
        type: 'fund_escrow',
        amount: funding.amount,
        reference: `ESC-${funding.jobId}-${Date.now()}`,
        externalRef: pesapalTrackingId,
        description: `Escrow funded for job #${funding.jobId}`,
        status: 'completed',
        metadata: JSON.stringify({ pesapalTransactionId, paymentMethod })
      });

      // Update funding status
      await this.updateEscrowFundingStatus(funding.id, 'funded', {
        pesapalTrackingId,
        pesapalTransactionId,
        pesapalPaymentMethod: paymentMethod,
        pesapalVerified: true
      });

      return { success: true, message: 'Escrow funded successfully' };
    } catch (error) {
      console.error('Fund escrow error:', error);
      return { success: false, message: 'Failed to fund escrow: ' + (error as Error).message };
    }
  }

  // Withdrawal methods
  async createWithdrawalRequest(userId: number, walletId: number, amount: number, phoneNumber: string): Promise<WithdrawalRequest> {
    // Freeze the amount in the wallet
    await this.freezeWalletBalance(walletId, amount);

    const [request] = await db.insert(withdrawalRequests).values({
      userId,
      walletId,
      amount,
      phoneNumber,
      status: 'pending'
    }).returning();
    return request;
  }

  async getWithdrawalRequest(id: number): Promise<WithdrawalRequest | undefined> {
    const [request] = await db.select().from(withdrawalRequests).where(eq(withdrawalRequests.id, id));
    return request;
  }

  async getWithdrawalsByUser(userId: number): Promise<WithdrawalRequest[]> {
    return await db.select().from(withdrawalRequests)
      .where(eq(withdrawalRequests.userId, userId))
      .orderBy(desc(withdrawalRequests.requestedAt));
  }

  async getPendingWithdrawals(): Promise<WithdrawalRequest[]> {
    return await db.select().from(withdrawalRequests)
      .where(eq(withdrawalRequests.status, 'pending'))
      .orderBy(withdrawalRequests.requestedAt);
  }

  async updateWithdrawalStatus(id: number, status: WithdrawalRequest['status'], mpesaData?: Partial<WithdrawalRequest>): Promise<WithdrawalRequest> {
    const updateData: any = { status };
    if (mpesaData) {
      Object.assign(updateData, mpesaData);
    }
    if (status === 'completed' || status === 'failed') {
      updateData.processedAt = new Date();
    }
    const [updated] = await db.update(withdrawalRequests)
      .set(updateData)
      .where(eq(withdrawalRequests.id, id))
      .returning();
    return updated;
  }

  async processWithdrawalSuccess(withdrawalId: number, mpesaTransactionId: string): Promise<{ success: boolean; message: string }> {
    try {
      const request = await this.getWithdrawalRequest(withdrawalId);
      if (!request) {
        return { success: false, message: 'Withdrawal request not found' };
      }

      // Deduct from frozen balance (already frozen when request was created)
      const wallet = await this.getWalletById(request.walletId);
      if (!wallet) {
        return { success: false, message: 'Wallet not found' };
      }

      await db.update(wallets)
        .set({ frozenBalance: wallet.frozenBalance - request.amount })
        .where(eq(wallets.id, wallet.id));

      // Create transaction record
      await db.insert(transactions).values({
        walletId: request.walletId,
        fromWalletId: request.walletId,
        type: 'withdrawal',
        amount: request.amount,
        reference: `WD-${withdrawalId}`,
        externalRef: mpesaTransactionId,
        description: `M-Pesa withdrawal to ${request.phoneNumber}`,
        status: 'completed'
      });

      // Update withdrawal status
      await this.updateWithdrawalStatus(withdrawalId, 'completed', {
        mpesaTransactionId
      });

      return { success: true, message: 'Withdrawal processed successfully' };
    } catch (error) {
      console.error('Process withdrawal success error:', error);
      return { success: false, message: 'Failed to process withdrawal: ' + (error as Error).message };
    }
  }

  async processWithdrawalFailure(withdrawalId: number, reason: string): Promise<{ success: boolean; message: string }> {
    try {
      const request = await this.getWithdrawalRequest(withdrawalId);
      if (!request) {
        return { success: false, message: 'Withdrawal request not found' };
      }

      // Unfreeze the amount (return to available balance)
      await this.unfreezeWalletBalance(request.walletId, request.amount);

      // Update withdrawal status
      await this.updateWithdrawalStatus(withdrawalId, 'failed', {
        failureReason: reason
      });

      return { success: true, message: 'Withdrawal marked as failed and funds returned' };
    } catch (error) {
      console.error('Process withdrawal failure error:', error);
      return { success: false, message: 'Failed to process withdrawal failure: ' + (error as Error).message };
    }
  }

  // Platform config methods
  async getPlatformConfig(key: string): Promise<string | undefined> {
    const [config] = await db.select().from(platformConfig).where(eq(platformConfig.key, key));
    return config?.value;
  }

  async setPlatformConfig(key: string, value: string, description?: string): Promise<PlatformConfig> {
    const existing = await this.getPlatformConfig(key);
    if (existing !== undefined) {
      const [updated] = await db.update(platformConfig)
        .set({ value, description, updatedAt: new Date() })
        .where(eq(platformConfig.key, key))
        .returning();
      return updated;
    }
    const [config] = await db.insert(platformConfig).values({ key, value, description }).returning();
    return config;
  }

  async getPlatformFeePercent(): Promise<number> {
    const value = await this.getPlatformConfig('PLATFORM_FEE_PERCENT');
    return value ? parseFloat(value) : 10; // Default 10%
  }

  // Refund methods
  async refundEscrow(jobId: number, reason?: string): Promise<{ success: boolean; message: string }> {
    try {
      const escrowWallet = await this.getEscrowWallet(jobId);
      if (!escrowWallet) {
        return { success: false, message: 'Escrow wallet not found' };
      }

      if (escrowWallet.balance <= 0) {
        return { success: false, message: 'No funds in escrow to refund' };
      }

      const funding = await this.getEscrowFunding(jobId);
      if (!funding) {
        return { success: false, message: 'Escrow funding record not found' };
      }

      const employerWallet = await this.getUserWallet(funding.employerId);
      if (!employerWallet) {
        return { success: false, message: 'Employer wallet not found' };
      }

      const amount = escrowWallet.balance;
      const reference = `REF-${jobId}-${Date.now()}`;

      // Transfer back to employer
      await this.atomicTransfer(
        escrowWallet.id,
        employerWallet.id,
        amount,
        'refund',
        reference,
        `Escrow refund for job #${jobId}${reason ? ': ' + reason : ''}`
      );

      // Update escrow funding status
      await this.updateEscrowFundingStatus(funding.id, 'refunded');

      return { success: true, message: 'Escrow refunded successfully' };
    } catch (error) {
      console.error('Refund escrow error:', error);
      return { success: false, message: 'Failed to refund escrow: ' + (error as Error).message };
    }
  }
}

export const storage = new DatabaseStorage();
