import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileText } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Card, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

const REPORT_TYPES = [
  { key: "proposal", title: "Full Proposal Document", desc: "Complete 15-section proposal with source citations." },
  { key: "rfp_analysis", title: "RFP Analysis Report", desc: "General RFP metadata, scope, budget, and AI summary." },
  { key: "compliance", title: "Compliance & Gap Analysis Report", desc: "Requirement-by-requirement verification status and evidence table." },
  { key: "readiness", title: "Proposal Readiness Report", desc: "Deterministic 0–100 score, breakdown, critical issues, and recommendations." },
  { key: "checklist", title: "Requirement Checklist", desc: "Structured checklist of all extracted mandatory and optional requirements." },
  { key: "submission_checklist", title: "Submission Checklist", desc: "Final submission-readiness verification checklist." },
];

export const ExportsPage: React.FC = () => {
  const { data: proposals = [], isLoading } = useQuery({
    queryKey: ["proposals"],
    queryFn: async () => (await api.get("/proposals/")).data.results || [],
  });

  const [selectedId, setSelectedId] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);
  const activeProposal = proposals.find((p: any) => p.id === selectedId) || proposals[0];

  const downloadReport = async (reportType: string, format: "pdf" | "docx") => {
    if (!activeProposal) return;
    setDownloading(`${reportType}_${format}`);
    try {
      const res = await api.get(`/proposals/${activeProposal.id}/export/`, {
        params: { report_type: reportType, format },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${reportType}_${activeProposal.id}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloading(null);
    }
  };

  if (isLoading) return <LoadingSpinner label="Loading export options..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Exports"
        subtitle="Generate validated, professionally formatted PDF and DOCX reports."
        actions={
          proposals.length > 0 && (
            <Select className="w-72" value={activeProposal?.id || ""} onChange={(e) => setSelectedId(e.target.value)}>
              {proposals.map((p: any) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </Select>
          )
        }
      />

      {!activeProposal ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Create a proposal first to export reports.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REPORT_TYPES.map((rep) => (
            <Card key={rep.key} className="flex flex-col justify-between p-5">
              <div>
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold">{rep.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{rep.desc}</p>
              </div>
              <div className="mt-5 flex gap-2 border-t border-border pt-4">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  loading={downloading === `${rep.key}_pdf`}
                  onClick={() => downloadReport(rep.key, "pdf")}
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  loading={downloading === `${rep.key}_docx`}
                  onClick={() => downloadReport(rep.key, "docx")}
                >
                  <Download className="h-3.5 w-3.5" /> DOCX
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
