import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CreateApplicationRequest, type UpdateApplicationStatusRequest } from "@shared/routes";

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

export function useCreateApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateApplicationRequest) => {
      const res = await fetch(api.applications.create.path, {
        method: api.applications.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to submit application");
      return api.applications.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      // Invalidate relevant queries if needed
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
