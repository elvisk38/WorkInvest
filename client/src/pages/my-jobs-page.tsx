import { useQuery } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Loader2, Briefcase, Users, Plus } from "lucide-react";
import { Link } from "wouter";
import { api } from "@shared/routes";

export default function MyJobsPage() {
  const { data: jobs, isLoading } = useQuery({
    queryKey: [api.jobs.myJobs.path],
    queryFn: async () => {
      const res = await fetch(api.jobs.myJobs.path);
      if (!res.ok) throw new Error("Failed to fetch jobs");
      return res.json();
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">My Posted Jobs</h1>
          <p className="text-white/60">Manage all your job postings</p>
        </div>
        <Link href="/post-job">
          <Button className="glass-button gap-2" data-testid="button-new-job">
            <Plus className="w-4 h-4" /> Post New Job
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
        </div>
      ) : !jobs?.length ? (
        <GlassCard className="p-12 text-center">
          <Briefcase className="w-16 h-16 mx-auto mb-4 text-white/20" />
          <h3 className="text-xl font-bold text-white mb-2">No Jobs Posted Yet</h3>
          <p className="text-white/60 mb-6">Start hiring by posting your first job</p>
          <Link href="/post-job">
            <Button className="glass-button">Post Your First Job</Button>
          </Link>
        </GlassCard>
      ) : (
        <div className="grid gap-4">
          {jobs.map((job: any) => (
            <GlassCard key={job.id} className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="bg-white/10 p-3 rounded-lg">
                    <Briefcase className="w-6 h-6 text-teal-400" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">{job.title}</h3>
                    <p className="text-white/60 text-sm">{job.location} - {job.category}</p>
                    <p className="text-white/50 text-sm mt-2 line-clamp-2">{job.description}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-3 shrink-0">
                  <StatusBadge status={job.status} />
                  <p className="text-teal-400 font-mono font-bold">
                    KES {(job.budget / 100).toLocaleString()}
                  </p>
                  <Link href={`/jobs/${job.id}/applications`}>
                    <Button size="sm" variant="outline" className="bg-transparent border-white/20 text-white hover:bg-white/5 gap-2" data-testid={`button-applicants-${job.id}`}>
                      <Users className="w-4 h-4" /> View Applicants
                    </Button>
                  </Link>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
