import { useParams, useLocation } from "wouter";
import { useJob } from "@/hooks/use-jobs";
import { useAuth } from "@/hooks/use-auth";
import { useCreateApplication } from "@/hooks/use-applications";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Loader2, ArrowLeft, MapPin, DollarSign, Calendar } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";

export default function JobDetailsPage() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const jobId = Number(id);
  const { user } = useAuth();
  const { data: job, isLoading } = useJob(jobId);
  const createApplication = useCreateApplication();
  const [coverLetter, setCoverLetter] = useState("");
  const [applicationOpen, setApplicationOpen] = useState(false);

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

  const handleApply = async () => {
    try {
      await createApplication.mutateAsync({
        jobId,
        coverLetter,
      });
      setApplicationOpen(false);
      // Ideally show success toast
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Button 
        variant="ghost" 
        className="text-white/60 hover:text-white pl-0" 
        onClick={() => setLocation("/jobs")}
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Jobs
      </Button>

      <GlassCard className="p-8">
        <div className="flex flex-col md:flex-row justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-display font-bold text-white">{job.title}</h1>
              <StatusBadge status={job.status as any} />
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
            <DollarSign className="w-5 h-5 text-primary" />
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

        {user?.role === "seeker" && job.status === "open" && (
          <Dialog open={applicationOpen} onOpenChange={setApplicationOpen}>
            <DialogTrigger asChild>
              <Button className="w-full md:w-auto glass-button text-lg px-8 py-6">
                Apply Now
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-white/10 text-white sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Apply for {job.title}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/80">Cover Letter</label>
                  <Textarea 
                    placeholder="Why are you a good fit for this role?"
                    className="glass-input min-h-[150px]"
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                  />
                </div>
                <Button 
                  onClick={handleApply} 
                  disabled={createApplication.isPending || !coverLetter}
                  className="w-full glass-button mt-4"
                >
                  {createApplication.isPending ? "Submitting..." : "Submit Application"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </GlassCard>
    </div>
  );
}
