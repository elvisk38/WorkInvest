import { useQuery } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { Bell, Briefcase, CheckCircle, XCircle, Loader2 } from "lucide-react";

export default function NotificationsPage() {
  const { data: notifications, isLoading } = useQuery({
    queryKey: ["/api/notifications"],
    queryFn: async () => {
      const res = await fetch("/api/notifications");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const getIcon = (type: string) => {
    switch (type) {
      case "application_approved":
        return <CheckCircle className="w-5 h-5 text-green-400" />;
      case "application_rejected":
        return <XCircle className="w-5 h-5 text-red-400" />;
      default:
        return <Briefcase className="w-5 h-5 text-teal-400" />;
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Notifications</h1>
        <p className="text-white/60">Stay updated on your job applications and activity</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
        </div>
      ) : !notifications?.length ? (
        <GlassCard className="p-12 text-center">
          <Bell className="w-16 h-16 mx-auto mb-4 text-white/20" />
          <h3 className="text-xl font-bold text-white mb-2">No Notifications</h3>
          <p className="text-white/60">You're all caught up! New notifications will appear here.</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {notifications.map((notif: any) => (
            <GlassCard key={notif.id} className={`p-4 flex items-start gap-4 ${!notif.read ? 'border-primary/30' : ''}`}>
              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                {getIcon(notif.type)}
              </div>
              <div className="flex-1">
                <p className="text-white font-medium">{notif.title}</p>
                <p className="text-white/60 text-sm mt-1">{notif.message}</p>
                <p className="text-white/40 text-xs mt-2">
                  {new Date(notif.createdAt).toLocaleDateString()}
                </p>
              </div>
              {!notif.read && (
                <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-2" />
              )}
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
