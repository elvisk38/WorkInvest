import { useQuery } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, 
  DollarSign, 
  Briefcase,
  CheckCircle,
  Clock,
  Loader2
} from "lucide-react";
import { format } from "date-fns";
import type { Application, Job } from "@shared/schema";

interface ApplicationWithJob extends Application {
  job: Job;
}

export default function EarningsPage() {
  const { data: applications, isLoading } = useQuery<ApplicationWithJob[]>({
    queryKey: ["/api/applications/my"],
  });

  const { data: stats } = useQuery<{
    walletBalance: number;
    totalEarnings: number;
  }>({
    queryKey: ["/api/stats/dashboard"],
  });

  const formatCurrency = (cents: number) => {
    return `KES ${(cents / 100).toLocaleString()}`;
  };

  const completedJobs = applications?.filter(a => a.status === 'approved') || [];
  const pendingApplications = applications?.filter(a => a.status === 'pending') || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <TrendingUp className="w-8 h-8 text-green-400" />
          My Earnings
        </h1>
        <p className="text-white/60 mt-2">Track your job earnings and payment history</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Total Earnings</p>
              <p className="text-2xl font-bold text-green-400">{formatCurrency(stats?.totalEarnings || 0)}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Completed Jobs</p>
              <p className="text-2xl font-bold text-white">{completedJobs.length}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
              <Clock className="w-6 h-6 text-yellow-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Pending Applications</p>
              <p className="text-2xl font-bold text-white">{pendingApplications.length}</p>
            </div>
          </div>
        </GlassCard>
      </div>

      <GlassCard className="overflow-hidden">
        <div className="p-4 border-b border-white/10">
          <h3 className="text-lg font-semibold text-white">Earnings History</h3>
        </div>
        <div className="divide-y divide-white/10">
          {completedJobs.length > 0 ? (
            completedJobs.map((app) => (
              <div key={app.id} className="p-4 flex items-center justify-between hover:bg-white/5">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                    <Briefcase className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">{app.job.title}</p>
                    <p className="text-white/50 text-sm">
                      {app.job.location} | Completed {app.createdAt && format(new Date(app.createdAt), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-green-400 font-bold">{formatCurrency(app.job.budget)}</p>
                  <Badge variant="default" className="bg-green-500/20 text-green-400 border-green-500/30">
                    Paid
                  </Badge>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center">
              <TrendingUp className="w-12 h-12 text-white/20 mx-auto mb-4" />
              <p className="text-white/50">No completed jobs yet</p>
              <p className="text-white/30 text-sm mt-1">Start applying to jobs to earn money!</p>
            </div>
          )}
        </div>
      </GlassCard>

      {pendingApplications.length > 0 && (
        <GlassCard className="overflow-hidden">
          <div className="p-4 border-b border-white/10">
            <h3 className="text-lg font-semibold text-white">Potential Earnings</h3>
            <p className="text-white/50 text-sm">Jobs you've applied for</p>
          </div>
          <div className="divide-y divide-white/10">
            {pendingApplications.map((app) => (
              <div key={app.id} className="p-4 flex items-center justify-between hover:bg-white/5">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-yellow-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium">{app.job.title}</p>
                    <p className="text-white/50 text-sm">{app.job.location}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-white/60 font-medium">{formatCurrency(app.job.budget)}</p>
                  <Badge variant="secondary">Pending</Badge>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
}
