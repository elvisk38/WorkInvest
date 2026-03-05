import { useQuery, useMutation } from "@tanstack/react-query";
import { GlassCard } from "@/components/GlassCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Loader2, FileText, Briefcase, Clock, CheckCircle, Wallet, AlertCircle, ArrowRight, CreditCard } from "lucide-react";
import { Link } from "wouter";
import { api, buildUrl } from "@shared/routes";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useState, useCallback } from "react";

declare global {
  interface Window {
    PaystackPop: {
      setup: (config: {
        key: string;
        email: string;
        amount: number;
        ref: string;
        currency?: string;
        metadata?: Record<string, any>;
        onClose: () => void;
        callback: (response: { reference: string; status: string }) => void;
      }) => { openIframe: () => void };
    };
  }
}

function loadPaystackScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.PaystackPop) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Paystack"));
    document.head.appendChild(script);
  });
}

const ALLOCATION_FEE = 100; // KES 100

export default function MyApplicationsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [payingAppId, setPayingAppId] = useState<number | null>(null);
  
  const { data: applications, isLoading } = useQuery({
    queryKey: [api.applications.myApplications.path],
    queryFn: async () => {
      const res = await fetch(api.applications.myApplications.path);
      if (!res.ok) throw new Error("Failed to fetch applications");
      return res.json();
    },
  });

  const payAllocationFeeMutation = useMutation({
    mutationFn: async (applicationId: number) => {
      const res = await apiRequest("POST", `/api/applications/${applicationId}/pay-allocation-fee`);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Allocation Fee Paid",
        description: "You can now start working on the job!",
      });
      queryClient.invalidateQueries({ queryKey: [api.applications.myApplications.path] });
    },
    onError: (error: any) => {
      toast({
        title: "Payment Failed",
        description: error.message || "Failed to pay allocation fee",
        variant: "destructive",
      });
    },
  });

  const handlePayViaPaystack = useCallback(async (applicationId: number) => {
    setPayingAppId(applicationId);
    try {
      const [initRes, keyRes] = await Promise.all([
        apiRequest("POST", `/api/applications/${applicationId}/pay-allocation-fee-paystack`).then(r => r.json()),
        fetch("/api/paystack/public-key").then(r => r.json()),
      ]);

      if (!keyRes.publicKey) {
        throw new Error("Payment system not configured");
      }

      await loadPaystackScript();

      const email = user?.email || `${user?.username}@workinvest.co.ke`;

      const handler = window.PaystackPop.setup({
        key: keyRes.publicKey,
        email,
        amount: ALLOCATION_FEE * 100,
        ref: initRes.transactionId,
        currency: "KES",
        metadata: {
          userId: user?.id,
          applicationId,
          type: "allocation_fee",
        },
        callback: (response) => {
          fetch(`/api/applications/${applicationId}/verify-allocation-fee?reference=${encodeURIComponent(response.reference)}`)
            .then(async (verifyRes) => {
              if (verifyRes.ok) {
                toast({
                  title: "Allocation Fee Paid",
                  description: "You can now start working on the job!",
                });
                queryClient.invalidateQueries({ queryKey: [api.applications.myApplications.path] });
              } else {
                const err = await verifyRes.json();
                toast({
                  title: "Verification Failed",
                  description: err.message || "Could not verify payment. Please contact support.",
                  variant: "destructive",
                });
              }
            })
            .catch(() => {
              toast({
                title: "Verification Error",
                description: "Something went wrong. Please contact support.",
                variant: "destructive",
              });
            })
            .finally(() => {
              setPayingAppId(null);
            });
        },
        onClose: () => {
          setPayingAppId(null);
        },
      });

      handler.openIframe();
    } catch (e: any) {
      setPayingAppId(null);
      toast({
        title: "Payment Failed",
        description: e.message || "Could not start payment",
        variant: "destructive",
      });
    }
  }, [user, toast]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">My Applications</h1>
        <p className="text-white/60">Track the status of your job applications</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
        </div>
      ) : !applications?.length ? (
        <GlassCard className="p-12 text-center">
          <FileText className="w-16 h-16 mx-auto mb-4 text-white/20" />
          <h3 className="text-xl font-bold text-white mb-2">No Applications Yet</h3>
          <p className="text-white/60 mb-6">Start applying to jobs to see your applications here</p>
          <Link href="/jobs">
            <button className="glass-button px-6 py-3">Browse Jobs</button>
          </Link>
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {applications.map((app: any) => {
            const isApproved = app.status === 'approved';
            const allocationPaid = app.allocationFeePaid;
            const jobAssigned = app.job?.status === 'assigned' || app.job?.status === 'submitted' || app.job?.status === 'approved' || app.job?.status === 'completed' || app.job?.status === 'paid';
            const isPayingThis = payingAppId === app.id;
            
            return (
              <GlassCard key={app.id} className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="bg-white/10 p-3 rounded-lg">
                      <Briefcase className="w-6 h-6 text-teal-400" />
                    </div>
                    <div>
                      <Link href={`/jobs/${app.jobId}`}>
                        <h3 className="font-bold text-white text-lg hover:text-teal-400 transition-colors cursor-pointer">
                          {app.job?.title || "Job"}
                        </h3>
                      </Link>
                      <p className="text-white/60 text-sm">{app.job?.location} - {app.job?.category}</p>
                      <div className="flex items-center gap-2 mt-2 text-white/40 text-xs">
                        <Clock className="w-3 h-3" />
                        <span>Applied {new Date(app.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge 
                      status={app.status === 'approved' ? 'approved' : app.status === 'rejected' ? 'rejected' : 'pending'} 
                    />
                    <p className="text-teal-400 font-mono font-bold mt-2">
                      KES {((app.job?.budget || 0) / 100).toLocaleString()}
                    </p>
                  </div>
                </div>

                {isApproved && jobAssigned && (
                  <div className="mt-6 pt-6 border-t border-white/10">
                    <h4 className="text-white font-semibold mb-4">Next Steps to Start Working</h4>
                    
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          allocationPaid ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {allocationPaid ? <CheckCircle className="w-5 h-5" /> : <span className="text-sm font-bold">1</span>}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <p className={`font-medium ${allocationPaid ? 'text-green-400' : 'text-white'}`}>
                                Pay Allocation Fee
                              </p>
                              <p className="text-white/60 text-sm">
                                {allocationPaid 
                                  ? `Paid on ${new Date(app.allocationFeePaidAt).toLocaleDateString()}`
                                  : `Pay KES ${ALLOCATION_FEE} to confirm job acceptance`
                                }
                              </p>
                            </div>
                            {!allocationPaid && (
                              <div className="flex gap-2 shrink-0">
                                <Button
                                  onClick={() => payAllocationFeeMutation.mutate(app.id)}
                                  disabled={payAllocationFeeMutation.isPending || isPayingThis}
                                  variant="outline"
                                  className="border-white/20 text-white hover:bg-white/10"
                                  data-testid={`button-pay-allocation-wallet-${app.id}`}
                                >
                                  {payAllocationFeeMutation.isPending ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                  ) : (
                                    <Wallet className="w-4 h-4 mr-2" />
                                  )}
                                  Wallet
                                </Button>
                                <Button
                                  onClick={() => handlePayViaPaystack(app.id)}
                                  disabled={payAllocationFeeMutation.isPending || isPayingThis}
                                  className="bg-teal-500 hover:bg-teal-600 text-white"
                                  data-testid={`button-pay-allocation-paystack-${app.id}`}
                                >
                                  {isPayingThis ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                  ) : (
                                    <CreditCard className="w-4 h-4 mr-2" />
                                  )}
                                  Pay via Paystack
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          allocationPaid ? 'bg-teal-500/20 text-teal-400' : 'bg-white/10 text-white/40'
                        }`}>
                          <span className="text-sm font-bold">2</span>
                        </div>
                        <div>
                          <p className={`font-medium ${allocationPaid ? 'text-white' : 'text-white/40'}`}>
                            Start Working on the Job
                          </p>
                          <p className={`text-sm ${allocationPaid ? 'text-white/60' : 'text-white/30'}`}>
                            {app.job?.jobType === 'casual' 
                              ? 'Complete the task as per the job description'
                              : 'Follow the requirements and deliver quality work'
                            }
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-white/10 text-white/40">
                          <span className="text-sm font-bold">3</span>
                        </div>
                        <div>
                          <p className="font-medium text-white/40">Submit Work for Review</p>
                          <p className="text-white/30 text-sm">
                            Once complete, submit your work and wait for employer approval
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-white/10 text-white/40">
                          <span className="text-sm font-bold">4</span>
                        </div>
                        <div>
                          <p className="font-medium text-white/40">Get Paid</p>
                          <p className="text-white/30 text-sm">
                            Receive payment to your wallet after approval (minus 10% platform fee)
                          </p>
                        </div>
                      </div>
                    </div>

                    {allocationPaid && (
                      <div className="mt-4 p-4 bg-teal-500/10 border border-teal-500/20 rounded-lg">
                        <div className="flex items-center gap-2 text-teal-400">
                          <CheckCircle className="w-5 h-5" />
                          <span className="font-medium">You're all set! Start working on the job.</span>
                        </div>
                        <Link href={`/jobs/${app.jobId}`}>
                          <span className="inline-flex items-center text-teal-400 hover:text-teal-300 mt-2 cursor-pointer text-sm font-medium">
                            View Job Details <ArrowRight className="w-4 h-4 ml-1" />
                          </span>
                        </Link>
                      </div>
                    )}

                    {!allocationPaid && (
                      <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-amber-400 font-medium">Action Required</p>
                            <p className="text-white/60 text-sm">
                              Pay the allocation fee to confirm your acceptance and start working.
                              You can pay directly via Paystack (M-Pesa, card) or from your wallet balance.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
