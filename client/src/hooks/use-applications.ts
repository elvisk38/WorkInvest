import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type UpdateApplicationStatusRequest } from "@shared/routes";
import type { ApplicationFormData } from "@/components/JobApplicationForm";

export function useApplicationsByJob(jobId: number) {
  return useQuery({
    queryKey: [api.applications.listByJob.path, jobId],
    queryFn: async () => {
      const url = buildUrl(api.applications.listByJob.path, { id: jobId });
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return api.applications.listByJob.responses[200].parse(await res.json());
    },
    enabled: !!jobId,
  });
}

export function useMyApplications() {
  return useQuery({
    queryKey: [api.applications.myApplications.path],
    queryFn: async () => {
      const res = await fetch(api.applications.myApplications.path);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
  });
}

export function useCreateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: ApplicationFormData) => {
      const res = await fetch(api.applications.create.path, {
        method: api.applications.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to submit application");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.applications.myApplications.path] });
    },
  });
}

export function useUpdateApplicationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number } & UpdateApplicationStatusRequest) => {
      const url = buildUrl(api.applications.updateStatus.path, { id });
      const res = await fetch(url, {
        method: api.applications.updateStatus.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update application status");
      return api.applications.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      // Invalidate queries that list applications
      queryClient.invalidateQueries({ queryKey: [api.applications.listByJob.path] });
    },
  });
}
