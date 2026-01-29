import { useParams, useLocation } from "wouter";
import { useJob } from "@/hooks/use-jobs";
import { useAuth } from "@/hooks/use-auth";
import { useCreateApplication, useApplicationsByJob } from "@/hooks/use-applications";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { JobApplicationForm, type ApplicationFormData } from "@/components/JobApplicationForm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SEO } from "@/components/SEO";
import { Loader2, ArrowLeft, MapPin, DollarSign, Calendar, Briefcase, CheckCircle, Clock, Send, CreditCard, XCircle, User } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";

export default function JobDetailsPage() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const jobId = Number(id);
  const { user } = useAuth();
  const { data: job, isLoading, refetch: refetchJob } = useJob(jobId);
  const { data: applications } = useApplicationsByJob(jobId);
  const createApplication = useCreateApplication();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [applicationOpen, setApplicationOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedApplicationId, setSelectedApplicationId] = useState<number | null>(null);

  const isEmployer = user?.role === 'employer' && job?.employerId === user.id;
  const isAssignedSeeker = user?.role === 'seeker' && job?.assignedSeekerId === user.id;

  const assignJobMutation = useMutation({
    mutationFn: async (applicationId: number) => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/assign`, { applicationId });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Job Assigned", description: "The applicant has been assigned to this job." });
      refetchJob();
      queryClient.invalidateQueries({ queryKey: ['/api/applications'] });
    },
    onError: (error: Error) => {
      toast({ title: "Assignment Failed", description: error.message, variant: "destructive" });
    },
  });

  const submitWorkMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/submit`, {});
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Work Submitted", description: "Your work has been submitted for review." });
      refetchJob();
    },
    onError: (error: Error) => {
      toast({ title: "Submission Failed", description: error.message, variant: "destructive" });
    },
  });

  const reviewWorkMutation = useMutation({
    mutationFn: async ({ approved, feedback }: { approved: boolean; feedback?: string }) => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/review`, { approved, feedback });
      return res.json();
    },
    onSuccess: (_, variables) => {
      toast({ 
        title: variables.approved ? "Work Approved" : "Revision Requested",
        description: variables.approved ? "You can now process payment." : "The seeker will revise their work."
      });
      refetchJob();
      setReviewDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Review Failed", description: error.message, variant: "destructive" });
    },
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/jobs/${jobId}/pay`, { amount: job?.budget });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Payment Sent!", description: "The job seeker has been paid successfully." });
      refetchJob();
      setPaymentDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Payment Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleApply = async (data: ApplicationFormData) => {
    await createApplication.mutateAsync(data);
    setApplicationOpen(false);
    toast({ title: "Application Submitted", description: "Your application has been sent to the employer." });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="text-center py-20">
        <h1 className="text-2xl font-bold text-white">Job not found</h1>
        <Button onClick={() => setLocation("/jobs")} variant="ghost" className="text-primary mt-4">
          Return to Jobs
        </Button>
      </div>
    );
  }

  const getJobTypeBadge = () => {
    const colors = {
      casual: "bg-green-500/20 text-green-400 border-green-500/30",
      professional: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      contract: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    };
    return (
      <Badge className={`${colors[job.jobType as keyof typeof colors] || colors.casual} border`}>
        {job.jobType || 'casual'}
      </Badge>
    );
  };

  return (
    <>
      <SEO 
        title={`${job.title} | Apply on WorkInvest Kenya`}
        description={`${job.description?.substring(0, 150) || 'Job opportunity'} - Apply now on WorkInvest. Location: ${job.location || 'Kenya'}. Budget: KES ${(job.budget / 100).toLocaleString()}.`}
        keywords={`${job.title}, ${job.category}, Kenya jobs, ${job.location || 'Kenya'} jobs, apply now`}
        url={`/jobs/${job.id}`}
        jobPosting={{
          title: job.title,
          description: job.description || '',
          datePosted: job.createdAt ? new Date(job.createdAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          validThrough: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          employmentType: job.jobType === 'contract' ? 'CONTRACT' : 'TEMPORARY',
          location: job.location || 'Kenya',
          salary: job.budget / 100,
        }}
      />
      <div className="max-w-4xl mx-auto space-y-6">
        <Button 
          variant="ghost" 
          className="text-white/60 hover:text-white pl-0" 
          onClick={() => setLocation("/jobs")}
          data-testid="button-back-to-jobs"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Jobs
        </Button>

        <GlassCard className="p-8">
          <div className="flex flex-col md:flex-row justify-between gap-6 mb-8">
            <div>
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h1 className="text-3xl font-display font-bold text-white">{job.title}</h1>
                <StatusBadge status={job.status as any} />
                {getJobTypeBadge()}
              </div>
              <p className="text-white/60 text-lg">Posted by Employer #{job.employerId}</p>
            </div>
          
          <div className="flex flex-col items-end gap-2">
            <span className="text-3xl font-bold text-teal-400 font-mono">
              KES {(job.budget / 100).toLocaleString()}
            </span>
            <span className="text-sm text-white/40">Fixed Price</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 border-y border-white/10 py-6">
          <div className="flex items-center gap-3 text-white/80">
            <MapPin className="w-5 h-5 text-primary" />
            <span>{job.location || "Remote"}</span>
          </div>
          <div className="flex items-center gap-3 text-white/80">
            <Briefcase className="w-5 h-5 text-primary" />
            <span>{job.category}</span>
          </div>
          <div className="flex items-center gap-3 text-white/80">
            <Calendar className="w-5 h-5 text-primary" />
            <span>Posted {format(new Date(job.createdAt || new Date()), 'MMM d, yyyy')}</span>
          </div>
        </div>

        <div className="prose prose-invert max-w-none mb-8">
          <h3 className="text-white font-bold text-lg mb-4">Description</h3>
          <p className="text-white/80 whitespace-pre-wrap leading-relaxed">{job.description}</p>
        </div>

        {job.requirements && (
          <div className="prose prose-invert max-w-none mb-8">
            <h3 className="text-white font-bold text-lg mb-4">Requirements</h3>
            <p className="text-white/80 whitespace-pre-wrap leading-relaxed">{job.requirements}</p>
          </div>
        )}

        {/* Job Seeker Actions */}
        {user?.role === "seeker" && job.status === "open" && (
          <>
            <Button 
              onClick={() => setApplicationOpen(true)}
              className="w-full md:w-auto glass-button text-lg px-8 py-6"
              data-testid="button-apply-now"
            >
              Apply Now
            </Button>
            <JobApplicationForm
              job={job}
              open={applicationOpen}
              onOpenChange={setApplicationOpen}
              onSubmit={handleApply}
              isPending={createApplication.isPending}
            />
          </>
        )}

        {/* Assigned Seeker - Submit Work */}
        {isAssignedSeeker && job.status === "assigned" && (
          <div className="bg-teal-500/10 border border-teal-500/20 rounded-lg p-6">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="w-6 h-6 text-teal-400" />
              <h3 className="text-lg font-bold text-white">You're Assigned to This Job</h3>
            </div>
            <p className="text-white/70 mb-4">Complete the work and submit when ready for review.</p>
            <Button
              onClick={() => submitWorkMutation.mutate()}
              disabled={submitWorkMutation.isPending}
              className="glass-button"
              data-testid="button-submit-work"
            >
              {submitWorkMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Submit Work for Review
                </>
              )}
            </Button>
          </div>
        )}

        {/* Seeker - Waiting for review */}
        {isAssignedSeeker && job.status === "submitted" && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <Clock className="w-6 h-6 text-amber-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Work Submitted</h3>
                <p className="text-white/70">Waiting for employer review...</p>
              </div>
            </div>
          </div>
        )}

        {/* Seeker - Work approved, awaiting payment */}
        {isAssignedSeeker && job.status === "approved" && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-6 h-6 text-green-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Work Approved!</h3>
                <p className="text-white/70">Payment is being processed...</p>
              </div>
            </div>
          </div>
        )}

        {/* Seeker - Job completed and paid */}
        {isAssignedSeeker && (job.status === "completed" || job.status === "paid") && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-6">
            <div className="flex items-center gap-3">
              <CreditCard className="w-6 h-6 text-green-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Payment Received!</h3>
                <p className="text-white/70">KES {(job.paidAmount ? job.paidAmount / 100 : job.budget / 100).toLocaleString()} has been credited to your wallet.</p>
              </div>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Employer Applications Section */}
      {isEmployer && job.status === "open" && applications && applications.length > 0 && (
        <GlassCard className="p-6">
          <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <User className="w-5 h-5" />
            Applications ({applications.length})
          </h3>
          <div className="space-y-4">
            {applications.map((app: any) => (
              <div key={app.id} className="bg-white/5 rounded-lg p-4 border border-white/10">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex-1">
                    <h4 className="font-semibold text-white">{app.seeker?.fullName || 'Applicant'}</h4>
                    <p className="text-white/60 text-sm mt-1 line-clamp-2">{app.coverLetter}</p>
                    {app.experience && (
                      <p className="text-white/50 text-xs mt-1">Experience: {app.experience}</p>
                    )}
                    {app.skills && (
                      <p className="text-white/50 text-xs">Skills: {app.skills}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => assignJobMutation.mutate(app.id)}
                      disabled={assignJobMutation.isPending}
                      className="glass-button"
                      data-testid={`button-assign-${app.id}`}
                    >
                      {assignJobMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        "Assign Job"
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* Employer - Review submitted work */}
      {isEmployer && job.status === "submitted" && (
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-6 h-6 text-amber-400" />
            <h3 className="text-xl font-bold text-white">Work Submitted - Review Required</h3>
          </div>
          <p className="text-white/70 mb-6">The assigned worker has submitted their work. Please review and approve or request revisions.</p>
          <div className="flex gap-3">
            <Button
              onClick={() => reviewWorkMutation.mutate({ approved: true })}
              disabled={reviewWorkMutation.isPending}
              className="glass-button"
              data-testid="button-approve-work"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Approve Work
            </Button>
            <Button
              variant="outline"
              onClick={() => reviewWorkMutation.mutate({ approved: false, feedback: "Please revise and resubmit." })}
              disabled={reviewWorkMutation.isPending}
              className="border-white/20 hover:bg-white/5"
              data-testid="button-request-revision"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Request Revision
            </Button>
          </div>
        </GlassCard>
      )}

      {/* Employer - Process Payment */}
      {isEmployer && job.status === "approved" && !job.isPaid && (
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <CreditCard className="w-6 h-6 text-green-400" />
            <h3 className="text-xl font-bold text-white">Work Approved - Process Payment</h3>
          </div>
          <p className="text-white/70 mb-4">The work has been approved. Send payment to complete this job.</p>
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-white/70">Payment Amount</span>
              <span className="text-2xl font-bold text-green-400 font-mono">KES {(job.budget / 100).toLocaleString()}</span>
            </div>
          </div>
          <Button
            onClick={() => setPaymentDialogOpen(true)}
            className="w-full glass-button text-lg py-6"
            data-testid="button-process-payment"
          >
            <CreditCard className="w-5 h-5 mr-2" />
            Process Payment
          </Button>

          <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
            <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-white/10 text-white">
              <DialogHeader>
                <DialogTitle>Confirm Payment</DialogTitle>
                <DialogDescription className="text-white/60">
                  You are about to send KES {(job.budget / 100).toLocaleString()} to the job seeker.
                </DialogDescription>
              </DialogHeader>
              <div className="py-4">
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
                  <p className="text-white/80 text-sm">
                    This amount will be deducted from your wallet and credited to the worker's wallet immediately.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPaymentDialogOpen(false)} className="border-white/20">
                  Cancel
                </Button>
                <Button
                  onClick={() => paymentMutation.mutate()}
                  disabled={paymentMutation.isPending}
                  className="glass-button"
                  data-testid="button-confirm-payment"
                >
                  {paymentMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    "Confirm Payment"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </GlassCard>
      )}

      {/* Job Completed Status */}
      {(job.status === "completed" || job.status === "paid") && isEmployer && (
        <GlassCard className="p-6">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-green-400" />
            <div>
              <h3 className="text-lg font-bold text-white">Job Completed</h3>
              <p className="text-white/70">Payment of KES {(job.paidAmount ? job.paidAmount / 100 : job.budget / 100).toLocaleString()} has been sent.</p>
            </div>
          </div>
        </GlassCard>
      )}
      </div>
    </>
  );
}
