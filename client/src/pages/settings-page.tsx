import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { User, Bell, Shield, Phone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(true);

  const handleSave = () => {
    toast({
      title: "Settings Saved",
      description: "Your preferences have been updated successfully.",
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Settings</h1>
        <p className="text-white/60">Manage your account preferences</p>
      </div>

      <div className="grid gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
              <User className="w-5 h-5 text-purple-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Profile Information</h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-white/70">Full Name</Label>
              <Input className="glass-input" defaultValue={user?.fullName} data-testid="input-settings-name" />
            </div>
            <div className="space-y-2">
              <Label className="text-white/70">Username</Label>
              <Input className="glass-input" defaultValue={user?.username} disabled />
            </div>
            <div className="space-y-2">
              <Label className="text-white/70">Email</Label>
              <Input className="glass-input" defaultValue={user?.email || ""} type="email" data-testid="input-settings-email" />
            </div>
            <div className="space-y-2">
              <Label className="text-white/70">MPesa Number</Label>
              <Input className="glass-input" defaultValue={user?.mpesaNumber || ""} data-testid="input-settings-mpesa" />
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-teal-500/20 flex items-center justify-center">
              <Bell className="w-5 h-5 text-teal-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Notification Preferences</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
              <div>
                <p className="text-white font-medium">Email Notifications</p>
                <p className="text-white/50 text-sm">Receive updates about your applications via email</p>
              </div>
              <Switch checked={emailNotifications} onCheckedChange={setEmailNotifications} />
            </div>
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
              <div>
                <p className="text-white font-medium">SMS Notifications</p>
                <p className="text-white/50 text-sm">Get instant alerts on your phone</p>
              </div>
              <Switch checked={smsNotifications} onCheckedChange={setSmsNotifications} />
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Security</h2>
          </div>

          <div className="space-y-4">
            <Button variant="outline" className="bg-transparent border-white/20 text-white hover:bg-white/5">
              Change Password
            </Button>
          </div>
        </GlassCard>

        <div className="flex justify-end">
          <Button className="glass-button px-8" onClick={handleSave} data-testid="button-save-settings">
            Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}
