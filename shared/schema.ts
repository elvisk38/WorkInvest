import { pgTable, text, serial, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email"),
  password: text("password").notNull(),
  role: text("role", { enum: ["seeker", "employer", "admin"] }).notNull().default("seeker"),
  fullName: text("full_name").notNull(),
  mpesaNumber: text("mpesa_number"),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  emailIdx: index("users_email_idx").on(table.email),
  roleIdx: index("users_role_idx").on(table.role),
}));

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  employerId: integer("employer_id").notNull(),
  assignedSeekerId: integer("assigned_seeker_id"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  jobType: text("job_type", { enum: ["casual", "professional", "contract"] }).default("casual"),
  budget: integer("budget").notNull(),
  status: text("status", { enum: ["open", "assigned", "submitted", "approved", "rejected", "completed", "paid"] }).default("open"),
  location: text("location").default("Remote"),
  requirements: text("requirements"),
  deadline: timestamp("deadline"),
  isPaid: boolean("is_paid").default(false),
  paidAt: timestamp("paid_at"),
  paidAmount: integer("paid_amount"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  employerIdx: index("jobs_employer_idx").on(table.employerId),
  statusIdx: index("jobs_status_idx").on(table.status),
  categoryIdx: index("jobs_category_idx").on(table.category),
  createdAtIdx: index("jobs_created_at_idx").on(table.createdAt),
  assignedSeekerIdx: index("jobs_assigned_seeker_idx").on(table.assignedSeekerId),
}));

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  seekerId: integer("seeker_id").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).default("pending"),
  coverLetter: text("cover_letter"),
  cvUrl: text("cv_url"),
  phoneNumber: text("phone_number"),
  experience: text("experience"),
  skills: text("skills"),
  availability: text("availability"),
  expectedRate: integer("expected_rate"),
  portfolioUrl: text("portfolio_url"),
  allocationFeePaid: boolean("allocation_fee_paid").default(false),
  allocationFeePaidAt: timestamp("allocation_fee_paid_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  jobIdx: index("applications_job_idx").on(table.jobId),
  seekerIdx: index("applications_seeker_idx").on(table.seekerId),
  statusIdx: index("applications_status_idx").on(table.status),
  uniqueApplication: index("applications_unique_seeker_job_idx").on(table.seekerId, table.jobId),
}));

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  walletType: text("wallet_type", { enum: ["user", "escrow", "platform"] }).notNull().default("user"),
  jobId: integer("job_id"),
  balance: integer("balance").notNull().default(0),
  frozenBalance: integer("frozen_balance").notNull().default(0),
  currency: text("currency").default("KES"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("wallets_user_idx").on(table.userId),
  walletTypeIdx: index("wallets_type_idx").on(table.walletType),
  jobIdx: index("wallets_job_idx").on(table.jobId),
}));

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id").notNull(),
  fromWalletId: integer("from_wallet_id"),
  toWalletId: integer("to_wallet_id"),
  type: text("type", { enum: ["deposit", "withdrawal", "payment_in", "payment_out", "commission", "fund_escrow", "release_escrow", "refund", "platform_fee"] }).notNull(),
  amount: integer("amount").notNull(),
  reference: text("reference"),
  externalRef: text("external_ref"),
  description: text("description"),
  status: text("status", { enum: ["pending", "completed", "failed", "reversed"] }).default("pending"),
  metadata: text("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  walletIdx: index("transactions_wallet_idx").on(table.walletId),
  fromWalletIdx: index("transactions_from_wallet_idx").on(table.fromWalletId),
  toWalletIdx: index("transactions_to_wallet_idx").on(table.toWalletId),
  typeIdx: index("transactions_type_idx").on(table.type),
  externalRefIdx: index("transactions_external_ref_idx").on(table.externalRef),
  createdAtIdx: index("transactions_created_at_idx").on(table.createdAt),
}));

export const withdrawalRequests = pgTable("withdrawal_requests", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  walletId: integer("wallet_id").notNull(),
  amount: integer("amount").notNull(),
  phoneNumber: text("phone_number").notNull(),
  status: text("status", { enum: ["pending", "processing", "completed", "failed", "cancelled"] }).default("pending"),
  mpesaConversationId: text("mpesa_conversation_id"),
  mpesaTransactionId: text("mpesa_transaction_id"),
  mpesaResultCode: integer("mpesa_result_code"),
  mpesaResultDesc: text("mpesa_result_desc"),
  failureReason: text("failure_reason"),
  requestedAt: timestamp("requested_at").defaultNow(),
  processedAt: timestamp("processed_at"),
}, (table) => ({
  userIdx: index("withdrawal_requests_user_idx").on(table.userId),
  walletIdx: index("withdrawal_requests_wallet_idx").on(table.walletId),
  statusIdx: index("withdrawal_requests_status_idx").on(table.status),
}));

export const escrowFunding = pgTable("escrow_funding", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  employerId: integer("employer_id").notNull(),
  escrowWalletId: integer("escrow_wallet_id").notNull(),
  amount: integer("amount").notNull(),
  status: text("status", { enum: ["pending", "funded", "released", "refunded"] }).default("pending"),
  pesapalOrderId: text("pesapal_order_id"),
  pesapalTrackingId: text("pesapal_tracking_id"),
  pesapalTransactionId: text("pesapal_transaction_id"),
  pesapalPaymentMethod: text("pesapal_payment_method"),
  pesapalVerified: boolean("pesapal_verified").default(false),
  fundedAt: timestamp("funded_at"),
  releasedAt: timestamp("released_at"),
  refundedAt: timestamp("refunded_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  jobIdx: index("escrow_funding_job_idx").on(table.jobId),
  employerIdx: index("escrow_funding_employer_idx").on(table.employerId),
  pesapalOrderIdx: index("escrow_funding_pesapal_order_idx").on(table.pesapalOrderId),
  statusIdx: index("escrow_funding_status_idx").on(table.status),
}));

export const platformConfig = pgTable("platform_config", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type", { enum: ["info", "success", "warning", "error"] }).default("info"),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdx: index("notifications_user_idx").on(table.userId),
  isReadIdx: index("notifications_is_read_idx").on(table.isRead),
}));

// === RELATIONS ===

export const usersRelations = relations(users, ({ one, many }) => ({
  jobs: many(jobs),
  applications: many(applications),
  wallet: one(wallets, {
    fields: [users.id],
    references: [wallets.userId],
  }),
  notifications: many(notifications),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  employer: one(users, {
    fields: [jobs.employerId],
    references: [users.id],
  }),
  applications: many(applications),
}));

export const applicationsRelations = relations(applications, ({ one }) => ({
  job: one(jobs, {
    fields: [applications.jobId],
    references: [jobs.id],
  }),
  seeker: one(users, {
    fields: [applications.seekerId],
    references: [users.id],
  }),
}));

export const walletsRelations = relations(wallets, ({ one, many }) => ({
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
  job: one(jobs, {
    fields: [wallets.jobId],
    references: [jobs.id],
  }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  wallet: one(wallets, {
    fields: [transactions.walletId],
    references: [wallets.id],
  }),
  fromWallet: one(wallets, {
    fields: [transactions.fromWalletId],
    references: [wallets.id],
  }),
  toWallet: one(wallets, {
    fields: [transactions.toWalletId],
    references: [wallets.id],
  }),
}));

export const withdrawalRequestsRelations = relations(withdrawalRequests, ({ one }) => ({
  user: one(users, {
    fields: [withdrawalRequests.userId],
    references: [users.id],
  }),
  wallet: one(wallets, {
    fields: [withdrawalRequests.walletId],
    references: [wallets.id],
  }),
}));

export const escrowFundingRelations = relations(escrowFunding, ({ one }) => ({
  job: one(jobs, {
    fields: [escrowFunding.jobId],
    references: [jobs.id],
  }),
  employer: one(users, {
    fields: [escrowFunding.employerId],
    references: [users.id],
  }),
  escrowWallet: one(wallets, {
    fields: [escrowFunding.escrowWalletId],
    references: [wallets.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

// === ZOD SCHEMAS ===

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, isVerified: true });
export const insertJobSchema = createInsertSchema(jobs).omit({ id: true, createdAt: true, employerId: true, status: true });
export const insertApplicationSchema = createInsertSchema(applications).omit({ id: true, createdAt: true, seekerId: true, status: true });
export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true, createdAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true, isRead: true });
export const insertWalletSchema = createInsertSchema(wallets).omit({ id: true, createdAt: true });
export const insertWithdrawalRequestSchema = createInsertSchema(withdrawalRequests).omit({ id: true, requestedAt: true, processedAt: true });
export const insertEscrowFundingSchema = createInsertSchema(escrowFunding).omit({ id: true, createdAt: true, fundedAt: true, releasedAt: true, refundedAt: true });
export const insertPlatformConfigSchema = createInsertSchema(platformConfig).omit({ id: true, updatedAt: true });

// === TYPES ===

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Job = typeof jobs.$inferSelect;
export type InsertJob = z.infer<typeof insertJobSchema>;

export type Application = typeof applications.$inferSelect;
export type InsertApplication = z.infer<typeof insertApplicationSchema>;

export type Wallet = typeof wallets.$inferSelect;
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;

export type WithdrawalRequest = typeof withdrawalRequests.$inferSelect;
export type InsertWithdrawalRequest = z.infer<typeof insertWithdrawalRequestSchema>;

export type EscrowFunding = typeof escrowFunding.$inferSelect;
export type InsertEscrowFunding = z.infer<typeof insertEscrowFundingSchema>;

export type PlatformConfig = typeof platformConfig.$inferSelect;
export type InsertPlatformConfig = z.infer<typeof insertPlatformConfigSchema>;

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

// Request Types
export type LoginRequest = { username: string; password: string };
export type RegisterRequest = InsertUser;
export type ForgotPasswordRequest = { email: string };
export type ResetPasswordRequest = { token: string; newPassword: string };

export type CreateJobRequest = InsertJob;
export type UpdateJobStatusRequest = { status: Job["status"] };

export type CreateApplicationRequest = InsertApplication;
export type UpdateApplicationStatusRequest = { status: Application["status"] };

export type DepositRequest = { amount: number; phoneNumber: string };
export type WithdrawRequest = { amount: number; phoneNumber: string };

// Payment Types
export type PaySeekerRequest = { jobId: number; amount: number };
export type AssignJobRequest = { applicationId: number };
export type SubmitWorkRequest = { jobId: number; submissionNotes?: string };
export type ApproveWorkRequest = { jobId: number; approved: boolean; feedback?: string };

// Wallet & Escrow Types
export type FundEscrowRequest = { jobId: number; amount: number; phoneNumber: string };
export type ReleaseEscrowRequest = { jobId: number };
export type RefundEscrowRequest = { jobId: number; reason?: string };
export type CreateWithdrawalRequest = { amount: number; phoneNumber: string };
export type ProcessWithdrawalRequest = { withdrawalId: number };

// Pesapal IPN Types
export type PesapalIPNRequest = {
  OrderTrackingId: string;
  OrderMerchantReference: string;
  OrderNotificationType: string;
};

// M-Pesa B2C Callback Types
export type MpesaB2CCallbackRequest = {
  Result: {
    ResultType: number;
    ResultCode: number;
    ResultDesc: string;
    OriginatorConversationID: string;
    ConversationID: string;
    TransactionID: string;
    ResultParameters?: {
      ResultParameter: Array<{ Key: string; Value: string | number }>;
    };
  };
};
