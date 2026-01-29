import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { 
  Briefcase, 
  Wallet, 
  User, 
  Home, 
  PlusCircle, 
  LogOut,
  Menu,
  X,
  Bell,
  Settings,
  HelpCircle,
  Users,
  Shield,
  TrendingUp,
  UserCircle
} from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";

export function Navigation() {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: Home },
    { href: "/jobs", label: "Browse Jobs", icon: Briefcase },
    ...(user.role === "seeker" ? [
      { href: "/my-applications", label: "My Applications", icon: User },
      { href: "/earnings", label: "My Earnings", icon: TrendingUp },
    ] : []),
    ...(user.role === "employer" ? [
      { href: "/post-job", label: "Post Job", icon: PlusCircle },
      { href: "/my-jobs", label: "My Jobs", icon: Users },
    ] : []),
    ...(user.role === "admin" ? [
      { href: "/admin", label: "Admin Portal", icon: Shield },
    ] : []),
    { href: "/wallet", label: "Wallet", icon: Wallet },
    { href: "/profile", label: "My Profile", icon: UserCircle },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/settings", label: "Settings", icon: Settings },
    { href: "/help", label: "Help & Support", icon: HelpCircle },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:flex flex-col w-64 fixed h-full bg-black/40 backdrop-blur-xl border-r border-white/10 z-50">
        <div className="p-8">
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-purple-500 font-display">
            WorkInvest
          </h1>
          <p className="text-xs text-white/50 mt-1 uppercase tracking-widest">{user.role} Portal</p>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer group",
                  isActive 
                    ? "bg-primary/20 text-white border border-primary/20 shadow-[0_0_15px_rgba(124,58,237,0.2)]" 
                    : "text-white/60 hover:text-white hover:bg-white/5"
                )}>
                  <Icon className={cn("w-5 h-5 transition-colors", isActive ? "text-primary" : "group-hover:text-white")} />
                  <span className="font-medium">{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-500 to-teal-400 flex items-center justify-center text-white font-bold text-lg">
              {user.username.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user.fullName}</p>
              <p className="text-xs text-white/50 truncate">@{user.username}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} className="text-white/40 hover:text-red-400">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 w-full z-50 bg-black/60 backdrop-blur-xl border-b border-white/10 px-4 py-3 flex justify-between items-center">
        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-purple-500 font-display">
          WorkInvest
        </span>
        <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-white">
          {mobileMenuOpen ? <X /> : <Menu />}
        </Button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/95 backdrop-blur-xl pt-20 px-6">
          <nav className="space-y-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}>
                  <div 
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-4 px-4 py-4 rounded-xl text-lg font-medium",
                      location === item.href ? "bg-primary/20 text-white border border-primary/20" : "text-white/60"
                    )}
                  >
                    <Icon className="w-6 h-6" />
                    {item.label}
                  </div>
                </Link>
              );
            })}
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-4 px-4 py-4 rounded-xl text-lg font-medium text-red-400 hover:bg-white/5"
            >
              <LogOut className="w-6 h-6" />
              Sign Out
            </button>
          </nav>
        </div>
      )}

      {/* Mobile Bottom Nav (optional, sticking with sidebar/hamburger for cleaner UI on small screens but good to have fallback) */}
    </>
  );
}
