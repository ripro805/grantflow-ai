import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

export const RequirementExplorerPage: React.FC = () => {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [mandatory, setMandatory] = useState("");

  const { data: reqs = [], isLoading } = useQuery({
    queryKey: ["requirements", category, mandatory, search],
    queryFn: async () => {
      const params: any = {};
      if (category) params.category = category;
      if (mandatory) params.is_mandatory = mandatory;
      if (search) params.search = search;
      return (await api.get("/rfps/requirements/", { params })).data.results || [];
    },
  });

  if (isLoading) return <LoadingSpinner label="Loading extracted requirements..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Requirement Explorer"
        subtitle="Filter and inspect all extracted RFP requirements with source page numbers and confidence scores."
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search code or text..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            <option value="Eligibility">Eligibility</option>
            <option value="Technical">Technical</option>
            <option value="Administrative">Administrative</option>
            <option value="Financial">Financial</option>
            <option value="Other">Other</option>
          </Select>
          <Select value={mandatory} onChange={(e) => setMandatory(e.target.value)}>
            <option value="">Mandatory & Optional</option>
            <option value="true">Mandatory Only</option>
            <option value="false">Optional Only</option>
          </Select>
        </div>
      </Card>

      <div className="space-y-3">
        {reqs.map((r: any) => (
          <Card key={r.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary">{r.req_code}</span>
                <Badge variant="info">{r.category}</Badge>
                <Badge variant={r.is_mandatory ? "danger" : "default"}>
                  {r.is_mandatory ? "Mandatory" : "Optional"}
                </Badge>
                <Badge variant={r.priority === "High" ? "warning" : "default"}>{r.priority}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">
                Page {r.source_page} • Confidence: {Math.round((r.extraction_confidence || 0) * 100)}%
              </span>
            </div>
            <p className="mt-2 text-sm text-foreground">{r.description}</p>
            {r.source_text && (
              <p className="mt-2 rounded bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
                Source Excerpt: "{r.source_text}"
              </p>
            )}
          </Card>
        ))}
        {reqs.length === 0 && (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            No requirements found matching your filters.
          </Card>
        )}
      </div>
    </div>
  );
};
