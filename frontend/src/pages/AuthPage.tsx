import React, { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getApiErrorMessage } from "@/lib/api";
import { Button, Card, Input } from "@/components/ui/Primitives";

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<"login" | "register">(
    searchParams.get("tab") === "register" ? "register" : "login"
  );
  const { login, register, enterDemo } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [orgName, setOrgName] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (tab === "login") {
        await login(email, password);
        navigate("/app/dashboard");
      } else {
        await register({
          email,
          password,
          full_name: fullName,
          job_title: jobTitle,
          organization_name: orgName,
        });
        navigate(orgName ? "/app/dashboard" : "/onboarding");
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Authentication failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setDemoLoading(true);
    setError("");
    try {
      await enterDemo();
      navigate("/app/dashboard");
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not launch demo workspace."));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2 font-semibold text-foreground">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-xl">GrantFlow AI</span>
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to manage RFPs, compliance, and proposals.
          </p>
        </div>

        <Card className="p-6">
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setTab("login")}
              className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
                tab === "login" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("register")}
              className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
                tab === "register" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium">Full Name</label>
                  <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Alex Morgan" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Organization Name</label>
                  <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Acme Civic Tech Ltd." />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Job Title (Optional)</label>
                  <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Proposal Manager" />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@organization.org" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Password</label>
              <Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>

            <Button type="submit" className="w-full" loading={loading}>
              {tab === "login" ? "Sign In" : "Create Account"}
            </Button>
          </form>

          <div className="mt-5 border-t border-border pt-4">
            <Button variant="outline" className="w-full" loading={demoLoading} onClick={handleDemo}>
              <Sparkles className="h-4 w-4 text-primary" />
              One-Click Hackathon Demo Workspace
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
