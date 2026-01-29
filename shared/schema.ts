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
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  jobIdx: index("applications_job_idx").on(table.jobId),
  seekerIdx: index("applications_seeker_idx").on(table.seekerId),
  statusIdx: index("applications_status_idx").on(table.status),
  uniqueApplication: index("applications_unique_seeker_job_idx").on(table.seekerId, table.jobId),
}));

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  balance: integer("balance").notNull().default(0),
  frozenBalance: integer("frozen_balance").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id").notNull(),
  type: text("type", { enum: ["deposit", "withdrawal", "payment_in", "payment_out", "commission"] }).notNull(),
  amount: integer("amount").notNull(),
  reference: text("reference"),
  description: text("description"),
  status: text("status", { enum: ["pending", "completed", "failed"] }).default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  walletIdx: index("transactions_wallet_idx").on(table.walletId),
  typeIdx: index("transactions_type_idx").on(table.type),
  createdAtIdx: index("transactions_created_at_idx").on(table.createdAt),
}));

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
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  wallet: one(wallets, {
    fields: [transactions.walletId],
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

// === TYPES ===

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Job = typeof jobs.$inferSelect;
export type InsertJob = z.infer<typeof insertJobSchema>;

export type Application = typeof applications.$inferSelect;
export type InsertApplication = z.infer<typeof insertApplicationSchema>;

export type Wallet = typeof wallets.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;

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
