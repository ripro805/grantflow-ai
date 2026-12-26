import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Plus, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

export const DeadlinesPage: React.FC = () => {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [category, setCategory] = useState("Submission");

  const { data: deadlines = [], isLoading } = useQuery({
    queryKey: ["deadlines"],
    queryFn: async () => (await api.get("/deadlines/")).data.results || [],
  });

  const createDeadline = useMutation({
    mutationFn: async () =>
      (await api.post("/deadlines/", { title, due_at: new Date(dueAt).toISOString(), category })).data,
    onSuccess: () => {
      setTitle("");
      setDueAt("");
      qc.invalidateQueries({ queryKey: ["deadlines"] });
    },
  });

  const toggleComplete = useMutation({
    mutationFn: async (d: any) =>
      (await api.patch(`/deadlines/${d.id}/`, { is_completed: !d.is_completed })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["deadlines"] }),
  });

  if (isLoading) return <LoadingSpinner label="Loading deadlines..." />;

  const daysRemaining = (iso: string) => {
    const diff = Math.ceil((new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return `${Math.abs(diff)} day(s) overdue`;
    if (diff === 0) return "Due today";
    return `${diff} day(s) remaining`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deadline Calendar & Submission Tracker"
        subtitle="Track actual saved submission deadlines and internal review milestones. GrantFlow AI prepares readiness and never claims external submission."
      />

      <Card className="p-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <Input placeholder="Milestone / Deadline Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Submission">Submission</option>
            <option value="Internal Review">Internal Review</option>
            <option value="Q&A Cutoff">Q&A Cutoff</option>
          </Select>
          <Button onClick={() => title && dueAt && createDeadline.mutate()} loading={createDeadline.isPending} disabled={!title || !dueAt}>
            <Plus className="h-4 w-4" /> Add Deadline
          </Button>
        </div>
      </Card>

      <div className="space-y-3">
        {deadlines.map((d: any) => (
          <Card key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <CalendarClock className="h-5 w-5 text-primary" />
              <div>
                <p className={`text-sm font-medium ${d.is_completed ? "line-through text-muted-foreground" : ""}`}>
                  {d.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  {d.category} • {new Date(d.due_at).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={d.is_completed ? "success" : "warning"}>
                {d.is_completed ? "Completed" : daysRemaining(d.due_at)}
              </Badge>
              <Button size="sm" variant="outline" onClick={() => toggleComplete.mutate(d)}>
                <CheckCircle2 className="h-3.5 w-3.5" /> {d.is_completed ? "Reopen" : "Complete"}
              </Button>
            </div>
          </Card>
        ))}
        {deadlines.length === 0 && (
          <Card className="p-8 text-center text-sm text-muted-foreground">No deadlines scheduled.</Card>
        )}
      </div>
    </div>
  );
};
