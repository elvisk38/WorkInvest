import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User } from "@shared/schema";
import rateLimit from "express-rate-limit";
import { sendPasswordResetEmail } from "./email";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: "Too many attempts. Please try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { message: "Too many registration attempts. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: { message: "Too many password reset attempts. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const parts = stored.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const [hashed, salt] = parts;
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  if (hashedBuf.length !== suppliedBuf.length) {
    return false;
  }
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "majira-secret-key-2024",
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      secure: app.get("env") === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
  };

  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
  }

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      const user = await storage.getUserByUsername(username);
      if (!user || !(await comparePasswords(password, user.password))) {
        return done(null, false);
      } else {
        return done(null, user);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    const user = await storage.getUser(id as number);
    done(null, user);
  });

  app.post("/api/auth/register", registerLimiter, async (req, res, next) => {
    try {
      const { username, password, email, fullName, role, mpesaNumber } = req.body;

      // Username validation - letters, numbers, underscores only
      if (!username || username.length < 3) {
        return res.status(400).json({ message: "Username must be at least 3 characters" });
      }
      if (username.length > 30) {
        return res.status(400).json({ message: "Username must be 30 characters or less" });
      }
      if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        return res.status(400).json({ message: "Username can only contain letters, numbers, and underscores" });
      }

      // Password validation
      if (!password || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      // Full name validation
      if (!fullName || fullName.length < 2) {
        return res.status(400).json({ message: "Full name is required" });
      }
      if (fullName.length > 100) {
        return res.status(400).json({ message: "Full name must be 100 characters or less" });
      }

      // Role validation
      if (!role || !["seeker", "employer"].includes(role)) {
        return res.status(400).json({ message: "Please select a valid role (Job Seeker or Employer)" });
      }

      // Email validation (if provided)
      if (email && email.trim() !== '') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
          return res.status(400).json({ message: "Please enter a valid email address" });
        }
      }

      // Kenyan phone number validation (if provided)
      if (mpesaNumber && mpesaNumber.trim() !== '') {
        const phoneRegex = /^(254|0)?[17]\d{8}$/;
        if (!phoneRegex.test(mpesaNumber.replace(/\s/g, ''))) {
          return res.status(400).json({ message: "Please enter a valid Kenyan phone number (e.g., 0712345678 or 254712345678)" });
        }
      }

      const existingUser = await storage.getUserByUsername(username.trim().toLowerCase());
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }

      if (email) {
        const existingEmail = await storage.getUserByEmail(email.trim().toLowerCase());
        if (existingEmail) {
          return res.status(400).json({ message: "Email already registered" });
        }
      }

      const hashedPassword = await hashPassword(req.body.password);
      const user = await storage.createUser({
        ...req.body,
        password: hashedPassword,
      });

      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(user);
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/auth/login", authLimiter, (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) {
        return res.status(401).json({ message: "Invalid username or password" });
      }
      req.login(user, (loginErr) => {
        if (loginErr) return next(loginErr);
        res.status(200).json(user);
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });

  // Forgot Password
  app.post("/api/auth/forgot-password", passwordResetLimiter, async (req, res) => {
    const { email } = req.body;
    
    const user = await storage.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ message: "No account found with that email" });
    }

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await storage.createPasswordResetToken(user.id, token, expiresAt);

    // Send password reset email via Resend
    const emailResult = await sendPasswordResetEmail(email, token, user.fullName);
    
    if (!emailResult.success) {
      console.error('Failed to send password reset email:', emailResult.error);
    }
    
    res.json({ 
      message: "If an account exists with that email, you will receive a password reset link. For assistance, contact admin@workinvest.co.ke"
    });
  });

  // Reset Password
  app.post("/api/auth/reset-password", passwordResetLimiter, async (req, res) => {
    const { token, newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const resetToken = await storage.getPasswordResetToken(token);
    
    if (!resetToken) {
      return res.status(400).json({ message: "Invalid reset token" });
    }

    if (resetToken.used) {
      return res.status(400).json({ message: "This reset link has already been used" });
    }

    if (new Date() > resetToken.expiresAt) {
      return res.status(400).json({ message: "Reset link has expired" });
    }

    const hashedPassword = await hashPassword(newPassword);
    await storage.updateUserPassword(resetToken.userId, hashedPassword);
    await storage.markTokenUsed(resetToken.id);

    res.json({ message: "Password has been reset successfully" });
  });

  // Update Profile
  app.patch("/api/auth/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const { fullName, email, mpesaNumber } = req.body;
    const userId = (req.user as any).id;
    
    try {
      const updatedUser = await storage.updateUserProfile(userId, { fullName, email, mpesaNumber });
      res.json(updatedUser);
    } catch (err) {
      res.status(500).json({ message: "Failed to update profile" });
    }
  });
}
