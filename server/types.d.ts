import { User } from "@shared/schema";

declare global {
  namespace Express {
    interface User extends Omit<import("@shared/schema").User, "password"> {
      id: number;
      username: string;
      email: string | null;
      role: "seeker" | "employer" | "admin";
      fullName: string;
      mpesaNumber: string | null;
      isVerified: boolean | null;
      createdAt: Date | null;
    }
  }
}

export {};
