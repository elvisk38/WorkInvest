import { cn } from "@/lib/utils";
import { motion, HTMLMotionProps } from "framer-motion";
import { ReactNode } from "react";

interface GlassCardProps extends HTMLMotionProps<"div"> {
  children: ReactNode;
  className?: string;
  variant?: "default" | "interactive";
}

export function GlassCard({ children, className, variant = "default", ...props }: GlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl",
        variant === "interactive" && "hover:bg-white/10 hover:border-white/20 hover:scale-[1.02] cursor-pointer transition-all duration-300",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}
