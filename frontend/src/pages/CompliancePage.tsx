import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, CheckCircle2 } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select, Textarea } from "@/components/ui/Primitives";

export const CompliancePage: React.FC = () => {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [newStatus, setNewStatus] = useState("Verified");
  const [evidenceTitle, setEvidenceTitle] = useState("");
  const [evidenceExcerpt, setEvidenceExcerpt] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const { data: assessments = [], isLoading } = useQuery({
    queryKey: ["compliance", statusFilter],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      return (await api.get("/compliance/", { params })).data.results || [];
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      if (!selected) return;
      return (
        await api.post(`/compliance/${selected.id}/verify/`, {
          status: newStatus,
          evidence_document_name: evidenceTitle || undefined,
          evidence_excerpt: evidenceExcerpt || undefined,
          note,
        })
      ).data;
    },
    onSuccess: (updated) => {
      setSelected(updated);
      setNote("");
      setEvidenceExcerpt("");
      setEvidenceTitle("");
      setError("");
      qc.invalidateQueries({ queryKey: ["compliance"] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  if (isLoading) return <LoadingSpinner label="Loading compliance matrix..." />;

  const statusBadge = (s: string) => {
    if (s === "Verified") return <Badge variant="success">{s}</Badge>;
    if (s === "Partially Verified") return <Badge variant="info">{s}</Badge>;
    if (s === "Missing") return <Badge variant="danger">{s}</Badge>;
    if (s === "Needs Review") return <Badge variant="warning">{s}</Badge>;
    return <Badge>{s}</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compliance & Gap Analysis"
        subtitle="Requirements are never marked Verified without supporting organizational evidence."
        actions={
          <Select className="w-48" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Partially Verified">Partially Verified</option>
            <option value="Missing">Missing</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Not Applicable">Not Applicable</option>
          </Select>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {assessments.map((a: any) => (
            <Card
              key={a.id}
              onClick={() => {
                setSelected(a);
                setNewStatus(a.status);
                setError("");
              }}
              className={`cursor-pointer p-4 transition-colors ${
                selected?.id === a.id ? "border-primary bg-primary/5" : "hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-primary">{a.requirement_detail?.req_code}</span>
                  <Badge>{a.requirement_detail?.category}</Badge>
                </div>
                {statusBadge(a.status)}
              </div>
              <p className="mt-2 text-sm font-medium">{a.requirement_detail?.description}</p>
              <p className="mt-1 text-xs text-muted-foreground">{a.explanation}</p>
            </Card>
          ))}
          {assessments.length === 0 && (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              No compliance assessments found. Run RFP Analysis first.
            </Card>
          )}
        </div>

        <Card className="p-5 h-fit">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-sm font-semibold">Requirement Inspection & Verification</h2>
          </div>

          {!selected ? (
            <p className="text-xs text-muted-foreground">Select a requirement to inspect matched evidence or update verification status.</p>
          ) : (
            <div className="space-y-4">
              {error && <div className="rounded bg-red-500/10 p-2.5 text-xs text-red-500">{error}</div>}
              <div>
                <p className="text-xs font-semibold text-primary">{selected.requirement_detail?.req_code}</p>
                <p className="mt-1 text-xs text-foreground">{selected.requirement_detail?.description}</p>
              </div>

              <div className="rounded-lg border border-border bg-background p-3 text-xs">
                <p className="font-semibold">Matched Evidence:</p>
                <p className="mt-1 text-muted-foreground">
                  {selected.evidence_document_name || "No supporting document matched yet."}
                </p>
                {selected.evidence_excerpt && (
                  <p className="mt-1 italic text-muted-foreground">"{selected.evidence_excerpt}"</p>
                )}
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <label className="block text-xs font-medium">Update Status</label>
                <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                  <option value="Verified">Verified</option>
                  <option value="Partially Verified">Partially Verified</option>
                  <option value="Missing">Missing</option>
                  <option value="Needs Review">Needs Review</option>
                  <option value="Not Applicable">Not Applicable</option>
                </Select>
                <Input placeholder="Evidence Document Title (if attaching)" value={evidenceTitle} onChange={(e) => setEvidenceTitle(e.target.value)} />
                <Textarea rows={2} placeholder="Supporting Evidence Excerpt" value={evidenceExcerpt} onChange={(e) => setEvidenceExcerpt(e.target.value)} />
                <Input placeholder="Verification Note" value={note} onChange={(e) => setNote(e.target.value)} />
                <Button className="w-full" loading={verifyMutation.isPending} onClick={() => verifyMutation.mutate()}>
                  <CheckCircle2 className="h-4 w-4" /> Save Verification
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
