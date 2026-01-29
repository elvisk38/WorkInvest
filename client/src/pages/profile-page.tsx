import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  UserCircle, 
  Mail, 
  Phone, 
  Shield, 
  Calendar,
  Edit,
  Save,
  X
} from "lucide-react";
import { format } from "date-fns";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function ProfilePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    fullName: user?.fullName || "",
    email: user?.email || "",
    mpesaNumber: user?.mpesaNumber || "",
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await apiRequest("PATCH", "/api/auth/profile", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({ title: "Profile updated successfully" });
      setEditing(false);
    },
    onError: () => {
      toast({ title: "Failed to update profile", variant: "destructive" });
    },
  });

  if (!user) return null;

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'employer': return 'bg-teal-500/20 text-teal-400 border-teal-500/30';
      default: return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    }
  };

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">My Profile</h1>
          <p className="text-white/60 mt-1">Manage your account information</p>
        </div>
        {!editing && (
          <Button onClick={() => setEditing(true)} data-testid="button-edit-profile">
            <Edit className="w-4 h-4 mr-2" />
            Edit Profile
          </Button>
        )}
      </div>

      <GlassCard className="p-8">
        <div className="flex items-center gap-6 mb-8">
          <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-purple-500 to-teal-400 flex items-center justify-center text-white font-bold text-4xl">
            {user.username.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">{user.fullName}</h2>
            <p className="text-white/60">@{user.username}</p>
            <Badge className={`mt-2 ${getRoleBadgeColor(user.role)}`}>
              <Shield className="w-3 h-3 mr-1" />
              {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
            </Badge>
          </div>
        </div>

        {editing ? (
          <form onSubmit={(e) => {
            e.preventDefault();
            updateProfileMutation.mutate(formData);
          }} className="space-y-6">
            <div className="space-y-2">
              <Label className="text-white">Full Name</Label>
              <Input
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="glass-input"
                data-testid="input-profile-name"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">Email</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="glass-input"
                data-testid="input-profile-email"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">M-Pesa Number</Label>
              <Input
                value={formData.mpesaNumber}
                onChange={(e) => setFormData({ ...formData, mpesaNumber: e.target.value })}
                className="glass-input"
                placeholder="254712345678"
                data-testid="input-profile-mpesa"
              />
            </div>
            <div className="flex gap-3">
              <Button type="submit" disabled={updateProfileMutation.isPending} data-testid="button-save-profile">
                <Save className="w-4 h-4 mr-2" />
                {updateProfileMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
              <Mail className="w-5 h-5 text-white/60" />
              <div>
                <p className="text-white/50 text-sm">Email Address</p>
                <p className="text-white">{user.email || "Not set"}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
              <Phone className="w-5 h-5 text-white/60" />
              <div>
                <p className="text-white/50 text-sm">M-Pesa Number</p>
                <p className="text-white">{user.mpesaNumber || "Not set"}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
              <UserCircle className="w-5 h-5 text-white/60" />
              <div>
                <p className="text-white/50 text-sm">Username</p>
                <p className="text-white">@{user.username}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
              <Calendar className="w-5 h-5 text-white/60" />
              <div>
                <p className="text-white/50 text-sm">Member Since</p>
                <p className="text-white">
                  {user.createdAt ? format(new Date(user.createdAt), 'MMMM d, yyyy') : "N/A"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
              <Shield className="w-5 h-5 text-white/60" />
              <div>
                <p className="text-white/50 text-sm">Account Status</p>
                <Badge variant={user.isVerified ? "default" : "secondary"}>
                  {user.isVerified ? "Verified" : "Pending Verification"}
                </Badge>
              </div>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
