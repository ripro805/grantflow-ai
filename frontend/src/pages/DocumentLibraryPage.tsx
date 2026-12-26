import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload, FileText, Eye, RefreshCw } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

const CATEGORIES = [
  "RFP",
  "Grant Guidelines",
  "Company Profile",
  "Certificate",
  "Financial Statement",
  "Previous Proposal",
  "Project Portfolio",
  "Technical Documentation",
  "Other Supporting Documents",
];

export const DocumentLibraryPage: React.FC = () => {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("RFP");
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [error, setError] = useState("");

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["documents"],
    queryFn: async () => (await api.get("/documents/")).data.results || [],
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Please select a file.");
      const fd = new FormData();
      fd.append("file", file);
      if (title) fd.append("title", title);
      fd.append("category", category);
      return (await api.post("/documents/upload/", fd, { headers: { "Content-Type": "multipart/form-data" } })).data;
    },
    onSuccess: () => {
      setFile(null);
      setTitle("");
      setError("");
      qc.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: (err) => setError(getApiErrorMessage(err)),
  });

  const reprocessMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/documents/${id}/reprocess/`)).data,
    onSuccess: (updated) => {
      setSelectedDoc(updated);
      qc.invalidateQueries({ queryKey: ["documents"] });
    },
  });

  if (isLoading) return <LoadingSpinner label="Loading document library..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Library"
        subtitle="Upload RFPs, certificates, financial statements, and company documents for AI extraction & RAG."
      />

      <Card className="p-6">
        <h2 className="mb-3 text-sm font-semibold">Upload New Document (PDF, DOCX, TXT — Max 25 MB)</h2>
        {error && <div className="mb-3 rounded-lg bg-red-500/10 p-2.5 text-xs text-red-500">{error}</div>}
        <div className="grid gap-3 sm:grid-cols-4">
          <Input type="file" accept=".pdf,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <Input placeholder="Document Title (Optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <Button onClick={() => uploadMutation.mutate()} loading={uploadMutation.isPending} disabled={!file}>
            <Upload className="h-4 w-4" />
            Upload & Process
          </Button>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Uploaded Documents ({docs.length})</h2>
          <div className="space-y-2.5">
            {docs.map((d: any) => (
              <div
                key={d.id}
                onClick={() => setSelectedDoc(d)}
                className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors ${
                  selectedDoc?.id === d.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {d.category} • {d.page_count} page(s) • {d.chunk_count} chunks
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={d.status === "Completed" ? "success" : d.status === "Failed" ? "danger" : "warning"}>
                    {d.status}
                  </Badge>
                  <Eye className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            ))}
            {docs.length === 0 && <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>}
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Document Inspector</h2>
            {selectedDoc && (
              <Button size="sm" variant="outline" loading={reprocessMutation.isPending} onClick={() => reprocessMutation.mutate(selectedDoc.id)}>
                <RefreshCw className="h-3.5 w-3.5" /> Reprocess
              </Button>
            )}
          </div>
          {!selectedDoc ? (
            <p className="text-xs text-muted-foreground">Select a document to inspect extracted text and page metadata.</p>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-sm font-semibold">{selectedDoc.title}</p>
                <p className="text-xs text-muted-foreground">{selectedDoc.original_filename}</p>
              </div>
              {selectedDoc.processing_error && (
                <div className="rounded bg-red-500/10 p-2 text-xs text-red-500">{selectedDoc.processing_error}</div>
              )}
              <div className="max-h-72 overflow-y-auto rounded-lg border border-border bg-background p-3 text-xs whitespace-pre-wrap">
                {selectedDoc.extracted_text || "No text extracted."}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
