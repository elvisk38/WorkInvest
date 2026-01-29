import { useState } from "react";
import { useJobs } from "@/hooks/use-jobs";
import { GlassCard } from "@/components/GlassCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { SEO } from "@/components/SEO";
import { Loader2, Search, Filter, Briefcase } from "lucide-react";
import { Link } from "wouter";

export default function JobsPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  
  const { data: jobs, isLoading } = useJobs({ search, category });

  return (
    <>
      <SEO 
        title="Browse Jobs in Kenya | WorkInvest Careers Portal"
        description="Explore the latest job opportunities across Nairobi, Mombasa, Kisumu and all of Kenya. Data entry, content writing, field work and more. Apply today on WorkInvest."
        keywords="jobs Kenya, Nairobi jobs, Mombasa jobs, Kisumu jobs, data entry, content writing, field work, career opportunities"
        url="/jobs"
      />
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Available Jobs</h1>
            <p className="text-white/60">Find your next digital opportunity</p>
          </div>
        </div>

      {/* Filters */}
      <GlassCard className="p-4 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <Input 
            placeholder="Search job titles..." 
            className="pl-10 glass-input" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full md:w-48">
          <select 
            className="w-full h-10 rounded-md border border-white/10 bg-black/20 text-white px-3 focus:outline-none focus:border-primary/50"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            <option value="digital">Digital</option>
            <option value="data_entry">Data Entry</option>
            <option value="content">Content Writing</option>
            <option value="field_work">Field Work</option>
          </select>
        </div>
      </GlassCard>

      {/* Job List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full flex justify-center py-20">
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
          </div>
        ) : jobs?.length === 0 ? (
          <div className="col-span-full text-center py-20 text-white/50">
            <Briefcase className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>No jobs found matching your criteria</p>
          </div>
        ) : (
          jobs?.map((job) => (
            <Link key={job.id} href={`/jobs/${job.id}`}>
              <GlassCard variant="interactive" className="h-full flex flex-col group">
                <div className="flex justify-between items-start mb-4">
                  <div className="bg-white/10 p-2 rounded-lg">
                    <Briefcase className="w-6 h-6 text-teal-400" />
                  </div>
                  <StatusBadge status={job.status as any} />
                </div>
                
                <h3 className="text-xl font-bold text-white mb-2 group-hover:text-primary transition-colors">
                  {job.title}
                </h3>
                <p className="text-white/60 text-sm line-clamp-2 mb-6 flex-1">
                  {job.description}
                </p>
                
                <div className="flex items-center justify-between border-t border-white/10 pt-4 mt-auto">
                  <span className="text-xs text-white/40 uppercase tracking-wider">{job.category}</span>
                  <span className="font-mono text-teal-400 font-bold">
                    KES {(job.budget / 100).toLocaleString()}
                  </span>
                </div>
              </GlassCard>
            </Link>
          ))
        )}
      </div>
      </div>
    </>
  );
}
