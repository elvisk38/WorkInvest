import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(), // Phone number acts as username
  email: text("email"),
  password: text("password").notNull(),
  role: text("role", { enum: ["seeker", "employer", "admin"] }).notNull().default("seeker"),
  fullName: text("full_name").notNull(),
  mpesaNumber: text("mpesa_number"),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  employerId: integer("employer_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(), // e.g. 'digital', 'data_entry', 'field_work'
  budget: integer("budget").notNull(), // stored in cents/lowest unit
  status: text("status", { enum: ["open", "assigned", "submitted", "approved", "rejected", "completed"] }).default("open"),
  location: text("location").default("Remote"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const applications = pgTable("applications", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  seekerId: integer("seeker_id").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).default("pending"),
  coverLetter: text("cover_letter"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  balance: integer("balance").notNull().default(0), // KES cents
  frozenBalance: integer("frozen_balance").notNull().default(0), // Escrowed funds
  createdAt: timestamp("created_at").defaultNow(),
});

export const transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id").notNull(),
  type: text("type", { enum: ["deposit", "withdrawal", "payment_in", "payment_out", "commission"] }).notNull(),
  amount: integer("amount").notNull(), // KES cents
  reference: text("reference"), // MPesa Transaction ID
  status: text("status", { enum: ["pending", "completed", "failed"] }).default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===

export const usersRelations = relations(users, ({ one, many }) => ({
  jobs: many(jobs),
  applications: many(applications),
  wallet: one(wallets, {
    fields: [users.id],
    references: [wallets.userId],
  }),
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

// === ZOD SCHEMAS ===

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, isVerified: true });
export const insertJobSchema = createInsertSchema(jobs).omit({ id: true, createdAt: true, employerId: true, status: true });
export const insertApplicationSchema = createInsertSchema(applications).omit({ id: true, createdAt: true, seekerId: true, status: true });
export const insertTransactionSchema = createInsertSchema(transactions).omit({ id: true, createdAt: true });

// === TYPES ===

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Job = typeof jobs.$inferSelect;
export type InsertJob = z.infer<typeof insertJobSchema>;

export type Application = typeof applications.$inferSelect;
export type InsertApplication = z.infer<typeof insertApplicationSchema>;

export type Wallet = typeof wallets.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;

// Request Types
export type LoginRequest = { username: string; password: string };
export type RegisterRequest = InsertUser;

export type CreateJobRequest = InsertJob;
export type UpdateJobStatusRequest = { status: Job["status"] };

export type CreateApplicationRequest = InsertApplication;
export type UpdateApplicationStatusRequest = { status: Application["status"] };

export type DepositRequest = { amount: number; phoneNumber: string }; // MPesa STK Push
export type WithdrawRequest = { amount: number; phoneNumber: string };
