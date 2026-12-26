import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { Gauge, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Button, Card, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

export const ReadinessPage: React.FC = () => {
  const { data: proposals = [], isLoading } = useQuery({
    queryKey: ["proposals"],
    queryFn: async () => (await api.get("/proposals/")).data.results || [],
  });

  const [selectedId, setSelectedId] = useState<string>("");
  const activeProposal = proposals.find((p: any) => p.id === selectedId) || proposals[0];

  const { data: evalData, refetch, isFetching } = useQuery({
    queryKey: ["readiness", activeProposal?.id],
    queryFn: async () => (await api.get(`/proposals/${activeProposal.id}/readiness/`)).data,
    enabled: !!activeProposal?.id,
  });

  const recalc = useMutation({
    mutationFn: async () => (await api.post(`/proposals/${activeProposal.id}/readiness/`)).data,
    onSuccess: () => refetch(),
  });

  if (isLoading) return <LoadingSpinner label="Loading readiness engine..." />;

  const chartData = evalData?.category_scores
    ? Object.entries(evalData.category_scores).map(([k, v]) => ({
        name: k.replace(/_/g, " "),
        score: v,
      }))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proposal Readiness Evaluation"
        subtitle="Transparent deterministic scoring across coverage, compliance evidence, technical depth, financials, and approvals."
        actions={
          proposals.length > 0 && (
            <div className="flex items-center gap-2">
              <Select className="w-64" value={activeProposal?.id || ""} onChange={(e) => setSelectedId(e.target.value)}>
                {proposals.map((p: any) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </Select>
              <Button loading={recalc.isPending || isFetching} onClick={() => recalc.mutate()}>
                <RefreshCw className="h-4 w-4" /> Re-evaluate
              </Button>
            </div>
          )
        }
      />

      {!activeProposal || !evalData ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Create a proposal first to evaluate submission readiness.
        </Card>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="flex flex-col items-center justify-center p-6 text-center">
              <Gauge className="h-8 w-8 text-primary" />
              <p className="mt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Overall Readiness Score</p>
              <p className="mt-1 text-5xl font-bold text-primary">{evalData.overall_score}%</p>
              <Badge variant={evalData.overall_score >= 80 ? "success" : evalData.overall_score >= 50 ? "warning" : "danger"} className="mt-3">
                {evalData.overall_score >= 80 ? "Submission Ready" : evalData.overall_score >= 50 ? "In Progress" : "Needs Attention"}
              </Badge>
              <p className="mt-4 text-[11px] text-muted-foreground">{evalData.disclaimer}</p>
            </Card>

            <Card className="p-5 lg:col-span-2">
              <h2 className="mb-3 text-sm font-semibold">Category Breakdown (0–100%)</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Critical Issues
              </h2>
              <ul className="space-y-2 text-sm">
                {(evalData.critical_issues || []).map((issue: string, idx: number) => (
                  <li key={idx} className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
                    {issue}
                  </li>
                ))}
                {(!evalData.critical_issues || evalData.critical_issues.length === 0) && (
                  <li className="text-xs text-muted-foreground">No critical issues detected.</li>
                )}
              </ul>
            </Card>

            <Card className="p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Recommended Improvements
              </h2>
              <ul className="space-y-2 text-sm">
                {(evalData.recommendations || []).map((rec: string, idx: number) => (
                  <li key={idx} className="rounded-lg border border-border bg-background p-3 text-xs">
                    {rec}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
