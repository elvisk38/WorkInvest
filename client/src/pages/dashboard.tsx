import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { Link } from "wouter";
import { Briefcase, ArrowRight, UserCheck, TrendingUp, Clock, Users, Loader2, FileText } from "lucide-react";
import { api } from "@shared/routes";

export default function Dashboard() {
  const { user } = useAuth();
  
  if (!user) return null;

  if (user.role === "employer") {
    return <EmployerDashboard />;
  }

  return <SeekerDashboard />;
}

function SeekerDashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: [api.stats.dashboard.path],
    queryFn: async () => {
      const res = await fetch(api.stats.dashboard.path);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
  });

  const { data: jobs, isLoading: jobsLoading } = useQuery({
    queryKey: [api.jobs.list.path],
    queryFn: async () => {
      const res = await fetch(api.jobs.list.path);
      if (!res.ok) throw new Error("Failed to fetch jobs");
      return res.json();
    },
  });

  const { data: myApps } = useQuery({
    queryKey: [api.applications.myApplications.path],
    queryFn: async () => {
      const res = await fetch(api.applications.myApplications.path);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
  });
  
  return (
    <>
      <SEO 
        title="Dashboard | WorkInvest Kenya"
        description="Manage your job applications, track earnings, and find new opportunities. Your personalised WorkInvest dashboard for career success in Kenya."
        keywords="job dashboard, career management, Kenya employment, job seeker dashboard, WorkInvest"
        url="/dashboard"
      />
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Welcome back!</h1>
          <p className="text-white/60">Here are the latest opportunities for you</p>
        </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6 bg-gradient-to-br from-purple-500/20 to-transparent">
          <FileText className="w-8 h-8 text-purple-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">
            {statsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : stats?.totalApplications || 0}
          </h3>
          <p className="text-white/60">My Applications</p>
        </GlassCard>
        <GlassCard className="p-6 bg-gradient-to-br from-teal-500/20 to-transparent">
          <UserCheck className="w-8 h-8 text-teal-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">
            {statsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : stats?.activeJobs || 0}
          </h3>
          <p className="text-white/60">Jobs Approved</p>
        </GlassCard>
        <GlassCard className="p-6 bg-gradient-to-br from-blue-500/20 to-transparent">
          <TrendingUp className="w-8 h-8 text-blue-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">
            KES {statsLoading ? "..." : ((stats?.walletBalance || 0) / 100).toLocaleString()}
          </h3>
          <p className="text-white/60">Wallet Balance</p>
        </GlassCard>
      </div>

      {myApps && myApps.length > 0 && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-white">Recent Applications</h2>
            <Link href="/my-applications">
              <Button variant="ghost" className="text-primary" data-testid="link-view-applications">
                View All <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
          <div className="grid gap-4">
            {myApps.slice(0, 3).map((app: any) => (
              <Link key={app.id} href={`/jobs/${app.jobId}`}>
                <GlassCard variant="interactive" className="flex items-center justify-between p-6">
                  <div className="flex items-center gap-4">
                    <div className="bg-white/10 p-2 rounded-lg">
                      <Briefcase className="w-5 h-5 text-teal-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white">{app.job?.title}</h3>
                      <p className="text-white/50 text-sm">{app.job?.location}</p>
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </GlassCard>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-white">Latest Jobs</h2>
          <Link href="/jobs">
            <Button variant="ghost" className="text-primary" data-testid="link-view-jobs">
              View All <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>

        {jobsLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="grid gap-4">
            {jobs?.slice(0, 5).map((job: any) => (
              <Link key={job.id} href={`/jobs/${job.id}`}>
                <GlassCard variant="interactive" className="flex items-center justify-between p-6">
                  <div>
                    <h3 className="font-bold text-white text-lg">{job.title}</h3>
                    <p className="text-white/60 text-sm mt-1">{job.location} - {job.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-teal-400">KES {(job.budget / 100).toLocaleString()}</p>
                    <StatusBadge status={job.status} className="mt-2 inline-block" />
                  </div>
                </GlassCard>
              </Link>
            ))}
          </div>
        )}
      </div>
      </div>
    </>
  );
}

function EmployerDashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: [api.stats.dashboard.path],
    queryFn: async () => {
      const res = await fetch(api.stats.dashboard.path);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
  });

  const { data: myJobs, isLoading: jobsLoading } = useQuery({
    queryKey: [api.jobs.myJobs.path],
    queryFn: async () => {
      const res = await fetch(api.jobs.myJobs.path);
      if (!res.ok) throw new Error("Failed to fetch jobs");
      return res.json();
    },
  });

  return (
    <>
      <SEO 
        title="Employer Dashboard | WorkInvest Kenya"
        description="Manage your job postings, review applications, and hire skilled professionals. Your employer dashboard for finding talent in Kenya."
        keywords="employer dashboard, hire professionals Kenya, post jobs, manage applicants, WorkInvest employer"
        url="/dashboard"
      />
      <div className="space-y-8">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Employer Dashboard</h1>
            <p className="text-white/60">Manage your job postings and applicants</p>
          </div>
        <Link href="/post-job">
          <Button className="glass-button" data-testid="button-post-job">Post New Job</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <GlassCard className="p-6 bg-gradient-to-br from-purple-500/20 to-transparent">
          <Briefcase className="w-8 h-8 text-purple-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">
            {statsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : stats?.totalJobs || 0}
          </h3>
          <p className="text-white/60">Total Jobs Posted</p>
        </GlassCard>
        <GlassCard className="p-6 bg-gradient-to-br from-teal-500/20 to-transparent">
          <Clock className="w-8 h-8 text-teal-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">
            {statsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : stats?.activeJobs || 0}
          </h3>
          <p className="text-white/60">Active Jobs</p>
        </GlassCard>
        <GlassCard className="p-6 bg-gradient-to-br from-blue-500/20 to-transparent">
          <TrendingUp className="w-8 h-8 text-blue-400 mb-4" />
          <h3 className="text-2xl font-bold text-white mb-1">
            KES {statsLoading ? "..." : ((stats?.walletBalance || 0) / 100).toLocaleString()}
          </h3>
          <p className="text-white/60">Wallet Balance</p>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <h3 className="text-xl font-bold text-white mb-6">Your Posted Jobs</h3>
        {jobsLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : !myJobs?.length ? (
          <div className="text-center py-10">
            <Briefcase className="w-12 h-12 mx-auto mb-4 text-white/20" />
            <p className="text-white/50 mb-4">You haven't posted any jobs yet</p>
            <Link href="/post-job">
              <Button className="glass-button">Post Your First Job</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {myJobs.map((job: any) => (
              <div key={job.id} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                <div>
                  <h4 className="font-bold text-white">{job.title}</h4>
                  <p className="text-sm text-white/50">{job.location} - KES {(job.budget / 100).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-4">
                  <StatusBadge status={job.status} />
                  <Link href={`/jobs/${job.id}/applications`}>
                    <Button size="sm" variant="ghost" className="text-teal-400 hover:text-teal-300" data-testid={`button-manage-${job.id}`}>
                      <Users className="w-4 h-4 mr-2" /> View Applicants
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
      </div>
    </>
  );
}
