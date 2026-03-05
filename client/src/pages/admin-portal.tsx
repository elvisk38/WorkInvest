import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Loader2,
  Settings,
  Key,
  Eye,
  EyeOff,
  CheckCircle,
  XCircle,
  Save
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

interface PaystackSettings {
  secretKey: string;
  publicKey: string;
  secretKeySet: boolean;
  publicKeySet: boolean;
  source: string;
}

export default function AdminPortal() {
  const { toast } = useToast();
  const [newSecretKey, setNewSecretKey] = useState("");
  const [newPublicKey, setNewPublicKey] = useState("");
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [showPublicKey, setShowPublicKey] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
  });

  const { data: users, isLoading: usersLoading } = useQuery<UserType[]>({
    queryKey: ["/api/admin/users"],
  });

  const { data: jobs, isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/admin/jobs"],
  });

  const { data: paystackSettings, isLoading: paystackLoading } = useQuery<PaystackSettings>({
    queryKey: ["/api/admin/settings/paystack"],
  });

  const updatePaystackMutation = useMutation({
    mutationFn: async (data: { secretKey?: string; publicKey?: string }) => {
      await apiRequest("PUT", "/api/admin/settings/paystack", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/settings/paystack"] });
      setNewSecretKey("");
      setNewPublicKey("");
      toast({ title: "Paystack API keys updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update API keys", variant: "destructive" });
    },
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
          <TabsTrigger value="settings" className="data-[state=active]:bg-primary" data-testid="tab-admin-settings">
            <Settings className="w-4 h-4 mr-1" />
            Settings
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

        <TabsContent value="settings" className="mt-6">
          <div className="space-y-6">
            <GlassCard className="overflow-hidden">
              <div className="p-4 border-b border-white/10 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <Key className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white" data-testid="text-paystack-settings-title">Paystack API Keys</h3>
                  <p className="text-white/50 text-sm">Manage your Paystack payment gateway credentials</p>
                </div>
              </div>

              {paystackLoading ? (
                <div className="p-8 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                </div>
              ) : (
                <div className="p-6 space-y-6">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
                    <div className="text-sm text-white/60">
                      Key Source: <span className="text-white font-medium capitalize">{paystackSettings?.source === 'database' ? 'Admin Portal (Database)' : paystackSettings?.source === 'environment' ? 'Environment Variables' : 'Not Configured'}</span>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      {paystackSettings?.secretKeySet ? (
                        <Badge className="bg-green-500/20 text-green-400 border-green-500/30" data-testid="badge-secret-key-status">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Secret Key Set
                        </Badge>
                      ) : (
                        <Badge className="bg-red-500/20 text-red-400 border-red-500/30" data-testid="badge-secret-key-status">
                          <XCircle className="w-3 h-3 mr-1" />
                          Secret Key Missing
                        </Badge>
                      )}
                      {paystackSettings?.publicKeySet ? (
                        <Badge className="bg-green-500/20 text-green-400 border-green-500/30" data-testid="badge-public-key-status">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Public Key Set
                        </Badge>
                      ) : (
                        <Badge className="bg-red-500/20 text-red-400 border-red-500/30" data-testid="badge-public-key-status">
                          <XCircle className="w-3 h-3 mr-1" />
                          Public Key Missing
                        </Badge>
                      )}
                    </div>
                  </div>

                  {paystackSettings?.secretKeySet && (
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40 mb-1">Current Secret Key (masked)</p>
                      <code className="text-sm text-white/70 font-mono" data-testid="text-current-secret-key">{paystackSettings.secretKey}</code>
                    </div>
                  )}
                  {paystackSettings?.publicKeySet && (
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40 mb-1">Current Public Key (masked)</p>
                      <code className="text-sm text-white/70 font-mono" data-testid="text-current-public-key">{paystackSettings.publicKey}</code>
                    </div>
                  )}

                  <div className="border-t border-white/10 pt-6">
                    <h4 className="text-white font-medium mb-4">Update API Keys</h4>
                    <p className="text-white/50 text-sm mb-4">
                      Enter new keys below. Leave a field empty to keep the current key unchanged. Keys set here override environment variables.
                    </p>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="paystack-secret-key" className="text-white/70">Secret Key</Label>
                        <div className="relative">
                          <Input
                            id="paystack-secret-key"
                            type={showSecretKey ? "text" : "password"}
                            value={newSecretKey}
                            onChange={(e) => setNewSecretKey(e.target.value)}
                            placeholder="sk_live_xxxxxxxxxxxxxxxx"
                            className="bg-white/5 border-white/10 text-white pr-10"
                            data-testid="input-paystack-secret-key"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecretKey(!showSecretKey)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70"
                            data-testid="button-toggle-secret-key"
                          >
                            {showSecretKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="paystack-public-key" className="text-white/70">Public Key</Label>
                        <div className="relative">
                          <Input
                            id="paystack-public-key"
                            type={showPublicKey ? "text" : "password"}
                            value={newPublicKey}
                            onChange={(e) => setNewPublicKey(e.target.value)}
                            placeholder="pk_live_xxxxxxxxxxxxxxxx"
                            className="bg-white/5 border-white/10 text-white pr-10"
                            data-testid="input-paystack-public-key"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPublicKey(!showPublicKey)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70"
                            data-testid="button-toggle-public-key"
                          >
                            {showPublicKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <Button
                        onClick={() => {
                          const updates: { secretKey?: string; publicKey?: string } = {};
                          if (newSecretKey.trim()) updates.secretKey = newSecretKey.trim();
                          if (newPublicKey.trim()) updates.publicKey = newPublicKey.trim();
                          if (!updates.secretKey && !updates.publicKey) {
                            toast({ title: "Please enter at least one key to update", variant: "destructive" });
                            return;
                          }
                          updatePaystackMutation.mutate(updates);
                        }}
                        disabled={updatePaystackMutation.isPending || (!newSecretKey.trim() && !newPublicKey.trim())}
                        className="w-full bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700"
                        data-testid="button-save-paystack-keys"
                      >
                        {updatePaystackMutation.isPending ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4 mr-2" />
                        )}
                        Save API Keys
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </GlassCard>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
