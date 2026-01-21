import { cn } from "@/lib/utils";

type StatusType = "open" | "assigned" | "submitted" | "approved" | "rejected" | "completed" | "pending";

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const styles: Record<StatusType, string> = {
    open: "bg-blue-500/20 text-blue-200 border-blue-500/30",
    assigned: "bg-purple-500/20 text-purple-200 border-purple-500/30",
    submitted: "bg-yellow-500/20 text-yellow-200 border-yellow-500/30",
    approved: "bg-green-500/20 text-green-200 border-green-500/30",
    completed: "bg-teal-500/20 text-teal-200 border-teal-500/30",
    rejected: "bg-red-500/20 text-red-200 border-red-500/30",
    pending: "bg-gray-500/20 text-gray-200 border-gray-500/30",
  };

  return (
    <span className={cn(
      "px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-sm uppercase tracking-wider",
      styles[status] || styles.pending,
      className
    )}>
      {status}
    </span>
  );
}
