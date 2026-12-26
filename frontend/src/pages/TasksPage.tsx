import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Select } from "@/components/ui/Primitives";

const STATUSES = ["To Do", "In Progress", "Under Review", "Completed"];

export const TasksPage: React.FC = () => {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [statusFilter, setStatusFilter] = useState("");

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks", statusFilter],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      return (await api.get("/tasks/", { params })).data.results || [];
    },
  });

  const createTask = useMutation({
    mutationFn: async () => (await api.post("/tasks/", { title, priority })).data,
    onSuccess: () => {
      setTitle("");
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      (await api.patch(`/tasks/${id}/`, { status })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  });

  if (isLoading) return <LoadingSpinner label="Loading tasks..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Management"
        subtitle="Track manual and AI-suggested action items for missing compliance evidence and proposal reviews."
        actions={
          <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        }
      />

      <Card className="p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="New Task Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </Select>
          <Button onClick={() => title && createTask.mutate()} loading={createTask.isPending} disabled={!title}>
            <Plus className="h-4 w-4" /> Create Task
          </Button>
        </div>
      </Card>

      <div className="space-y-3">
        {tasks.map((t: any) => (
          <Card key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">{t.title}</p>
                {t.is_ai_suggested && <Badge variant="violet">AI Suggested</Badge>}
                <Badge variant={t.priority === "High" ? "danger" : "default"}>{t.priority}</Badge>
              </div>
              {t.description && <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>}
            </div>
            <Select
              className="w-40 text-xs"
              value={t.status}
              onChange={(e) => updateStatus.mutate({ id: t.id, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Card>
        ))}
        {tasks.length === 0 && (
          <Card className="p-8 text-center text-sm text-muted-foreground">No tasks found.</Card>
        )}
      </div>
    </div>
  );
};
