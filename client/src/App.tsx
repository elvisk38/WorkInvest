

import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Navigation } from "@/components/Navigation";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { OrganizationSchema } from "@/components/SEO";
import { useAuth } from "@/hooks/use-auth";

// Pages
import AuthPage from "@/pages/auth-page";
import AdminLoginPage from "@/pages/admin-login";
import Dashboard from "@/pages/dashboard";
import JobsPage from "@/pages/jobs-page";
import JobDetailsPage from "@/pages/job-details-page";
import PostJobPage from "@/pages/post-job-page";
import WalletPage from "@/pages/wallet-page";
import MyApplicationsPage from "@/pages/my-applications-page";
import EmployerApplicationsPage from "@/pages/employer-applications-page";
import NotificationsPage from "@/pages/notifications-page";
import SettingsPage from "@/pages/settings-page";
import HelpPage from "@/pages/help-page";
import MyJobsPage from "@/pages/my-jobs-page";
import AdminPortal from "@/pages/admin-portal";
import ProfilePage from "@/pages/profile-page";
import EarningsPage from "@/pages/earnings-page";
import ResetPasswordPage from "@/pages/reset-password-page";
import BecomeMemberPage from "@/pages/become-member-page";
import NotFound from "@/pages/not-found";

function Router() {
  const { user } = useAuth();
  
  return (
    <div className="flex min-h-screen bg-[hsl(222,47%,11%)]">
      {user && <Navigation />}
      <main className={`flex-1 transition-all duration-300 ${user ? 'md:ml-64 p-6 md:p-8 pt-20 md:pt-8' : 'p-0'}`}>
        <Switch>
          <Route path="/" component={AuthPage} />
          <Route path="/auth" component={AuthPage} />
          <Route path="/admin-login" component={AdminLoginPage} />
          <Route path="/reset-password" component={ResetPasswordPage} />
          <Route path="/become-member" component={BecomeMemberPage} />
          
          <Route path="/dashboard">
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          </Route>

          <Route path="/jobs">
            <ProtectedRoute>
              <JobsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/jobs/:id">
            <ProtectedRoute>
              <JobDetailsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/post-job">
            <ProtectedRoute allowedRoles={["employer", "admin"]}>
              <PostJobPage />
            </ProtectedRoute>
          </Route>

          <Route path="/wallet">
            <ProtectedRoute>
              <WalletPage />
            </ProtectedRoute>
          </Route>

          <Route path="/my-applications">
            <ProtectedRoute allowedRoles={["seeker"]}>
              <MyApplicationsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/jobs/:id/applications">
            <ProtectedRoute allowedRoles={["employer", "admin"]}>
              <EmployerApplicationsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/my-jobs">
            <ProtectedRoute allowedRoles={["employer", "admin"]}>
              <MyJobsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/notifications">
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/settings">
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          </Route>

          <Route path="/help">
            <ProtectedRoute>
              <HelpPage />
            </ProtectedRoute>
          </Route>

          <Route path="/admin">
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminPortal />
            </ProtectedRoute>
          </Route>

          <Route path="/profile">
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          </Route>

          <Route path="/earnings">
            <ProtectedRoute allowedRoles={["seeker"]}>
              <EarningsPage />
            </ProtectedRoute>
          </Route>

          <Route component={NotFound} />
        </Switch>
      </main>
    </div>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <OrganizationSchema />
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
