import { useQuery } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Loader2, FileText, Briefcase, Clock } from "lucide-react";
import { Link } from "wouter";
import { api, buildUrl } from "@shared/routes";

export default function MyApplicationsPage() {
  const { data: applications, isLoading } = useQuery({
    queryKey: [api.applications.myApplications.path],
    queryFn: async () => {
      const res = await fetch(api.applications.myApplications.path);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">My Applications</h1>
        <p className="text-white/60">Track the status of your job applications</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
        </div>
      ) : !applications?.length ? (
        <GlassCard className="p-12 text-center">
          <FileText className="w-16 h-16 mx-auto mb-4 text-white/20" />
          <h3 className="text-xl font-bold text-white mb-2">No Applications Yet</h3>
          <p className="text-white/60 mb-6">Start applying to jobs to see your applications here</p>
          <Link href="/jobs">
            <button className="glass-button px-6 py-3">Browse Jobs</button>
          </Link>
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {applications.map((app: any) => (
            <Link key={app.id} href={`/jobs/${app.jobId}`}>
              <GlassCard variant="interactive" className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="bg-white/10 p-3 rounded-lg">
                      <Briefcase className="w-6 h-6 text-teal-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-lg">{app.job?.title || "Job"}</h3>
                      <p className="text-white/60 text-sm">{app.job?.location} - {app.job?.category}</p>
                      <div className="flex items-center gap-2 mt-2 text-white/40 text-xs">
                        <Clock className="w-3 h-3" />
                        <span>Applied {new Date(app.createdAt).toLocaleDateString()}</span>
                      </div>
                      {app.coverLetter && (
                        <p className="text-white/50 text-sm mt-2 line-clamp-2">{app.coverLetter}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge 
                      status={app.status === 'approved' ? 'approved' : app.status === 'rejected' ? 'rejected' : 'pending'} 
                    />
                    <p className="text-teal-400 font-mono font-bold mt-2">
                      KES {((app.job?.budget || 0) / 100).toLocaleString()}
                    </p>
                  </div>
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
