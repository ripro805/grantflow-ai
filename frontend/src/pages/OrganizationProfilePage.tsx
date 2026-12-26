import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Award, Briefcase } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api";
import { Badge, Button, Card, Input, LoadingSpinner, PageHeader, Textarea } from "@/components/ui/Primitives";

export const OrganizationProfilePage: React.FC = () => {
  const qc = useQueryClient();
  const { data: profile, isLoading } = useQuery({
    queryKey: ["org-profile"],
    queryFn: async () => (await api.get("/organizations/profile/")).data,
  });
  const { data: certs = [] } = useQuery({
    queryKey: ["org-certs"],
    queryFn: async () => (await api.get("/organizations/certifications/")).data.results || [],
  });
  const { data: projects = [] } = useQuery({
    queryKey: ["org-projects"],
    queryFn: async () => (await api.get("/organizations/projects/")).data.results || [],
  });

  const [form, setForm] = useState<any>({});
  const [servicesText, setServicesText] = useState("");
  const [capsText, setCapsText] = useState("");
  const [msg, setMsg] = useState("");

  const [newCert, setNewCert] = useState({ name: "", issuer: "", certificate_number: "" });
  const [newProj, setNewProj] = useState({ title: "", client_name: "", sector: "", budget_value: "", summary: "", outcomes: "" });

  useEffect(() => {
    if (profile) {
      setForm(profile);
      setServicesText((profile.core_services || []).join(", "));
      setCapsText((profile.technical_capabilities || []).join(", "));
    }
  }, [profile]);

  const saveProfile = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        core_services: servicesText.split(",").map((s) => s.trim()).filter(Boolean),
        technical_capabilities: capsText.split(",").map((s) => s.trim()).filter(Boolean),
      };
      return (await api.patch("/organizations/profile/", payload)).data;
    },
    onSuccess: () => {
      setMsg("Organization profile saved.");
      qc.invalidateQueries({ queryKey: ["org-profile"] });
    },
    onError: (err) => setMsg(getApiErrorMessage(err)),
  });

  const addCert = useMutation({
    mutationFn: async () => (await api.post("/organizations/certifications/", newCert)).data,
    onSuccess: () => {
      setNewCert({ name: "", issuer: "", certificate_number: "" });
      qc.invalidateQueries({ queryKey: ["org-certs"] });
    },
  });

  const delCert = useMutation({
    mutationFn: async (id: string) => api.delete(`/organizations/certifications/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org-certs"] }),
  });

  const addProj = useMutation({
    mutationFn: async () => (await api.post("/organizations/projects/", newProj)).data,
    onSuccess: () => {
      setNewProj({ title: "", client_name: "", sector: "", budget_value: "", summary: "", outcomes: "" });
      qc.invalidateQueries({ queryKey: ["org-projects"] });
    },
  });

  const delProj = useMutation({
    mutationFn: async (id: string) => api.delete(`/organizations/projects/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org-projects"] }),
  });

  if (isLoading) return <LoadingSpinner label="Loading organization profile..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organization Profile"
        subtitle="Verified company metadata, certifications, and past projects used for compliance & proposal grounding."
        actions={
          <Button loading={saveProfile.isPending} onClick={() => saveProfile.mutate()}>
            Save Profile
          </Button>
        }
      />

      {msg && (
        <div className="rounded-lg border border-border bg-muted px-4 py-2 text-xs font-medium">{msg}</div>
      )}

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold">Core Organization Details</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium">Organization Name</label>
            <Input value={form.organization_name || ""} onChange={(e) => setForm({ ...form, organization_name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Industry</label>
            <Input value={form.industry || ""} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Website</label>
            <Input value={form.website || ""} onChange={(e) => setForm({ ...form, website: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Country</label>
            <Input value={form.country || ""} onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Organization Size</label>
            <Input value={form.organization_size || ""} onChange={(e) => setForm({ ...form, organization_size: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Years of Experience</label>
            <Input type="number" value={form.years_of_experience || 0} onChange={(e) => setForm({ ...form, years_of_experience: Number(e.target.value) })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Contact Email</label>
            <Input value={form.contact_email || ""} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Annual Revenue</label>
            <Input value={form.annual_revenue || ""} onChange={(e) => setForm({ ...form, annual_revenue: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Tax / Registration ID</label>
            <Input value={form.tax_id || ""} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
          </div>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Core Services (comma-separated)</label>
            <Input value={servicesText} onChange={(e) => setServicesText(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Technical Capabilities (comma-separated)</label>
            <Input value={capsText} onChange={(e) => setCapsText(e.target.value)} />
          </div>
        </div>
        <div className="mt-4">
          <label className="mb-1 block text-xs font-medium">Description</label>
          <Textarea rows={3} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
      </Card>

      {/* Certifications */}
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Award className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">Certifications & Accreditations</h2>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <Input placeholder="Certification Name (e.g. ISO 27001)" value={newCert.name} onChange={(e) => setNewCert({ ...newCert, name: e.target.value })} />
          <Input placeholder="Issuing Body" value={newCert.issuer} onChange={(e) => setNewCert({ ...newCert, issuer: e.target.value })} />
          <Input placeholder="Certificate #" value={newCert.certificate_number} onChange={(e) => setNewCert({ ...newCert, certificate_number: e.target.value })} />
          <Button onClick={() => newCert.name && addCert.mutate()} loading={addCert.isPending}>
            <Plus className="h-4 w-4" /> Add Certification
          </Button>
        </div>
        <div className="space-y-2">
          {certs.map((c: any) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs text-muted-foreground">{c.issuer} • #{c.certificate_number || "N/A"}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success">{c.status}</Badge>
                <button onClick={() => delCert.mutate(c.id)} className="text-muted-foreground hover:text-red-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Past Projects */}
      <Card className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">Previous Projects Portfolio</h2>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input placeholder="Project Title" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} />
          <Input placeholder="Client Name" value={newProj.client_name} onChange={(e) => setNewProj({ ...newProj, client_name: e.target.value })} />
          <Input placeholder="Sector" value={newProj.sector} onChange={(e) => setNewProj({ ...newProj, sector: e.target.value })} />
          <Input placeholder="Budget Value" value={newProj.budget_value} onChange={(e) => setNewProj({ ...newProj, budget_value: e.target.value })} />
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Textarea rows={2} placeholder="Project Summary" value={newProj.summary} onChange={(e) => setNewProj({ ...newProj, summary: e.target.value })} />
          <Textarea rows={2} placeholder="Key Outcomes" value={newProj.outcomes} onChange={(e) => setNewProj({ ...newProj, outcomes: e.target.value })} />
        </div>
        <Button className="mb-4" onClick={() => newProj.title && addProj.mutate()} loading={addProj.isPending}>
          <Plus className="h-4 w-4" /> Add Project
        </Button>

        <div className="space-y-3">
          {projects.map((p: any) => (
            <div key={p.id} className="flex items-start justify-between rounded-lg border border-border p-4">
              <div>
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="text-xs text-muted-foreground">{p.client_name} • {p.sector} • {p.budget_value}</p>
                <p className="mt-1 text-xs text-foreground">{p.summary}</p>
              </div>
              <button onClick={() => delProj.mutate(p.id)} className="text-muted-foreground hover:text-red-500">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
