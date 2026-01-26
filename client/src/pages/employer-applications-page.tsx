import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, Check, X, FileText, User, Phone, Mail, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export default function EmployerApplicationsPage() {
  const [, params] = useRoute("/jobs/:id/applications");
  const jobId = params?.id;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: job } = useQuery({
    queryKey: [api.jobs.get.path, jobId],
    queryFn: async () => {
      const res = await fetch(buildUrl(api.jobs.get.path, { id: jobId! }));
      if (!res.ok) throw new Error("Failed to fetch job");
      return res.json();
    },
    enabled: !!jobId,
  });

  const { data: applications, isLoading } = useQuery({
    queryKey: [api.applications.listByJob.path, jobId],
    queryFn: async () => {
      const res = await fetch(buildUrl(api.applications.listByJob.path, { id: jobId! }));
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
    enabled: !!jobId,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "approved" | "rejected" }) => {
      const res = await fetch(buildUrl(api.applications.updateStatus.path, { id }), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      return res.json();
    },
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: [api.applications.listByJob.path, jobId] });
      toast({
        title: status === "approved" ? "Application Approved" : "Application Rejected",
        description: status === "approved" 
          ? "The applicant has been notified and can now start the job."
          : "The applicant has been notified of your decision.",
      });
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/dashboard">
          <Button variant="ghost" size="icon" className="text-white/60 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Applicants</h1>
          <p className="text-white/60">{job?.title || "Loading..."}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
        </div>
      ) : !applications?.length ? (
        <GlassCard className="p-12 text-center">
          <User className="w-16 h-16 mx-auto mb-4 text-white/20" />
          <h3 className="text-xl font-bold text-white mb-2">No Applications Yet</h3>
          <p className="text-white/60">When job seekers apply, they will appear here</p>
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {applications.map((app: any) => (
            <GlassCard key={app.id} className="p-6">
              <div className="flex items-start justify-between gap-6">
                <div className="flex items-start gap-4">
                  <Avatar className="w-12 h-12 bg-gradient-to-br from-teal-400 to-purple-500">
                    <AvatarFallback className="text-white font-bold">
                      {app.seeker?.fullName?.split(' ').map((n: string) => n[0]).join('').toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-bold text-white text-lg">{app.seeker?.fullName || "Anonymous"}</h3>
                    <div className="flex flex-wrap gap-4 mt-2 text-sm text-white/60">
                      {app.seeker?.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {app.seeker.email}
                        </span>
                      )}
                      {app.seeker?.mpesaNumber && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {app.seeker.mpesaNumber}
                        </span>
                      )}
                    </div>
                    
                    {app.coverLetter && (
                      <div className="mt-4 p-4 bg-white/5 rounded-lg border border-white/10">
                        <p className="text-sm text-white/70 font-medium mb-1">Cover Letter:</p>
                        <p className="text-white/90 text-sm">{app.coverLetter}</p>
                      </div>
                    )}

                    {app.cvUrl && (
                      <a 
                        href={app.cvUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 mt-3 text-teal-400 hover:text-teal-300 text-sm"
                      >
                        <FileText className="w-4 h-4" />
                        View CV/Resume
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-3">
                  <StatusBadge status={app.status} />
                  
                  {app.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-500/50 text-red-400 hover:bg-red-500/20"
                        onClick={() => updateStatusMutation.mutate({ id: app.id, status: 'rejected' })}
                        disabled={updateStatusMutation.isPending}
                        data-testid={`button-reject-${app.id}`}
                      >
                        <X className="w-4 h-4 mr-1" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        className="bg-teal-500 hover:bg-teal-600"
                        onClick={() => updateStatusMutation.mutate({ id: app.id, status: 'approved' })}
                        disabled={updateStatusMutation.isPending}
                        data-testid={`button-approve-${app.id}`}
                      >
                        <Check className="w-4 h-4 mr-1" /> Approve
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
