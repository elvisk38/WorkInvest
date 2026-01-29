import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertJobSchema } from "@shared/schema";
import { useCreateJob } from "@/hooks/use-jobs";
import { useLocation } from "wouter";
import { z } from "zod";
import { GlassCard } from "@/components/GlassCard";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

// Extend schema to handle budget as normal number input, then convert to cents
const formSchema = insertJobSchema.extend({
  budget: z.coerce.number().min(1, "Budget is required"),
  jobType: z.enum(["casual", "professional", "contract"]).default("casual"),
});

export default function PostJobPage() {
  const [, setLocation] = useLocation();
  const createJob = useCreateJob();
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "digital",
      jobType: "casual",
      location: "Remote",
      budget: 0,
    },
  });

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    try {
      // Convert budget to cents
      await createJob.mutateAsync({
        ...data,
        budget: Math.round(data.budget * 100),
      });
      setLocation("/dashboard");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-white">Post a New Job</h1>
        <p className="text-white/60">Create a job listing to find the best talent</p>
      </div>

      <GlassCard className="p-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white">Job Title</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Senior React Developer" className="glass-input" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white">Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="glass-input" data-testid="select-category">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-gray-900 border-white/10 text-white">
                        <SelectItem value="digital">Digital Tasks</SelectItem>
                        <SelectItem value="data_entry">Data Entry</SelectItem>
                        <SelectItem value="field_work">Field Work</SelectItem>
                        <SelectItem value="content">Content Creation</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="jobType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white">Job Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="glass-input" data-testid="select-job-type">
                          <SelectValue placeholder="Select job type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-gray-900 border-white/10 text-white">
                        <SelectItem value="casual">Casual (CV Optional)</SelectItem>
                        <SelectItem value="professional">Professional (CV Required)</SelectItem>
                        <SelectItem value="contract">Contract (CV Required)</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-white/40 mt-1">
                      {field.value === 'casual' ? 'Applicants won\'t need a CV' : 'Applicants must provide a CV'}
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="budget"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white">Budget (KES)</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} className="glass-input" placeholder="5000" data-testid="input-budget" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white">Location</FormLabel>
                  <FormControl>
                    <Input {...field} className="glass-input" placeholder="Remote or City" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-white">Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      {...field} 
                      className="glass-input min-h-[150px]" 
                      placeholder="Detailed description of the task..."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-4 flex justify-end gap-4">
              <Button type="button" variant="ghost" onClick={() => setLocation("/dashboard")} className="text-white/60 hover:text-white">
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="glass-button px-8" 
                disabled={createJob.isPending}
              >
                {createJob.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Post Job"}
              </Button>
            </div>
          </form>
        </Form>
      </GlassCard>
    </div>
  );
}
