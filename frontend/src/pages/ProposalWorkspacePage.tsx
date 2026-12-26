import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { FileText, Plus, Sparkles, ArrowRight } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

export const ProposalWorkspacePage: React.FC = () => {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [rfpId, setRfpId] = useState("");
  const [error, setError] = useState("");

  const { data: proposals = [], isLoading } = useQuery({
    queryKey: ["proposals"],
    queryFn: async () => (await api.get("/proposals/")).data.results || [],
  });

  const { data: rfps = [] } = useQuery({
    queryKey: ["rfps"],
    queryFn: async () => (await api.get("/rfps/")).data.results || [],
  });

  const createProposal = useMutation({
    mutationFn: async () => (await api.post("/proposals/", { title, rfp: rfpId })).data,
    onSuccess: (created) => {
      setTitle("");
      setRfpId("");
      qc.invalidateQueries({ queryKey: ["proposals"] });
      navigate(`/app/proposals/${created.id}`);
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const generateAll = useMutation({
    mutationFn: async (id: string) => (await api.post(`/proposals/${id}/generate/`, {})).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["proposals"] }),
  });

  if (isLoading) return <LoadingSpinner label="Loading proposals..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proposal Workspace"
        subtitle="Create, generate, and manage evidence-grounded 15-section proposals."
      />

      {error && <div className="rounded-lg bg-red-500/10 p-3 text-xs text-red-500">{error}</div>}

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">Create New Proposal</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Proposal Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select value={rfpId} onChange={(e) => setRfpId(e.target.value)}>
            <option value="">Select Target RFP</option>
            {rfps.map((r: any) => (
              <option key={r.id} value={r.id}>{r.title}</option>
            ))}
          </Select>
          <Button onClick={() => title && rfpId && createProposal.mutate()} loading={createProposal.isPending} disabled={!title || !rfpId}>
            <Plus className="h-4 w-4" /> Create Proposal
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {proposals.map((p: any) => (
          <Card key={p.id} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  <h3 className="text-base font-semibold">{p.title}</h3>
                </div>
                <Badge variant={p.status === "Submission Ready" ? "success" : "info"}>{p.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">RFP: {p.rfp_title}</p>
              <div className="mt-4 flex items-center gap-4 text-xs">
                <span>Readiness: <strong className="text-primary">{p.readiness_score}%</strong></span>
                <span>Sections: <strong>{p.sections?.length || 15}</strong></span>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              <Button size="sm" onClick={() => navigate(`/app/proposals/${p.id}`)}>
                Open Editor <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" loading={generateAll.isPending} onClick={() => generateAll.mutate(p.id)}>
                <Sparkles className="h-3.5 w-3.5" /> Generate AI Draft
              </Button>
            </div>
          </Card>
        ))}
        {proposals.length === 0 && (
          <Card className="p-8 text-center text-sm text-muted-foreground md:col-span-2">
            No proposals created yet. Select an RFP above to create your first proposal.
          </Card>
        )}
      </div>
    </div>
  );
};
