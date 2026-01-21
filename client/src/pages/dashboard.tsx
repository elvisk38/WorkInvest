import { useAuth } from "@/hooks/use-auth";
import { useJobs } from "@/hooks/use-jobs";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Briefcase, ArrowRight, UserCheck, TrendingUp } from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  
  if (!user) return null;

  if (user.role === "employer") {
    return <EmployerDashboard />;
  }

  return <SeekerDashboard />;
}

function SeekerDashboard() {
  const { data: jobs } = useJobs();
  
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Welcome back!</h1>
        <p className="text-white/60">Here are the latest opportunities for you</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6 bg-gradient-to-br from-purple-500/20 to-transparent">
          <Briefcase className="w-8 h-8 text-purple-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">12</h3>
          <p className="text-white/60">Active Applications</p>
        </GlassCard>
        <GlassCard className="p-6 bg-gradient-to-br from-teal-500/20 to-transparent">
          <UserCheck className="w-8 h-8 text-teal-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">4</h3>
          <p className="text-white/60">Jobs Completed</p>
        </GlassCard>
        <GlassCard className="p-6 bg-gradient-to-br from-blue-500/20 to-transparent">
          <TrendingUp className="w-8 h-8 text-blue-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">KES 15,200</h3>
          <p className="text-white/60">Total Earnings</p>
        </GlassCard>
      </div>

      <div>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Latest Jobs</h2>
          <Link href="/jobs">
            <Button variant="link" className="text-primary">View All <ArrowRight className="w-4 h-4 ml-2" /></Button>
          </Link>
        </div>

        <div className="grid gap-4">
          {jobs?.slice(0, 3).map(job => (
            <Link key={job.id} href={`/jobs/${job.id}`}>
              <GlassCard variant="interactive" className="flex items-center justify-between p-6">
                <div>
                  <h3 className="font-bold text-white text-lg">{job.title}</h3>
                  <p className="text-white/60 text-sm mt-1">{job.location} • {job.category}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-teal-400">KES {(job.budget / 100).toLocaleString()}</p>
                  <StatusBadge status={job.status as any} className="mt-2 inline-block" />
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function EmployerDashboard() {
  const { data: jobs } = useJobs(); // In real app, filter by employer ID

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Employer Overview</h1>
          <p className="text-white/60">Manage your job postings and applicants</p>
        </div>
        <Link href="/post-job">
          <Button className="glass-button">Post New Job</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6">
          <h3 className="text-lg font-bold text-white mb-2">Active Jobs</h3>
          <p className="text-3xl font-mono text-primary">5</p>
        </GlassCard>
        <GlassCard className="p-6">
          <h3 className="text-lg font-bold text-white mb-2">Total Applicants</h3>
          <p className="text-3xl font-mono text-teal-400">24</p>
        </GlassCard>
        <GlassCard className="p-6">
          <h3 className="text-lg font-bold text-white mb-2">Pending Review</h3>
          <p className="text-3xl font-mono text-yellow-400">8</p>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <h3 className="text-xl font-bold text-white mb-6">Your Recent Jobs</h3>
        <div className="space-y-4">
          {jobs?.slice(0, 5).map(job => (
            <div key={job.id} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
              <div>
                <h4 className="font-bold text-white">{job.title}</h4>
                <p className="text-sm text-white/50">Posted 2 days ago</p>
              </div>
              <div className="flex items-center gap-4">
                <StatusBadge status={job.status as any} />
                <Button size="sm" variant="ghost" className="text-white/60 hover:text-white">Manage</Button>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
