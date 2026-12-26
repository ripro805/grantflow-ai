import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import {
  FileSearch,
  FileText,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  Gauge,
  Plus,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Badge, Button, Card, EmptyState, LoadingSpinner, PageHeader } from "@/components/ui/Primitives";

export const DashboardPage: React.FC = () => {
  const { activeOrg, loadDemoIntoAccount } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", activeOrg?.organization_id],
    queryFn: async () => (await api.get("/dashboard/")).data,
    enabled: !!activeOrg,
  });

  if (!activeOrg) {
    return (
      <EmptyState
        title="No Organization Selected"
        description="Create an organization or load the demonstration workspace to get started."
        action={<Button onClick={() => navigate("/onboarding")}>Set Up Organization</Button>}
      />
    );
  }

  if (isLoading) return <LoadingSpinner label="Loading workspace analytics..." />;
  if (error || !data) {
    return <Card className="p-6 text-sm text-red-500">Failed to load dashboard data.</Card>;
  }

  const m = data.metrics;
  const hasAnyData = m.total_rfps > 0 || m.total_documents > 0;

  const complianceChartData = [
    { name: "Verified", value: data.compliance_summary.Verified || 0, color: "#10b981" },
    { name: "Partial", value: data.compliance_summary["Partially Verified"] || 0, color: "#3b82f6" },
    { name: "Review", value: data.compliance_summary["Needs Review"] || 0, color: "#f59e0b" },
    { name: "Missing", value: data.compliance_summary.Missing || 0, color: "#ef4444" },
  ];

  const kpis = [
    { label: "RFPs Analyzed", value: m.total_rfps_analyzed, sub: `${m.total_rfps} total`, icon: FileSearch },
    { label: "Active Proposals", value: m.active_proposals, sub: `${m.completed_proposals} ready`, icon: FileText },
    { label: "Verified Requirements", value: m.verified_requirements, sub: `${m.pending_requirements} pending`, icon: ShieldCheck },
    { label: "Missing Evidence", value: m.missing_evidence_count, sub: "Action required", icon: AlertTriangle },
    { label: "Upcoming Deadlines", value: m.upcoming_deadlines_count, sub: "Tracked milestones", icon: CalendarClock },
    { label: "Avg Readiness Score", value: `${m.average_readiness_score}%`, sub: "Deterministic rubric", icon: Gauge },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Dashboard"
        subtitle={`Real-time overview for ${data.organization_name}`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/app/documents")}>
              <Plus className="h-4 w-4" />
              Upload Document
            </Button>
            <Button onClick={() => navigate("/app/rfps")}>
              <FileSearch className="h-4 w-4" />
              Open RFP Workspace
            </Button>
          </>
        }
      />

      {!hasAnyData ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="Your organization workspace is ready"
          description="Upload an RFP document and your company capability documents to begin automated analysis, or load the sample demonstration workspace."
          action={
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => navigate("/app/documents")}>Upload First Document</Button>
              <Button variant="outline" onClick={() => loadDemoIntoAccount()}>
                Load Demo Workspace
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <Card key={k.label} className="p-4">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-medium">{k.label}</span>
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <p className="mt-2 text-2xl font-bold">{k.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{k.sub}</p>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-sm font-semibold">Compliance Status Breakdown</h2>
              <p className="mb-4 text-xs text-muted-foreground">Distribution of extracted RFP requirements by verification status</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={complianceChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {complianceChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Priority Tasks</h2>
                <Button variant="ghost" size="sm" onClick={() => navigate("/app/tasks")}>
                  View All
                </Button>
              </div>
              {data.priority_tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No pending tasks.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.priority_tasks.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                      <div className="min-w-0 pr-3">
                        <p className="truncate text-sm font-medium">{t.title}</p>
                        <p className="text-xs text-muted-foreground">{t.status}</p>
                      </div>
                      <Badge variant={t.priority === "High" ? "danger" : "default"}>{t.priority}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Upcoming Deadlines</h2>
                <Button variant="ghost" size="sm" onClick={() => navigate("/app/deadlines")}>
                  Calendar
                </Button>
              </div>
              {data.upcoming_deadlines.length === 0 ? (
                <p className="text-sm text-muted-foreground">No upcoming deadlines recorded.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.upcoming_deadlines.map((d: any) => (
                    <div key={d.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                      <div>
                        <p className="text-sm font-medium">{d.title}</p>
                        <p className="text-xs text-muted-foreground">{d.category}</p>
                      </div>
                      <span className="text-xs font-medium text-primary">
                        {new Date(d.due_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 text-sm font-semibold">Recent Activity</h2>
              {data.recent_activities.length === 0 ? (
                <p className="text-sm text-muted-foreground">No recent activity.</p>
              ) : (
                <div className="space-y-3">
                  {data.recent_activities.map((a: any) => (
                    <div key={a.id} className="border-l-2 border-primary/50 pl-3 text-xs">
                      <p className="font-medium text-foreground">{a.summary}</p>
                      <p className="text-muted-foreground">
                        {a.actor_name} • {new Date(a.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
