import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, UserPlus, Bot } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

const ROLES = ["Owner", "Admin", "Proposal Manager", "Technical Lead", "Finance Officer", "Compliance Officer", "Viewer"];

export const TeamPage: React.FC = () => {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Proposal Manager");
  const [error, setError] = useState("");

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["org-members"],
    queryFn: async () => (await api.get("/organizations/members/")).data,
  });

  const { data: aiLogs = [] } = useQuery({
    queryKey: ["ai-logs"],
    queryFn: async () => (await api.get("/ai/logs/")).data.results || [],
  });

  const addMember = useMutation({
    mutationFn: async () => (await api.post("/organizations/members/", { email, role })).data,
    onSuccess: () => {
      setEmail("");
      setError("");
      qc.invalidateQueries({ queryKey: ["org-members"] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const updateRole = useMutation({
    mutationFn: async ({ id, newRole }: { id: string; newRole: string }) =>
      (await api.patch(`/organizations/members/${id}/`, { role: newRole })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org-members"] }),
  });

  if (isLoading) return <LoadingSpinner label="Loading team members..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Collaboration & AI Audit"
        subtitle="Manage role-based access control and inspect multi-agent AI execution history."
      />

      <Card className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <UserPlus className="h-4 w-4 text-primary" /> Add Organization Member
        </h2>
        {error && <div className="mb-3 rounded bg-red-500/10 p-2.5 text-xs text-red-500">{error}</div>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Registered User Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </Select>
          <Button onClick={() => email && addMember.mutate()} loading={addMember.isPending} disabled={!email}>
            Add / Update Member
          </Button>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-primary" /> Organization Members ({members.length})
          </h2>
          <div className="space-y-2.5">
            {members.map((m: any) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
                <div>
                  <p className="text-sm font-medium">{m.full_name}</p>
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                </div>
                <Select
                  className="w-44 text-xs"
                  value={m.role}
                  onChange={(e) => updateRole.mutate({ id: m.id, newRole: e.target.value })}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Bot className="h-4 w-4 text-primary" /> Multi-Agent Execution Log
          </h2>
          <div className="max-h-96 space-y-2.5 overflow-y-auto">
            {aiLogs.map((log: any) => (
              <div key={log.id} className="rounded-lg border border-border p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{log.agent_name}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="info">{log.ai_mode}</Badge>
                    <Badge variant={log.status === "Completed" ? "success" : "danger"}>{log.status}</Badge>
                  </div>
                </div>
                <p className="mt-1 text-muted-foreground">{log.output_summary}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{log.duration_ms} ms</p>
              </div>
            ))}
            {aiLogs.length === 0 && <p className="text-xs text-muted-foreground">No AI agent runs recorded yet.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
};
