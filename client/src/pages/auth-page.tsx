import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2, ArrowLeft, CheckCircle, Shield, Briefcase, Users, Wallet, TrendingUp, User, Lock, Mail, Phone, Eye, EyeOff } from "lucide-react";
import { PasswordStrength } from "@/components/PasswordStrength";
import { SEO } from "@/components/SEO";
import { insertUserSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = insertUserSchema.extend({
  username: z.string().min(3, "Username must be at least 3 characters").max(30, "Username too long").regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().min(2, "Full name is required").max(100, "Name too long"),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  mpesaNumber: z.string().regex(/^(254|0)?[17]\d{8}$/, "Enter a valid Kenyan phone number").optional().or(z.literal("")),
});

const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email"),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

const features = [
  { icon: Briefcase, title: "Digital Jobs", desc: "Browse thousands of gigs across Kenya" },
  { icon: Users, title: "Trusted Network", desc: "Connect with verified employers & seekers" },
  { icon: Wallet, title: "M-Pesa Payments", desc: "Get paid instantly to your phone" },
  { icon: TrendingUp, title: "Grow Your Career", desc: "Build skills & earn on your terms" },
];

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [showResetForm, setShowResetForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const { toast } = useToast();

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { 
      username: "", 
      password: "", 
      fullName: "",
      email: "",
      role: "seeker",
      mpesaNumber: ""
    },
  });

  const forgotPasswordForm = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const resetPasswordForm = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: "", newPassword: "" },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: async (data: z.infer<typeof forgotPasswordSchema>) => {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to send reset link");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: "Password reset requested", 
        description: data.message || "Check your email for the reset link. Need help? Contact admin@workinvest.co.ke" 
      });
      setShowResetForm(true);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (data: z.infer<typeof resetPasswordSchema>) => {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to reset password");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Password Reset", description: "Your password has been reset. Please login." });
      setShowForgotPassword(false);
      setShowResetForm(false);
      setResetToken("");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const onLogin = (data: z.infer<typeof loginSchema>) => {
    loginMutation.mutate(data);
  };

  const onRegister = (data: z.infer<typeof registerSchema>) => {
    registerMutation.mutate(data);
  };

  useEffect(() => {
    if (user) {
      setLocation("/dashboard");
    }
  }, [user, setLocation]);

  if (user) {
    return null;
  }

  return (
    <>
      <SEO 
        title="WorkInvest | Find Jobs & Hire Talent in Kenya"
        description="Connect with top employers and skilled professionals across Kenya. Browse thousands of jobs or post openings today. Your career journey starts here with WorkInvest."
        keywords="jobs Kenya, hire professionals, career, employment, gig economy, M-Pesa payments, Nairobi jobs"
        url="/"
      />
      <div className="min-h-screen flex flex-col lg:flex-row">
        <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center p-12">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-secondary/20 to-accent/20" />
          <div className="absolute top-20 left-20 w-72 h-72 bg-primary/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-secondary/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "1s" }} />
          <div className="absolute top-1/2 left-1/3 w-48 h-48 bg-accent/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: "2s" }} />

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="relative z-10 max-w-lg"
          >
            <div className="flex items-center gap-3 mb-8">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
                <Briefcase className="w-7 h-7 text-white" />
              </div>
              <h1 className="text-4xl font-display font-bold text-white">WorkInvest</h1>
            </div>
            
            <h2 className="text-3xl font-display font-semibold text-white mb-4 leading-tight">
              Your Gateway to<br />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-purple-400">
                Digital Opportunities
              </span>
            </h2>
            <p className="text-white/60 text-lg mb-10 leading-relaxed">
              Join Kenya's fastest-growing gig economy platform. Find work, hire talent, and get paid securely with M-Pesa.
            </p>

            <div className="space-y-4">
              {features.map((feature, i) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 + i * 0.15 }}
                  className="flex items-center gap-4 p-4 rounded-xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/40 to-secondary/40 flex items-center justify-center flex-shrink-0">
                    <feature.icon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-white font-medium text-sm">{feature.title}</p>
                    <p className="text-white/50 text-sm">{feature.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-10 flex items-center gap-6">
              <div className="text-center">
                <p className="text-2xl font-bold text-white">5K+</p>
                <p className="text-white/50 text-xs">Active Jobs</p>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div className="text-center">
                <p className="text-2xl font-bold text-white">10K+</p>
                <p className="text-white/50 text-xs">Users</p>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div className="text-center">
                <p className="text-2xl font-bold text-white">KES 2M+</p>
                <p className="text-white/50 text-xs">Paid Out</p>
              </div>
            </div>
          </motion.div>
        </div>

        <div className="flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-12">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-full max-w-md"
          >
            <div className="lg:hidden text-center mb-8">
              <div className="flex items-center justify-center gap-3 mb-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg shadow-primary/30">
                  <Briefcase className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-3xl font-display font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-purple-500">
                  WorkInvest
                </h1>
              </div>
              <p className="text-white/50 text-sm">Your Gateway to Digital Opportunities</p>
            </div>

            <div className="rounded-2xl bg-white/[0.03] backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/20 overflow-hidden">
              <div className="flex border-b border-white/10" role="tablist" aria-label="Authentication">
                <button
                  role="tab"
                  aria-selected={activeTab === "login"}
                  aria-controls="panel-login"
                  onClick={() => setActiveTab("login")}
                  className={`flex-1 py-4 text-sm font-semibold transition-all relative ${
                    activeTab === "login"
                      ? "text-white"
                      : "text-white/40"
                  }`}
                  data-testid="tab-login"
                >
                  Sign In
                  {activeTab === "login" && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary to-secondary"
                    />
                  )}
                </button>
                <button
                  role="tab"
                  aria-selected={activeTab === "register"}
                  aria-controls="panel-register"
                  onClick={() => setActiveTab("register")}
                  className={`flex-1 py-4 text-sm font-semibold transition-all relative ${
                    activeTab === "register"
                      ? "text-white"
                      : "text-white/40"
                  }`}
                  data-testid="tab-register"
                >
                  Create Account
                  {activeTab === "register" && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-primary to-secondary"
                    />
                  )}
                </button>
              </div>

              <div className="p-6 sm:p-8">
                <AnimatePresence mode="wait">
                  {activeTab === "login" ? (
                    <motion.div
                      key="login"
                      id="panel-login"
                      role="tabpanel"
                      aria-labelledby="tab-login"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.3 }}
                    >
                      <div className="mb-6">
                        <h2 className="text-2xl font-display font-bold text-white">Welcome back</h2>
                        <p className="text-white/50 text-sm mt-1">Sign in to access your account</p>
                      </div>

                      <Form {...loginForm}>
                        <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-5">
                          <FormField
                            control={loginForm.control}
                            name="username"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-white/70 text-sm">Username</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <Input {...field} placeholder="Enter your username" className="glass-input pl-10 h-12 rounded-xl" data-testid="input-username" />
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={loginForm.control}
                            name="password"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-white/70 text-sm">Password</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <Input 
                                      type={showPassword ? "text" : "password"} 
                                      {...field} 
                                      placeholder="Enter password" 
                                      className="glass-input pl-10 pr-10 h-12 rounded-xl" 
                                      data-testid="input-password" 
                                    />
                                    <button
                                      type="button"
                                      aria-label={showPassword ? "Hide password" : "Show password"}
                                      onClick={() => setShowPassword(!showPassword)}
                                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                                      data-testid="button-toggle-password"
                                    >
                                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              className="px-0 h-auto text-sm text-teal-400 hover:text-teal-300 hover:bg-transparent"
                              onClick={() => setShowForgotPassword(true)}
                              data-testid="button-forgot-password"
                            >
                              Forgot password?
                            </Button>
                          </div>

                          <Button 
                            type="submit" 
                            className="w-full h-12 text-base font-semibold rounded-xl bg-gradient-to-r from-primary to-secondary text-white shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 border border-white/10" 
                            disabled={loginMutation.isPending}
                            data-testid="button-login"
                          >
                            {loginMutation.isPending ? (
                              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            ) : (
                              "Sign In"
                            )}
                          </Button>

                          <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                              <div className="w-full border-t border-white/10" />
                            </div>
                            <div className="relative flex justify-center">
                              <span className="bg-[hsl(222,47%,11%)] px-3 text-white/30 text-xs uppercase tracking-wider">or</span>
                            </div>
                          </div>

                          <p className="text-center text-white/40 text-sm">
                            Don't have an account?{" "}
                            <button
                              type="button"
                              onClick={() => setActiveTab("register")}
                              className="text-teal-400 hover:text-teal-300 font-medium transition-colors"
                              data-testid="link-switch-register"
                            >
                              Create one
                            </button>
                          </p>

                          <div className="pt-4 border-t border-white/5 text-center">
                            <Link href="/admin-login" className="inline-flex items-center gap-2 text-white/30 hover:text-white/50 text-xs transition-colors" data-testid="link-admin-login">
                              <Shield className="w-3 h-3" />
                              Administrator Login
                            </Link>
                          </div>
                        </form>
                      </Form>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="register"
                      id="panel-register"
                      role="tabpanel"
                      aria-labelledby="tab-register"
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.3 }}
                    >
                      <div className="mb-6">
                        <h2 className="text-2xl font-display font-bold text-white">Create account</h2>
                        <p className="text-white/50 text-sm mt-1">Join WorkInvest and start earning today</p>
                      </div>

                      <Form {...registerForm}>
                        <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                          <FormField
                            control={registerForm.control}
                            name="fullName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-white/70 text-sm">Full Name</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <Input {...field} placeholder="John Doe" className="glass-input pl-10 h-11 rounded-xl" data-testid="input-fullname" />
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="grid grid-cols-2 gap-3">
                            <FormField
                              control={registerForm.control}
                              name="username"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-white/70 text-sm">Username</FormLabel>
                                  <FormControl>
                                    <Input {...field} placeholder="johndoe" className="glass-input h-11 rounded-xl text-sm" data-testid="input-reg-username" />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={registerForm.control}
                              name="mpesaNumber"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-white/70 text-sm">M-Pesa Number</FormLabel>
                                  <FormControl>
                                    <div className="relative">
                                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                      <Input {...field} placeholder="2547..." className="glass-input pl-10 h-11 rounded-xl text-sm" value={field.value || ''} data-testid="input-mpesa" />
                                    </div>
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <FormField
                            control={registerForm.control}
                            name="email"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-white/70 text-sm">Email</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <Input {...field} type="email" placeholder="john@example.com" className="glass-input pl-10 h-11 rounded-xl" value={field.value || ''} data-testid="input-email" />
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={registerForm.control}
                            name="role"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-white/70 text-sm">I want to...</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger className="glass-input h-11 rounded-xl" data-testid="select-role">
                                      <SelectValue placeholder="Select a role" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent className="bg-gray-900 border-white/10 text-white rounded-xl">
                                    <SelectItem value="seeker" className="rounded-lg">Find Jobs (Seeker)</SelectItem>
                                    <SelectItem value="employer" className="rounded-lg">Hire Talent (Employer)</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={registerForm.control}
                            name="password"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-white/70 text-sm">Password</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <Input 
                                      type={showRegPassword ? "text" : "password"} 
                                      {...field} 
                                      placeholder="Create a strong password" 
                                      className="glass-input pl-10 pr-10 h-11 rounded-xl" 
                                      data-testid="input-reg-password" 
                                    />
                                    <button
                                      type="button"
                                      aria-label={showRegPassword ? "Hide password" : "Show password"}
                                      onClick={() => setShowRegPassword(!showRegPassword)}
                                      className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                                      data-testid="button-toggle-reg-password"
                                    >
                                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </FormControl>
                                <PasswordStrength password={field.value || ""} />
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <Button 
                            type="submit" 
                            className="w-full h-12 text-base font-semibold rounded-xl bg-gradient-to-r from-primary to-secondary text-white shadow-lg shadow-primary/25 hover:shadow-primary/40 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 border border-white/10 mt-2" 
                            disabled={registerMutation.isPending}
                            data-testid="button-register"
                          >
                            {registerMutation.isPending ? (
                              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            ) : (
                              "Create Account"
                            )}
                          </Button>

                          <p className="text-center text-white/40 text-sm pt-2">
                            Already have an account?{" "}
                            <button
                              type="button"
                              onClick={() => setActiveTab("login")}
                              className="text-teal-400 hover:text-teal-300 font-medium transition-colors"
                              data-testid="link-switch-login"
                            >
                              Sign in
                            </button>
                          </p>
                        </form>
                      </Form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="text-center mt-6 space-y-2">
              <Link href="/become-member" className="text-teal-400/70 hover:text-teal-400 text-sm transition-colors" data-testid="link-become-member">
                Why join WorkInvest?
              </Link>
              <p className="text-white/20 text-xs">
                By continuing, you agree to WorkInvest's Terms of Service
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      <Dialog open={showForgotPassword} onOpenChange={setShowForgotPassword}>
        <DialogContent className="bg-gray-900/95 backdrop-blur-xl border-white/10 text-white sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display">
              {showResetForm ? "Reset Password" : "Forgot Password"}
            </DialogTitle>
            <DialogDescription className="text-white/60">
              {showResetForm 
                ? "Enter your new password below" 
                : "Enter your email address to receive a password reset link"}
            </DialogDescription>
          </DialogHeader>

          {!showResetForm ? (
            <Form {...forgotPasswordForm}>
              <form onSubmit={forgotPasswordForm.handleSubmit((data) => forgotPasswordMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={forgotPasswordForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                          <Input {...field} type="email" placeholder="john@example.com" className="glass-input pl-10 h-12 rounded-xl" data-testid="input-forgot-email" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button 
                  type="submit" 
                  className="w-full h-12 rounded-xl bg-gradient-to-r from-primary to-secondary text-white shadow-lg"
                  disabled={forgotPasswordMutation.isPending}
                  data-testid="button-send-reset"
                >
                  {forgotPasswordMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Send Reset Link"}
                </Button>
              </form>
            </Form>
          ) : (
            <Form {...resetPasswordForm}>
              <form onSubmit={resetPasswordForm.handleSubmit((data) => resetPasswordMutation.mutate(data))} className="space-y-4">
                <div className="p-3 bg-teal-500/20 rounded-xl flex items-center gap-2 text-teal-400 text-sm">
                  <CheckCircle className="w-4 h-4" />
                  <span>Reset token received! Enter your new password.</span>
                </div>
                <FormField
                  control={resetPasswordForm.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                          <Input {...field} type="password" placeholder="Min 6 characters" className="glass-input pl-10 h-12 rounded-xl" data-testid="input-new-password" />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 h-12 rounded-xl border-white/10"
                    onClick={() => {
                      setShowResetForm(false);
                      setResetToken("");
                    }}
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                  </Button>
                  <Button 
                    type="submit" 
                    className="flex-1 h-12 rounded-xl bg-gradient-to-r from-primary to-secondary text-white shadow-lg"
                    disabled={resetPasswordMutation.isPending}
                    data-testid="button-reset-password"
                  >
                    {resetPasswordMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Reset Password"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
