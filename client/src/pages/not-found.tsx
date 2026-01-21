import { Link } from "wouter";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4">
      <GlassCard className="max-w-md w-full text-center p-12">
        <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-6 opacity-80" />
        <h1 className="text-4xl font-display font-bold text-white mb-4">404</h1>
        <p className="text-white/60 mb-8">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link href="/">
          <Button className="glass-button w-full">Return Home</Button>
        </Link>
      </GlassCard>
    </div>
  );
}
