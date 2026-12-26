import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui/Primitives";

export const SettingsPage: React.FC = () => {
  const { user, refreshMe } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [jobTitle, setJobTitle] = useState(user?.job_title || "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const { data: health } = useQuery({
    queryKey: ["health"],
    queryFn: async () => (await api.get("/health/")).data,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch("/auth/me/", { full_name: fullName, job_title: jobTitle });
      await refreshMe();
      setMsg("Profile updated.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Manage your user profile, appearance, and AI engine status." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold">User Profile</h2>
          {msg && <div className="mb-3 rounded bg-emerald-500/10 p-2 text-xs text-emerald-500">{msg}</div>}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input disabled value={user?.email || ""} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name</label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Job Title</label>
              <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            </div>
            <Button type="submit" loading={saving}>Save Changes</Button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-2 text-base font-semibold">Appearance</h2>
            <p className="mb-4 text-xs text-muted-foreground">Switch between Dark and Light enterprise themes.</p>
            <Button variant="outline" onClick={toggleTheme}>
              Current Theme: {theme.toUpperCase()} (Click to Toggle)
            </Button>
          </Card>

          <Card className="p-6">
            <h2 className="mb-2 text-base font-semibold">AI Engine Status</h2>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Configured Provider</span>
                <Badge variant="info">{health?.ai_provider || "gemini"}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Gemini API Key</span>
                <Badge variant={health?.gemini_configured ? "success" : "warning"}>
                  {health?.gemini_configured ? "Connected" : "Demo Mode Active"}
                </Badge>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
