import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { Sparkles, Save, CheckCircle2, Download, ArrowLeft, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Button, Card, LoadingSpinner, PageHeader, Textarea } from "@/components/ui/Primitives";

export const ProposalEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: proposal, isLoading } = useQuery({
    queryKey: ["proposal", id],
    queryFn: async () => (await api.get(`/proposals/${id}/`)).data,
    enabled: !!id,
  });

  const [activeKey, setActiveKey] = useState<string>("cover_page");
  const [content, setContent] = useState("");
  const [saveMsg, setSaveMsg] = useState("");

  const sections = proposal?.sections || [];
  const activeSection = sections.find((s: any) => s.section_key === activeKey) || sections[0];

  useEffect(() => {
    if (activeSection) {
      setContent(activeSection.content || "");
    }
  }, [activeSection?.id]);

  const saveSection = useMutation({
    mutationFn: async (approve?: boolean) => {
      return (
        await api.patch(`/proposals/${id}/sections/`, {
          id: activeSection.id,
          content,
          ...(approve !== undefined ? { is_approved: approve } : {}),
        })
      ).data;
    },
    onSuccess: () => {
      setSaveMsg("Saved");
      setTimeout(() => setSaveMsg(""), 2000);
      qc.invalidateQueries({ queryKey: ["proposal", id] });
    },
  });

  const regenerateSection = useMutation({
    mutationFn: async () => (await api.post(`/proposals/${id}/generate/`, { section_key: activeSection.section_key })).data,
    onSuccess: (res) => {
      const updated = res.proposal?.sections?.find((s: any) => s.section_key === activeSection.section_key);
      if (updated) setContent(updated.content || "");
      qc.invalidateQueries({ queryKey: ["proposal", id] });
    },
  });

  const handleExport = async (format: "pdf" | "docx") => {
    const res = await api.get(`/proposals/${id}/export/`, {
      params: { format, report_type: "proposal" },
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `proposal_${id}.${format}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (isLoading) return <LoadingSpinner label="Loading proposal editor..." />;
  if (!proposal) return <Card className="p-6">Proposal not found.</Card>;

  return (
    <div className="space-y-4">
      <PageHeader
        title={proposal.title}
        subtitle={`Readiness Score: ${proposal.readiness_score}% • Status: ${proposal.status}`}
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate("/app/proposals")}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button variant="outline" onClick={() => handleExport("pdf")}>
              <Download className="h-4 w-4" /> Export PDF
            </Button>
            <Button variant="outline" onClick={() => handleExport("docx")}>
              <Download className="h-4 w-4" /> Export DOCX
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Section Navigator */}
        <Card className="p-3 h-fit">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            15 Proposal Sections
          </p>
          <div className="space-y-1">
            {sections.map((s: any) => (
              <button
                key={s.id}
                onClick={() => {
                  setActiveKey(s.section_key);
                  setContent(s.content || "");
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  activeSection?.section_key === s.section_key
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span className="truncate">{s.order}. {s.title}</span>
                {s.is_approved && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
              </button>
            ))}
          </div>
        </Card>

        {/* Editor */}
        <div className="space-y-4 lg:col-span-3">
          {activeSection && (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-base font-semibold">{activeSection.order}. {activeSection.title}</h2>
                  <div className="mt-1 flex items-center gap-2">
                    {activeSection.is_approved ? (
                      <Badge variant="success">Approved</Badge>
                    ) : (
                      <Badge variant="warning">Needs Human Review</Badge>
                    )}
                    {saveMsg && <span className="text-xs text-emerald-500">{saveMsg}</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" loading={regenerateSection.isPending} onClick={() => regenerateSection.mutate()}>
                    <Sparkles className="h-3.5 w-3.5" /> Regenerate
                  </Button>
                  <Button size="sm" variant="outline" loading={saveSection.isPending} onClick={() => saveSection.mutate(undefined)}>
                    <Save className="h-3.5 w-3.5" /> Save Draft
                  </Button>
                  <Button size="sm" loading={saveSection.isPending} onClick={() => saveSection.mutate(!activeSection.is_approved)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> {activeSection.is_approved ? "Unapprove" : "Approve Section"}
                  </Button>
                </div>
              </div>

              {activeSection.missing_info_notes?.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-400">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{activeSection.missing_info_notes.join(" ")}</span>
                </div>
              )}

              <Textarea
                rows={16}
                className="font-sans text-sm leading-relaxed"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write or generate proposal section content..."
              />

              {activeSection.citations?.length > 0 && (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Supporting RAG Citations</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeSection.citations.map((c: any, idx: number) => (
                      <div key={idx} className="rounded-lg border border-border bg-background p-2.5 text-xs">
                        <p className="font-medium text-primary">{c.document_name} (p.{c.page_number})</p>
                        <p className="mt-1 line-clamp-2 text-muted-foreground">{c.excerpt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
