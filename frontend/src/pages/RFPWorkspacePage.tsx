import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Play, Plus, FileSearch, ArrowRight } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

export const RFPWorkspacePage: React.FC = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [docId, setDocId] = useState("");
  const [deadline, setDeadline] = useState("");
  const [selectedRfp, setSelectedRfp] = useState<any>(null);
  const [error, setError] = useState("");

  const { data: rfps = [], isLoading } = useQuery({
    queryKey: ["rfps"],
    queryFn: async () => (await api.get("/rfps/")).data.results || [],
  });

  const { data: docs = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: async () => (await api.get("/documents/")).data.results || [],
  });

  const createRfp = useMutation({
    mutationFn: async () => {
      const payload: any = { title };
      if (docId) payload.document = docId;
      if (deadline) payload.submission_deadline = new Date(deadline).toISOString();
      return (await api.post("/rfps/", payload)).data;
    },
    onSuccess: (created) => {
      setTitle("");
      setDocId("");
      setDeadline("");
      setSelectedRfp(created);
      qc.invalidateQueries({ queryKey: ["rfps"] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const analyzeRfp = useMutation({
    mutationFn: async (id: string) => (await api.post(`/rfps/${id}/analyze/`)).data,
    onSuccess: (res) => {
      setSelectedRfp(res.rfp);
      qc.invalidateQueries({ queryKey: ["rfps"] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  if (isLoading) return <LoadingSpinner label="Loading RFPs..." />;

  const active = selectedRfp || rfps[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="RFP Workspace & Analysis"
        subtitle="Create RFP projects from uploaded documents and run the Multi-Agent Requirement & Compliance Analyzer."
      />

      {error && <div className="rounded-lg bg-red-500/10 p-3 text-xs text-red-500">{error}</div>}

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">New RFP Project</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Input placeholder="RFP Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select value={docId} onChange={(e) => setDocId(e.target.value)}>
            <option value="">Select Uploaded Document (Optional)</option>
            {docs.map((d: any) => (
              <option key={d.id} value={d.id}>{d.title} ({d.category})</option>
            ))}
          </Select>
          <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          <Button onClick={() => title && createRfp.mutate()} loading={createRfp.isPending} disabled={!title}>
            <Plus className="h-4 w-4" /> Create RFP
          </Button>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold">RFP Projects ({rfps.length})</h2>
          <div className="space-y-2">
            {rfps.map((r: any) => (
              <div
                key={r.id}
                onClick={() => setSelectedRfp(r)}
                className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                  active?.id === r.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{r.title}</p>
                  <Badge variant={r.status === "Analyzed" ? "success" : "default"}>{r.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.issuing_organization} • {r.requirement_count} requirements
                </p>
              </div>
            ))}
            {rfps.length === 0 && <p className="text-xs text-muted-foreground">No RFPs yet.</p>}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          {!active ? (
            <div className="flex flex-col items-center py-12 text-center text-muted-foreground">
              <FileSearch className="mb-2 h-8 w-8" />
              <p className="text-sm">Select or create an RFP to view analysis details.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-lg font-semibold">{active.title}</h2>
                  <p className="text-xs text-muted-foreground">
                    Ref: {active.reference_number} • Issuing Org: {active.issuing_organization}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button loading={analyzeRfp.isPending} onClick={() => analyzeRfp.mutate(active.id)}>
                    <Play className="h-4 w-4" /> Run Multi-Agent Analysis
                  </Button>
                  <Button variant="outline" onClick={() => navigate(`/app/requirements?rfp=${active.id}`)}>
                    Requirements <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">Estimated Budget</p>
                  <p className="mt-1 text-sm font-semibold">{active.estimated_budget}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">Project Duration</p>
                  <p className="mt-1 text-sm font-semibold">{active.project_duration}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">Geographic Scope</p>
                  <p className="mt-1 text-sm font-semibold">{active.geographic_scope}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">Submission Deadline</p>
                  <p className="mt-1 text-sm font-semibold">
                    {active.submission_deadline ? new Date(active.submission_deadline).toLocaleDateString() : "Not Specified"}
                  </p>
                </div>
              </div>

              {active.analysis ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">AI Analysis Summary</h3>
                    <Badge variant="info">Mode: {active.analysis.ai_mode}</Badge>
                  </div>
                  <p className="rounded-lg border border-border bg-background p-4 text-sm leading-relaxed whitespace-pre-wrap">
                    {active.analysis.summary}
                  </p>
                  {active.analysis.objectives?.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Extracted Objectives</h4>
                      <ul className="list-disc space-y-1 pl-5 text-sm">
                        {active.analysis.objectives.map((o: string, i: number) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Click "Run Multi-Agent Analysis" to extract requirements, metadata, and compliance gaps.
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
