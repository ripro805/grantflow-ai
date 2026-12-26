import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles,
  FileSearch,
  ShieldCheck,
  FileText,
  Gauge,
  CheckCircle2,
  ArrowRight,
  Layers,
  Lock,
  Sun,
  Moon,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { Button, Card, Badge } from "@/components/ui/Primitives";

const FEATURES = [
  {
    icon: FileSearch,
    title: "Smart Document Intelligence",
    desc: "Upload PDFs, DOCX, or TXT files. Automatic text extraction, table parsing, scanned PDF detection, and semantic chunking.",
  },
  {
    icon: Layers,
    title: "RFP Requirement Extraction",
    desc: "Automatically classify mandatory and optional requirements across Eligibility, Technical, Financial, and Administrative categories with page citations.",
  },
  {
    icon: ShieldCheck,
    title: "Compliance & Gap Analysis",
    desc: "Cross-check every requirement against your certifications, past projects, and company documents. Never mark a requirement Verified without evidence.",
  },
  {
    icon: FileText,
    title: "Evidence-Grounded Proposals",
    desc: "Generate structured 15-section proposal drafts grounded in your real organization knowledge base, flagging missing data instead of fabricating claims.",
  },
  {
    icon: Gauge,
    title: "Deterministic Readiness Scoring",
    desc: "Transparent 0–100 readiness evaluation weighted across coverage, compliance evidence, technical depth, financial completeness, and approvals.",
  },
  {
    icon: Lock,
    title: "Enterprise Security & RBAC",
    desc: "Organization-level data isolation, 7 granular team roles, audit trails, and prompt-injection defense treating uploaded documents as untrusted data.",
  },
];

const FAQS = [
  {
    q: "Does GrantFlow AI fabricate certifications or financial figures?",
    a: "No. Every generated claim is grounded in your uploaded documents and organization profile. When supporting evidence is missing, GrantFlow AI explicitly flags it for human input.",
  },
  {
    q: "How is the Proposal Readiness Score calculated?",
    a: "Unlike opaque AI scores, GrantFlow AI uses a documented deterministic formula weighted across Requirement Coverage (25%), Compliance Evidence (30%), Technical Completeness (20%), Financial Completeness (15%), and Administrative Approvals (10%).",
  },
  {
    q: "Can we test the platform without uploading our own RFP first?",
    a: "Yes. Click 'Launch Demo Workspace' to explore a complete sample scenario featuring a fictional software company responding to an international RFP.",
  },
  {
    q: "What export formats are supported?",
    a: "You can export full proposals, RFP analysis reports, compliance gap reports, readiness evaluations, and submission checklists in both PDF and DOCX formats.",
  },
];

export const LandingPage: React.FC = () => {
  const { enterDemo, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      await enterDemo();
      navigate("/app/dashboard");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-lg">GrantFlow AI</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#how-it-works" className="hover:text-foreground">How It Works</a>
            <a href="#trust" className="hover:text-foreground">Trust & AI</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Button onClick={() => navigate("/app/dashboard")}>Open Workspace</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => navigate("/auth")}>Sign In</Button>
                <Button onClick={() => navigate("/auth?tab=register")}>Get Started</Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mx-auto max-w-3xl text-center"
          >
            <Badge variant="violet" className="mb-4">
              Multi-Agent RFP & Grant Automation Platform
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Turn Complex RFPs Into Winning Proposals.
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              Analyze requirements, identify compliance gaps, and generate evidence-backed proposals with an intelligent AI-powered workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={() => navigate(user ? "/app/dashboard" : "/auth?tab=register")}>
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" loading={demoLoading} onClick={handleDemo}>
                <Sparkles className="h-4 w-4" />
                Launch Demo Workspace
              </Button>
              <a
                href="#features"
                className="inline-flex h-11 items-center px-4 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Explore Features
              </a>
            </div>
          </motion.div>

          {/* Product Dashboard Preview */}
          <div className="mt-14 rounded-2xl border border-border bg-card p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-red-500/70" />
                <span className="h-3 w-3 rounded-full bg-amber-500/70" />
                <span className="h-3 w-3 rounded-full bg-emerald-500/70" />
                <span className="ml-2 text-xs font-medium text-muted-foreground">
                  GrantFlow AI — Workspace Preview
                </span>
              </div>
              <Badge variant="info">Evidence-Grounded RAG</Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-4">
              {[
                { label: "Requirements Extracted", val: "9 Mandatory", sub: "100% page-cited" },
                { label: "Compliance Verified", val: "78% Match", sub: "ISO 27001 & Projects" },
                { label: "Proposal Draft", val: "15 Sections", sub: "Human-in-the-loop" },
                { label: "Readiness Score", val: "82 / 100", sub: "Deterministic Rubric" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-border bg-background p-4">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{item.val}</p>
                  <p className="mt-1 text-xs text-primary">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="border-y border-border bg-muted/40 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <Card className="p-6">
            <Badge variant="warning" className="mb-3">The Challenge</Badge>
            <h2 className="text-xl font-semibold">Manual RFP response is slow and error-prone</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Teams spend weeks reading 100+ page tenders, hunting for past project evidence, tracking compliance matrices in spreadsheets, and risking disqualification over missed mandatory requirements.
            </p>
          </Card>
          <Card className="p-6">
            <Badge variant="success" className="mb-3">The GrantFlow Solution</Badge>
            <h2 className="text-xl font-semibold">Structured, transparent, evidence-backed automation</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              GrantFlow AI orchestrates six specialized AI agents over your organization knowledge base—extracting requirements, mapping compliance evidence, drafting proposals, and scoring readiness with full human oversight.
            </p>
          </Card>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">Built for High-Stakes Proposals</h2>
            <p className="mt-3 text-muted-foreground">
              Everything startups, NGOs, consultancies, and contractors need to go from raw RFP PDFs to submission-ready packages.
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} className="p-6 transition-shadow hover:shadow-md">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-border bg-muted/40 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight">How GrantFlow AI Works</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {[
              { step: "01", title: "Build Knowledge Base", desc: "Add your organization profile, certifications, past projects, and supporting documents." },
              { step: "02", title: "Upload & Analyze RFP", desc: "Agents extract general metadata, deadlines, and mandatory vs. optional requirements." },
              { step: "03", title: "Verify Compliance Gaps", desc: "Review matched evidence, resolve missing documents, and assign team tasks." },
              { step: "04", title: "Generate & Export", desc: "Draft 15-section proposals with citations, evaluate readiness, and export PDF/DOCX." },
            ].map((s) => (
              <Card key={s.step} className="p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">Step {s.step}</span>
                <h3 className="mt-2 text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Trust & Transparency */}
      <section id="trust" className="py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Card className="p-8 sm:p-10">
            <div className="grid gap-8 md:grid-cols-2 md:items-center">
              <div>
                <Badge variant="info" className="mb-3">AI Trust & Transparency</Badge>
                <h2 className="text-2xl font-bold">Not a Generic Chatbot.</h2>
                <p className="mt-3 text-sm text-muted-foreground">
                  GrantFlow AI enforces strict grounding rules: no requirement can be marked Verified without supporting evidence, financial figures are never invented, and readiness scores are computed deterministically.
                </p>
              </div>
              <ul className="space-y-3 text-sm">
                {[
                  "Page-level source citations for every extracted requirement",
                  "Explicit 'Information required' markers when evidence is missing",
                  "Audit trail for all manual compliance verifications",
                  "Clear separation between readiness score and win probability",
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border bg-muted/30 py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-bold">Frequently Asked Questions</h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => (
              <Card key={item.q} className="overflow-hidden">
                <button
                  className="flex w-full items-center justify-between p-4 text-left text-sm font-medium"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
                </button>
                {openFaq === idx && (
                  <div className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
                    {item.a}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        <p>© {new Date().getFullYear()} GrantFlow AI — From Complex RFPs to Submission-Ready Proposals, Powered by AI.</p>
      </footer>
    </div>
  );
};
