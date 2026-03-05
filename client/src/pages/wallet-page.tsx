import { useWallet, useDeposit, useWithdraw } from "@/hooks/use-wallet";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SEO } from "@/components/SEO";
import { Loader2, ArrowUpRight, ArrowDownLeft, Wallet as WalletIcon, CreditCard, CheckCircle, AlertCircle } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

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

export default function WalletPage() {
  const { user } = useAuth();
  const { data: wallet, isLoading } = useWallet();
  const deposit = useDeposit();
  const withdraw = useWithdraw();
  const { toast } = useToast();

  const [amount, setAmount] = useState("");
  const [phoneNumber, setPhoneNumber] = useState(user?.mpesaNumber || "");
  const [activeAction, setActiveAction] = useState<"deposit" | "withdraw" | null>(null);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [verifyResult, setVerifyResult] = useState<"success" | "error" | null>(null);

  const isSeeker = user?.role === "seeker";
  const isEmployer = user?.role === "employer";

  const verifyPayment = useCallback(async (reference: string) => {
    setProcessingPayment(true);
    try {
      const res = await fetch(`/api/wallet/verify-deposit?reference=${encodeURIComponent(reference)}`);
      if (res.ok) {
        const data = await res.json();
        setVerifyResult("success");
        toast({
          title: "Deposit Successful",
          description: data.alreadyCredited
            ? "This deposit was already credited to your wallet."
            : `KES ${(data.amount / 100).toLocaleString()} added to your wallet.`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/wallet"] });
      } else {
        setVerifyResult("error");
        const err = await res.json();
        toast({
          title: "Deposit Verification Failed",
          description: err.message || "Could not verify payment. Please contact support.",
          variant: "destructive",
        });
      }
    } catch {
      setVerifyResult("error");
      toast({
        title: "Verification Error",
        description: "Something went wrong. Please try again or contact support.",
        variant: "destructive",
      });
    } finally {
      setProcessingPayment(false);
    }
  }, [toast]);

  const handleDeposit = async () => {
    const val = parseInt(amount);
    if (isNaN(val) || val < 10) {
      toast({ title: "Invalid amount", description: "Minimum deposit is KES 10", variant: "destructive" });
      return;
    }

    try {
      setProcessingPayment(true);

      const [depositResult, keyResult] = await Promise.all([
        deposit.mutateAsync({ amount: val }),
        fetch("/api/paystack/public-key").then(r => r.json()),
      ]);

      if (!keyResult.publicKey) {
        throw new Error("Payment system not configured");
      }

      await loadPaystackScript();

      const email = user?.email || `${user?.username}@workinvest.co.ke`;

      setActiveAction(null);
      setAmount("");

      const handler = window.PaystackPop.setup({
        key: keyResult.publicKey,
        email,
        amount: val * 100,
        ref: depositResult.transactionId,
        currency: "KES",
        metadata: {
          userId: user?.id,
          walletId: wallet?.id,
          type: "wallet_deposit",
        },
        callback: (response) => {
          verifyPayment(response.reference);
        },
        onClose: () => {
          setProcessingPayment(false);
        },
      });

      handler.openIframe();
    } catch (e: any) {
      setProcessingPayment(false);
      toast({ title: "Deposit Failed", description: e.message || "Could not start payment", variant: "destructive" });
    }
  };

  const handleWithdraw = async () => {
    const val = parseInt(amount);
    if (isNaN(val) || val <= 0) return;

    try {
      await withdraw.mutateAsync({ amount: val, phoneNumber });
      setActiveAction(null);
      setAmount("");
    } catch (e) {
      console.error(e);
    }
  };

  const isPending = deposit.isPending || withdraw.isPending || processingPayment;

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" /></div>;
  if (!wallet) return null;

  return (
    <>
      <SEO
        title="My Wallet | WorkInvest Kenya Payments"
        description="Manage your WorkInvest wallet. Deposit funds, withdraw to M-Pesa, and track your earnings securely. Fast and reliable payments in Kenya."
        keywords="wallet, M-Pesa, payments Kenya, withdraw earnings, deposit funds, WorkInvest payments"
        url="/wallet"
      />
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white" data-testid="text-wallet-title">My Wallet</h1>
          <p className="text-white/60">
            {isSeeker ? "View your earnings and withdraw funds" : "Manage your payments and deposits"}
          </p>
        </div>

        {processingPayment && (
          <GlassCard className="p-6 flex items-center gap-4 border-primary/30">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <div>
              <p className="text-white font-medium">Processing your payment...</p>
              <p className="text-white/50 text-sm">Please complete the payment in the popup window.</p>
            </div>
          </GlassCard>
        )}

        {verifyResult === "success" && (
          <GlassCard className="p-6 flex items-center gap-4 border-green-500/30 bg-green-500/5">
            <CheckCircle className="w-6 h-6 text-green-400" />
            <div>
              <p className="text-white font-medium">Deposit confirmed!</p>
              <p className="text-white/50 text-sm">Your wallet balance has been updated.</p>
            </div>
          </GlassCard>
        )}

        {verifyResult === "error" && (
          <GlassCard className="p-6 flex items-center gap-4 border-red-500/30 bg-red-500/5">
            <AlertCircle className="w-6 h-6 text-red-400" />
            <div>
              <p className="text-white font-medium">Deposit verification issue</p>
              <p className="text-white/50 text-sm">If you were charged, please contact support with your reference.</p>
            </div>
          </GlassCard>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <GlassCard className="md:col-span-2 p-8 flex flex-col justify-between bg-gradient-to-br from-primary/20 to-purple-900/40 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-32 bg-primary/20 blur-3xl rounded-full -translate-y-1/2 translate-x-1/2" />

            <div>
              <p className="text-white/60 font-medium mb-1">Available Balance</p>
              <h2 className="text-5xl font-mono font-bold text-white" data-testid="text-wallet-balance">
                KES {(wallet.balance / 100).toLocaleString()}
              </h2>
              <p className="text-white/40 text-sm mt-2">
                Frozen: KES {(wallet.frozenBalance / 100).toLocaleString()}
              </p>
            </div>

            <div className="flex gap-4 mt-8">
              {isEmployer && (
                <Dialog open={activeAction === "deposit"} onOpenChange={(open) => { setActiveAction(open ? "deposit" : null); setAmount(""); setVerifyResult(null); }}>
                  <DialogTrigger asChild>
                    <Button className="glass-button flex-1 gap-2 h-12" data-testid="button-deposit">
                      <ArrowDownLeft className="w-4 h-4" /> Deposit
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-white/10 text-white">
                    <DialogHeader>
                      <DialogTitle>Deposit to Wallet</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <p className="text-white/50 text-sm">
                        Pay securely via M-Pesa, card, or bank transfer. The payment form will open in a popup on this page.
                      </p>
                      <div className="space-y-2">
                        <label className="text-sm">Amount (KES)</label>
                        <Input
                          className="glass-input"
                          type="number"
                          min="10"
                          value={amount}
                          onChange={e => setAmount(e.target.value)}
                          placeholder="Enter amount (min KES 10)"
                          data-testid="input-deposit-amount"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {[500, 1000, 5000].map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            variant="outline"
                            className="border-white/10 text-white/70"
                            onClick={() => setAmount(String(preset))}
                            data-testid={`button-preset-${preset}`}
                          >
                            KES {preset.toLocaleString()}
                          </Button>
                        ))}
                      </div>

                      <Button
                        onClick={handleDeposit}
                        disabled={isPending || !amount || parseInt(amount) < 10}
                        className="w-full glass-button mt-4 gap-2"
                        data-testid="button-confirm-deposit"
                      >
                        {isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4" />
                            Pay KES {amount ? parseInt(amount).toLocaleString() : "0"} via Paystack
                          </>
                        )}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}

              {isSeeker && (
                <Dialog open={activeAction === "withdraw"} onOpenChange={(open) => { setActiveAction(open ? "withdraw" : null); setAmount(""); }}>
                  <DialogTrigger asChild>
                    <Button className="glass-button flex-1 gap-2 h-12" data-testid="button-withdraw">
                      <ArrowUpRight className="w-4 h-4" /> Withdraw
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-white/10 text-white">
                    <DialogHeader>
                      <DialogTitle>Withdraw to MPesa</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <label className="text-sm">Phone Number</label>
                        <Input className="glass-input" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="254..." data-testid="input-withdraw-phone" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm">Amount (KES)</label>
                        <Input className="glass-input" type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="1000" data-testid="input-withdraw-amount" />
                      </div>
                      <Button onClick={handleWithdraw} disabled={isPending} className="w-full glass-button mt-4" data-testid="button-confirm-withdraw">
                        {isPending ? "Processing..." : "Confirm Withdrawal"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </GlassCard>

          <GlassCard className="p-6 flex flex-col justify-center items-center text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <WalletIcon className="w-8 h-8 text-teal-400" />
            </div>
            <p className="text-white/60 text-sm">Total Transactions</p>
            <p className="text-3xl font-bold text-white mt-1" data-testid="text-total-transactions">{wallet.transactions?.length || 0}</p>
          </GlassCard>
        </div>

        <GlassCard className="p-6">
          <h3 className="text-xl font-bold text-white mb-6">Recent Transactions</h3>
          <div className="space-y-4">
            {wallet.transactions?.length === 0 ? (
              <p className="text-white/40 text-center py-8">No transactions yet</p>
            ) : (
              wallet.transactions?.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors" data-testid={`transaction-${tx.id}`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      ['deposit', 'payment_in'].includes(tx.type) ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}>
                      {['deposit', 'payment_in'].includes(tx.type) ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="font-medium text-white capitalize">{tx.type.replace('_', ' ')}</p>
                      <p className="text-xs text-white/40">{format(new Date(tx.createdAt || new Date()), 'MMM d, h:mm a')}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-mono font-bold ${
                      ['deposit', 'payment_in'].includes(tx.type) ? 'text-green-400' : 'text-white'
                    }`}>
                      {['deposit', 'payment_in'].includes(tx.type) ? '+' : '-'} KES {(tx.amount / 100).toLocaleString()}
                    </p>
                    <p className={`text-xs uppercase ${tx.status === 'pending' ? 'text-yellow-400' : 'text-white/30'}`}>{tx.status}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>
    </>
  );
}
