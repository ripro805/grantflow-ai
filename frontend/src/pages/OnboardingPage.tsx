import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Sparkles } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button, Card, Input, Textarea } from "@/components/ui/Primitives";

export const OnboardingPage: React.FC = () => {
  const { refreshMe, loadDemoIntoAccount } = useAuth();
  const navigate = useNavigate();
  const [orgName, setOrgName] = useState("");
  const [industry, setIndustry] = useState("");
  const [country, setCountry] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/organizations/", { name: orgName });
      const newOrgId = res.data.organization_id;
      localStorage.setItem("gf_active_org_id", newOrgId);
      await api.patch("/organizations/profile/", { industry, country, description });
      await refreshMe();
      navigate("/app/dashboard");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      await loadDemoIntoAccount();
      navigate("/app/dashboard");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Set Up Your Organization</h1>
            <p className="text-xs text-muted-foreground">Create your workspace or load the sample demonstration workspace.</p>
          </div>
        </div>

        {error && <div className="mb-4 rounded-lg bg-red-500/10 p-3 text-xs text-red-500">{error}</div>}

        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Organization Name</label>
            <Input required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g., Horizon Digital Solutions" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Industry / Sector</label>
              <Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g., Civic Tech / Consulting" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Country</label>
              <Input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g., United States" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Organization Overview</label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief summary of your mission and core capabilities..." />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Create Organization & Continue
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4">
          <Button variant="outline" className="w-full" loading={demoLoading} onClick={handleDemo}>
            <Sparkles className="h-4 w-4 text-primary" />
            Or Load Sample Demo Workspace
          </Button>
        </div>
      </Card>
    </div>
  );
};
