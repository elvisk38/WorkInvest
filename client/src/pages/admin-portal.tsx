import { useQuery, useMutation } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  Briefcase, 
  DollarSign, 
  TrendingUp,
  Trash2,
  Shield,
  User,
  Building,
  Loader2
} from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { User as UserType, Job, Transaction } from "@shared/schema";

interface AdminStats {
  totalUsers: number;
  seekers: number;
  employers: number;
  totalJobs: number;
  openJobs: number;
  completedJobs: number;
  totalTransactionVolume: number;
  recentTransactions: Transaction[];
}

export default function AdminPortal() {
  const { toast } = useToast();

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
  });

  const { data: users, isLoading: usersLoading } = useQuery<UserType[]>({
    queryKey: ["/api/admin/users"],
  });

  const { data: jobs, isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/admin/jobs"],
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      await apiRequest("DELETE", `/api/admin/users/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "User deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete user", variant: "destructive" });
    },
  });

  const deleteJobMutation = useMutation({
    mutationFn: async (jobId: number) => {
      await apiRequest("DELETE", `/api/admin/jobs/${jobId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      toast({ title: "Job deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete job", variant: "destructive" });
    },
  });

  const formatCurrency = (cents: number) => {
    return `KES ${(cents / 100).toLocaleString()}`;
  };

  if (statsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Shield className="w-8 h-8 text-primary" />
          Admin Portal
        </h1>
        <p className="text-white/60 mt-2">Manage users, jobs, and monitor platform activity</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Total Users</p>
              <p className="text-2xl font-bold text-white">{stats?.totalUsers || 0}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-4 text-sm">
            <span className="text-purple-400">{stats?.seekers || 0} Seekers</span>
            <span className="text-teal-400">{stats?.employers || 0} Employers</span>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
              <Briefcase className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Total Jobs</p>
              <p className="text-2xl font-bold text-white">{stats?.totalJobs || 0}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-4 text-sm">
            <span className="text-green-400">{stats?.openJobs || 0} Open</span>
            <span className="text-gray-400">{stats?.completedJobs || 0} Completed</span>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-yellow-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Transaction Volume</p>
              <p className="text-2xl font-bold text-white">{formatCurrency(stats?.totalTransactionVolume || 0)}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">Platform Status</p>
              <p className="text-2xl font-bold text-green-400">Active</p>
            </div>
          </div>
        </GlassCard>
      </div>

      <Tabs defaultValue="users" className="w-full">
        <TabsList className="bg-white/5 p-1">
          <TabsTrigger value="users" className="data-[state=active]:bg-primary" data-testid="tab-admin-users">
            Users
          </TabsTrigger>
          <TabsTrigger value="jobs" className="data-[state=active]:bg-primary" data-testid="tab-admin-jobs">
            Jobs
          </TabsTrigger>
          <TabsTrigger value="transactions" className="data-[state=active]:bg-primary" data-testid="tab-admin-transactions">
            Transactions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <GlassCard className="overflow-hidden">
            <div className="p-4 border-b border-white/10">
              <h3 className="text-lg font-semibold text-white">All Users</h3>
            </div>
            {usersLoading ? (
              <div className="p-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {users?.map((user) => (
                  <div key={user.id} className="p-4 flex items-center justify-between hover:bg-white/5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-500 to-teal-400 flex items-center justify-center text-white font-bold">
                        {user.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-white font-medium">{user.fullName}</p>
                        <p className="text-white/50 text-sm">@{user.username} | {user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge 
                        variant={user.role === 'admin' ? 'default' : user.role === 'employer' ? 'secondary' : 'outline'}
                        className={user.role === 'admin' ? 'bg-red-500/20 text-red-400 border-red-500/30' : ''}
                      >
                        {user.role === 'admin' && <Shield className="w-3 h-3 mr-1" />}
                        {user.role === 'employer' && <Building className="w-3 h-3 mr-1" />}
                        {user.role === 'seeker' && <User className="w-3 h-3 mr-1" />}
                        {user.role}
                      </Badge>
                      {user.role !== 'admin' && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          onClick={() => deleteUserMutation.mutate(user.id)}
                          disabled={deleteUserMutation.isPending}
                          data-testid={`button-delete-user-${user.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {users?.length === 0 && (
                  <p className="p-8 text-center text-white/50">No users found</p>
                )}
              </div>
            )}
          </GlassCard>
        </TabsContent>

        <TabsContent value="jobs" className="mt-6">
          <GlassCard className="overflow-hidden">
            <div className="p-4 border-b border-white/10">
              <h3 className="text-lg font-semibold text-white">All Jobs</h3>
            </div>
            {jobsLoading ? (
              <div className="p-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {jobs?.map((job) => (
                  <div key={job.id} className="p-4 flex items-center justify-between hover:bg-white/5">
                    <div>
                      <p className="text-white font-medium">{job.title}</p>
                      <p className="text-white/50 text-sm">{job.location} | {formatCurrency(job.budget)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={job.status === 'open' ? 'default' : 'secondary'}>
                        {job.status}
                      </Badge>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                        onClick={() => deleteJobMutation.mutate(job.id)}
                        disabled={deleteJobMutation.isPending}
                        data-testid={`button-delete-job-${job.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {jobs?.length === 0 && (
                  <p className="p-8 text-center text-white/50">No jobs found</p>
                )}
              </div>
            )}
          </GlassCard>
        </TabsContent>

        <TabsContent value="transactions" className="mt-6">
          <GlassCard className="overflow-hidden">
            <div className="p-4 border-b border-white/10">
              <h3 className="text-lg font-semibold text-white">Recent Transactions</h3>
            </div>
            <div className="divide-y divide-white/10">
              {stats?.recentTransactions?.map((tx) => (
                <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-white/5">
                  <div>
                    <p className="text-white font-medium capitalize">{tx.type.replace('_', ' ')}</p>
                    <p className="text-white/50 text-sm">{tx.description || tx.reference}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${tx.type === 'deposit' || tx.type === 'payment_in' ? 'text-green-400' : 'text-red-400'}`}>
                      {tx.type === 'deposit' || tx.type === 'payment_in' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </p>
                    <p className="text-white/50 text-xs">
                      {tx.createdAt && format(new Date(tx.createdAt), 'MMM d, yyyy')}
                    </p>
                  </div>
                </div>
              ))}
              {(!stats?.recentTransactions || stats.recentTransactions.length === 0) && (
                <p className="p-8 text-center text-white/50">No transactions yet</p>
              )}
            </div>
          </GlassCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
