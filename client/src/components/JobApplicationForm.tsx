import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2, FileText, User, Phone, Clock, DollarSign, Briefcase, Link2, Upload, CheckCircle, AlertCircle } from "lucide-react";
import type { Job } from "@shared/schema";

interface JobApplicationFormProps {
  job: Job;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: ApplicationFormData) => Promise<void>;
  isPending: boolean;
}

export interface ApplicationFormData {
  jobId: number;
  coverLetter: string;
  phoneNumber?: string;
  experience?: string;
  skills?: string;
  availability?: string;
  expectedRate?: number;
  portfolioUrl?: string;
  cvUrl?: string;
}

const createApplicationSchema = (isCasual: boolean) => z.object({
  coverLetter: z.string().min(20, "Please write at least 20 characters explaining why you're a good fit"),
  phoneNumber: z.string().regex(/^(\+254|0)[17]\d{8}$/, "Enter a valid Kenyan phone number (e.g., 0712345678)").optional().or(z.literal("")),
  experience: z.string().optional(),
  skills: z.string().optional(),
  availability: z.string().optional(),
  expectedRate: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  portfolioUrl: z.string().url("Enter a valid URL").optional().or(z.literal("")),
  cvUrl: isCasual 
    ? z.string().optional() 
    : z.string().min(1, "CV/Resume link is required for this type of job"),
});

export function JobApplicationForm({ job, open, onOpenChange, onSubmit, isPending }: JobApplicationFormProps) {
  const isCasual = job.jobType === 'casual';
  const [cvUploaded, setCvUploaded] = useState(false);
  
  const form = useForm({
    resolver: zodResolver(createApplicationSchema(isCasual)),
    defaultValues: {
      coverLetter: "",
      phoneNumber: "",
      experience: "",
      skills: "",
      availability: "",
      expectedRate: "",
      portfolioUrl: "",
      cvUrl: "",
    },
  });

  const handleFormSubmit = async (data: any) => {
    await onSubmit({
      jobId: job.id,
      coverLetter: data.coverLetter,
      phoneNumber: data.phoneNumber || undefined,
      experience: data.experience || undefined,
      skills: data.skills || undefined,
      availability: data.availability || undefined,
      expectedRate: data.expectedRate,
      portfolioUrl: data.portfolioUrl || undefined,
      cvUrl: data.cvUrl || undefined,
    });
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-white/10 text-white sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-4 border-b border-white/10">
          <DialogTitle className="text-2xl font-display font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-purple-500">
            Apply for {job.title}
          </DialogTitle>
          <DialogDescription className="text-white/60">
            Complete your application below. Fields marked with * are required.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white/80 flex items-center gap-2">
                      <Phone className="w-4 h-4" />
                      Phone Number
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="0712345678"
                        className="glass-input"
                        data-testid="input-phone-number"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="availability"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white/80 flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Availability
                    </FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="glass-input" data-testid="select-availability">
                          <SelectValue placeholder="When can you start?" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-gray-900 border-white/10">
                        <SelectItem value="immediate">Immediately</SelectItem>
                        <SelectItem value="within_week">Within a week</SelectItem>
                        <SelectItem value="within_month">Within a month</SelectItem>
                        <SelectItem value="flexible">Flexible</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="experience"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white/80 flex items-center gap-2">
                    <Briefcase className="w-4 h-4" />
                    Relevant Experience
                  </FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="glass-input" data-testid="select-experience">
                        <SelectValue placeholder="Years of experience" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-gray-900 border-white/10">
                      <SelectItem value="none">No prior experience</SelectItem>
                      <SelectItem value="less_than_1">Less than 1 year</SelectItem>
                      <SelectItem value="1_to_3">1-3 years</SelectItem>
                      <SelectItem value="3_to_5">3-5 years</SelectItem>
                      <SelectItem value="5_plus">5+ years</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="skills"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white/80 flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Key Skills
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g., Data Entry, Excel, Communication, Time Management"
                      className="glass-input"
                      data-testid="input-skills"
                    />
                  </FormControl>
                  <p className="text-xs text-white/40">Separate skills with commas</p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="expectedRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white/80 flex items-center gap-2">
                      <DollarSign className="w-4 h-4" />
                      Expected Rate (KES)
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        placeholder="Your expected payment"
                        className="glass-input"
                        data-testid="input-expected-rate"
                      />
                    </FormControl>
                    <p className="text-xs text-white/40">Job budget: KES {(job.budget / 100).toLocaleString()}</p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="portfolioUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white/80 flex items-center gap-2">
                      <Link2 className="w-4 h-4" />
                      Portfolio/LinkedIn URL
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="https://linkedin.com/in/yourprofile"
                        className="glass-input"
                        data-testid="input-portfolio-url"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="cvUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white/80 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    CV/Resume Link
                    {!isCasual && <span className="text-red-400">*</span>}
                    {isCasual && <span className="text-white/40 text-xs">(Optional for casual jobs)</span>}
                  </FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        {...field}
                        placeholder="Link to your CV (Google Drive, Dropbox, etc.)"
                        className="glass-input pr-10"
                        data-testid="input-cv-url"
                      />
                      {field.value && (
                        <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-400" />
                      )}
                    </div>
                  </FormControl>
                  {!isCasual && (
                    <div className="flex items-center gap-2 text-amber-400/80 text-xs mt-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>CV is required for professional and contract positions</span>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="coverLetter"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white/80 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Cover Letter <span className="text-red-400">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Tell us why you're the perfect fit for this role. Include relevant experience, your approach to the work, and why you're interested in this opportunity..."
                      className="glass-input min-h-[150px] resize-none"
                      data-testid="input-cover-letter"
                    />
                  </FormControl>
                  <div className="flex justify-between text-xs text-white/40">
                    <span>{field.value.length}/20 minimum characters</span>
                    <span>{field.value.length > 20 && <CheckCircle className="w-3 h-3 text-green-400 inline" />}</span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-3 pt-4 border-t border-white/10">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="flex-1 border-white/20 hover:bg-white/5"
                disabled={isPending}
                data-testid="button-cancel-application"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 glass-button"
                disabled={isPending}
                data-testid="button-submit-application"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Application"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
