# GrantFlow AI

**From Complex RFPs to Submission-Ready Proposals, Powered by AI.**

GrantFlow AI is a full-stack, enterprise-grade **AI Grant & RFP Response Automation Platform**. It helps startups, SMEs, NGOs, research organizations, consulting firms, and government contractors analyze complex Request for Proposal (RFP) and grant documents, assess eligibility, identify compliance gaps against their internal knowledge base, generate evidence-grounded 15-section proposals, and evaluate submission readiness using a transparent, deterministic scoring algorithm.

- **Live Frontend (Vercel):** https://grantflow-ai-ten.vercel.app/
- **Live Backend API (Render):** https://grantflow-ai-raii.onrender.com/api/health/
- **Interactive API Docs (Swagger UI):** https://grantflow-ai-raii.onrender.com/api/docs/
- **GitHub Repository:** https://github.com/ripro805/grantflow-ai

---

## Table of Contents

1. [The Problem & Solution](#the-problem--solution)
2. [System Architecture](#system-architecture)
3. [Multi-Agent AI Architecture (LangGraph)](#multi-agent-ai-architecture-langgraph)
4. [RAG & Document Intelligence Pipeline](#rag--document-intelligence-pipeline)
5. [Deterministic Readiness Scoring](#deterministic-readiness-scoring)
6. [Security, RBAC & Anti-Hallucination Guardrails](#security-rbac--anti-hallucination-guardrails)
7. [Database Schema Overview](#database-schema-overview)
8. [REST API Reference](#rest-api-reference)
9. [Frontend Pages & Routes](#frontend-pages--routes)
10. [Local Development Setup](#local-development-setup)
11. [Deployment (Vercel + Render + Neon + Docker)](#deployment-vercel--render--neon--docker)
12. [Testing & Verification](#testing--verification)
13. [Hackathon Demo Walkthrough](#hackathon-demo-walkthrough)

---

## The Problem & Solution

Organizations spend weeks manually reading 100+ page RFP and grant documents, extracting eligibility and technical criteria, searching scattered folders for certifications and past project evidence, tracking compliance matrices in spreadsheets, and risking disqualification over missed mandatory requirements.

**GrantFlow AI** automates this entire lifecycle while preserving transparency, traceability, and human oversight:
- **Not a generic chatbot:** Every extracted requirement is page-cited, no compliance item can be marked `Verified` without supporting evidence, financial figures are never fabricated, and readiness scores are computed deterministically.

---

## System Architecture

```mermaid
flowchart LR
  User["User / Team (Browser)"] --> React["React + TypeScript + Vite (Vercel)"]
  React -->|"JWT + X-Organization-ID"| DRF["Django 5 + DRF API (Render / Gunicorn)"]
  DRF --> Auth["Accounts & Org RBAC"]
  DRF --> DocProc["Document Intelligence (PyMuPDF / python-docx)"]
  DRF --> Orchestrator["LangGraph Multi-Agent Orchestrator"]
  Orchestrator --> RAG["Semantic + Keyword RAG Retriever"]
  Orchestrator --> LLM["LLM Provider Abstraction (Gemini / OpenAI / Demo)"]
  DRF --> Exports["PDF (ReportLab) & DOCX (python-docx) Exporter"]
  DRF --> DB["Neon PostgreSQL / SQLite (Dev)"]
```

### Technology Stack
| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts, Framer Motion, TanStack Query v5, React Router v6, React Hook Form, Zod |
| **Backend** | Python 3.12+, Django 5, Django REST Framework, SimpleJWT (with token blacklisting), `django-filter`, `drf-spectacular` (OpenAPI 3), WhiteNoise, Gunicorn |
| **AI & Orchestration** | LangGraph (`StateGraph`), `google-genai` (Gemini), OpenAI-compatible HTTP client (`httpx`), deterministic grounded Demo Mode fallback |
| **Document Processing** | PyMuPDF (`pymupdf`), `python-docx`, page-level metadata & table extraction, scanned PDF detection, overlapping chunking, vector cosine similarity |
| **Database** | PostgreSQL (Neon / Render) via `DATABASE_URL` & `psycopg`, with automatic SQLite fallback for zero-config local development |
| **Exports** | ReportLab (validated `%PDF` output) and `python-docx` (validated `PK` DOCX output) |

### Repository Structure
```text
grantflow-ai/
├── backend/
│   ├── config/                 # Django settings, root URLs, WSGI/ASGI, Celery config
│   ├── apps/
│   │   ├── accounts/           # Custom email User model, JWT register/login/logout/me
│   │   ├── organizations/      # Organizations, Memberships (7 RBAC roles), Profiles, Certifications, Projects
│   │   ├── documents/          # Upload validation, PyMuPDF/DOCX extraction, chunking, embeddings
│   │   ├── rfps/               # RFP records, RFPAnalysis, classified Requirements
│   │   ├── compliance/         # Evidence, ComplianceAssessment, manual verification + audit trail
│   │   ├── proposals/          # 15-section Proposal, Versions, Reviews, Readiness Engine, PDF/DOCX Exports
│   │   ├── collaboration/      # Tasks, Comments, Deadlines, ActivityLog, Notifications, Dashboard API
│   │   ├── ai_engine/          # LLM provider abstraction, RAG retriever, LangGraph 6-agent pipeline, AIExecutionLog
│   │   └── demo/               # Sandboxed One-Click Hackathon Demo Workspace seeder
│   ├── tests/                  # End-to-end pytest integration suite
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/         # AppLayout sidebar/topbar & reusable UI primitives
│   │   ├── contexts/           # AuthContext (JWT + org switching) & ThemeContext (Dark/Light)
│   │   ├── lib/                # Axios client with automatic JWT refresh & X-Organization-ID header
│   │   └── pages/              # All 18 application views
│   ├── Dockerfile
│   ├── vercel.json             # SPA routing rewrite for Vercel
│   └── package.json
├── docker-compose.yml
├── render.yaml                 # Render deployment blueprint
└── .env.example
```

---

## Multi-Agent AI Architecture (LangGraph)

GrantFlow AI orchestrates six specialized agents using LangGraph (`StateGraph`) in `backend/apps/ai_engine/orchestrator.py`:

1. **Agent 1 — Document Intelligence Agent:** Extracts general RFP metadata (title, issuing organization, estimated budget, project duration, geographic scope, objectives, and summary) strictly from document text. Unstated fields are marked `"Not Specified"`.
2. **Agent 2 — Requirement Analysis Agent:** Extracts and classifies requirements into `Eligibility`, `Technical`, `Administrative`, `Financial`, and `Other`, assigning `High`/`Medium`/`Low` priority, mandatory/optional status, source page numbers, verbatim quotes, and confidence scores.
3. **Agent 3 — Compliance Analysis Agent:** Compares every extracted requirement against `OrganizationProfile`, `Certification`, `OrganizationProject`, and supporting `DocumentChunk` RAG results. Assigns `Verified`, `Partially Verified`, `Missing`, `Needs Review`, or `Not Applicable`.
4. **Agent 4 — Proposal Generation Agent:** Drafts all 15 standard proposal sections using retrieved RFP chunks and verified organization knowledge, attaching source citations and inserting `"Information required. Please provide supporting evidence."` whenever evidence is missing.
5. **Agent 5 — Proposal Evaluation Agent:** Runs the deterministic readiness scoring engine and surfaces missing requirements, critical issues, and actionable recommendations.
6. **Agent 6 — Workflow Management Agent:** Automatically creates high-priority tasks for missing mandatory requirements.

Every agent execution is recorded in `AIExecutionLog` with workflow name, agent name, active AI mode (`gemini`, `openai_compatible`, or `demo`), status, and duration in milliseconds.

---

## RAG & Document Intelligence Pipeline

1. **Upload & Validation (`apps/documents/views.py`):** Accepts `.pdf`, `.docx`, and `.txt` up to 25 MB, tracking status across `Uploaded → Processing → Completed | Failed` (errors are persisted in `processing_error`, never silently discarded).
2. **Extraction (`apps/documents/processor.py`):**
   - **PDF:** Page-by-page extraction via PyMuPDF, table extraction via `page.find_tables()`, and scanned-page detection with optional `pytesseract` OCR support.
   - **DOCX / TXT:** Paragraph and table extraction with normalized pagination metadata.
3. **Chunking & Embeddings:** Splits text into overlapping ~900-character chunks preserving `page_number`. Generates Gemini embeddings (`text-embedding-004`) when configured, or deterministic normalized hash embeddings locally.
4. **Hybrid Retrieval (`apps/ai_engine/rag.py`):** Combines cosine similarity (`0.65`) and keyword overlap (`0.35`) with document-category filtering so RFP documents and company knowledge base documents are retrieved separately.

---

## Deterministic Readiness Scoring

In `backend/apps/proposals/readiness.py`, GrantFlow AI computes a transparent `0–100` readiness score without relying on arbitrary LLM-generated numbers:

| Dimension | Weight | Evaluation Criteria |
| :--- | :---: | :--- |
| **Requirement Coverage** | `25%` | Ratio of addressed requirements + completed proposal sections |
| **Compliance & Evidence** | `30%` | `Verified = 1.0`, `Partially Verified = 0.5`, `Needs Review = 0.25`, `Missing = 0.0` |
| **Technical Completeness** | `20%` | Completion and grounding of the 8 technical proposal sections |
| **Financial Completeness** | `15%` | Financial Proposal section completion, placeholder check, and human approval |
| **Administrative & Approvals** | `10%` | Cover/Executive/Team/Experience completion and overall section approval ratio |

> **Transparency Disclaimer:** Readiness score measures internal documentation, compliance evidence, and requirement coverage completeness. It does not represent the probability of winning a grant or contract.

---

## Security, RBAC & Anti-Hallucination Guardrails

- **Organization-Level Isolation:** Every private API endpoint resolves `X-Organization-ID` against `OrganizationMembership` and filters all querysets by `organization`, returning `403 Forbidden` on cross-organization access attempts.
- **7 Backend-Enforced Roles:** `Owner`, `Admin`, `Proposal Manager`, `Technical Lead`, `Finance Officer`, `Compliance Officer`, `Viewer`.
- **Evidence-Required Verification:** `POST /api/compliance/{id}/verify/` rejects any attempt to mark a requirement `Verified` unless supporting evidence is attached or already matched, and logs every manual change in `audit_trail`.
- **Prompt Injection Defense:** Uploaded RFP text is treated strictly as untrusted data, separated from system instructions.
- **No Fabricated Financials:** Financial Proposal generation inserts `[USER INPUT REQUIRED]` placeholders for pricing/labor rates instead of inventing numbers.

---

## Database Schema Overview

Core models across the backend apps:
- **Accounts:** `User` (UUID PK, email login)
- **Organizations:** `Organization`, `OrganizationMembership`, `OrganizationProfile`, `Certification`, `OrganizationProject`
- **Documents:** `Document`, `DocumentChunk`
- **RFPs:** `RFP`, `RFPAnalysis`, `Requirement`
- **Compliance:** `Evidence`, `ComplianceAssessment`
- **Proposals:** `Proposal`, `ProposalSection` (15 standard sections), `ProposalVersion`, `ProposalReview`
- **Collaboration:** `Task`, `Comment`, `ActivityLog`, `Deadline`, `Notification`
- **AI Engine:** `AIExecutionLog`

---

## REST API Reference

Full interactive OpenAPI/Swagger documentation is available at `/api/docs/`.

- **Auth:** `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/refresh/`, `POST /api/auth/logout/`, `GET|PATCH /api/auth/me/`
- **Organizations:** `GET|POST /api/organizations/`, `GET|PATCH /api/organizations/profile/`, `GET|POST /api/organizations/members/`, `PATCH /api/organizations/members/{id}/`, CRUD `/api/organizations/certifications/`, CRUD `/api/organizations/projects/`
- **Documents:** `POST /api/documents/upload/`, `GET /api/documents/`, `GET /api/documents/{id}/status/`, `GET /api/documents/{id}/chunks/`, `POST /api/documents/{id}/reprocess/`
- **RFPs & Requirements:** `GET|POST /api/rfps/`, `POST /api/rfps/{id}/analyze/`, `GET /api/rfps/{id}/requirements/`, `GET /api/rfps/requirements/`
- **Compliance:** `GET /api/compliance/`, `POST /api/compliance/run/{rfp_id}/`, `POST /api/compliance/{id}/verify/`, `POST /api/compliance/{id}/evidence/`
- **Proposals & Exports:** `GET|POST /api/proposals/`, `POST /api/proposals/{id}/generate/`, `GET|PATCH /api/proposals/{id}/sections/`, `POST /api/proposals/{id}/save-version/`, `GET|POST /api/proposals/{id}/readiness/`, `GET /api/proposals/{id}/export/?format=pdf|docx&report_type=proposal|rfp_analysis|compliance|readiness|checklist|submission_checklist`
- **Collaboration & Analytics:** `GET /api/dashboard/`, CRUD `/api/tasks/`, `POST /api/tasks/{id}/assign/`, CRUD `/api/comments/`, CRUD `/api/deadlines/`, `GET /api/activities/`, `GET /api/ai/logs/`
- **Demo:** `POST /api/demo/enter/`, `POST /api/demo/load/`

---

## Frontend Pages & Routes

1. `/` — Public Landing Page (Hero, Preview, Problem/Solution, Features, How It Works, Trust, FAQ)
2. `/auth` — Sign In, Create Account & One-Click Hackathon Demo Workspace
3. `/onboarding` — Organization Setup & Demo Loader
4. `/app/dashboard` — Main Analytics Dashboard (KPIs, Compliance Chart, Tasks, Deadlines, Activity)
5. `/app/organization` — Organization Profile, Certifications & Projects
6. `/app/documents` — Document Library, Upload & Extracted Text Inspector
7. `/app/rfps` — RFP Workspace & Multi-Agent Analysis
8. `/app/requirements` — Interactive Requirement Explorer (search & filters)
9. `/app/compliance` — Compliance & Gap Analysis Dashboard + Manual Verification
10. `/app/proposals` — Proposal Workspace
11. `/app/proposals/:id` — 15-Section Proposal Editor with RAG Citations & PDF/DOCX Export
12. `/app/readiness` — Deterministic Readiness Evaluation & Category Breakdown
13. `/app/team` — Team Members, RBAC Roles & AI Agent Execution Logs
14. `/app/tasks` — Task Management
15. `/app/deadlines` — Deadline Calendar & Submission Tracker
16. `/app/exports` — Reports & Exports Center (6 report types × PDF/DOCX)
17. `/app/settings` — User Profile, Dark/Light Theme Toggle & AI Engine Status

---

## Local Development Setup

### 1. Environment Variables
Copy `.env.example` to `.env` in the repository root:
```env
DJANGO_SECRET_KEY=change-me-to-a-secure-random-string
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
VITE_API_BASE_URL=http://127.0.0.1:8000/api
AI_PROVIDER=gemini
GEMINI_API_KEY=
```
*(Leave `DATABASE_URL` unset to use SQLite locally, or set a PostgreSQL URL. If no LLM API key is provided, GrantFlow AI runs in deterministic Demo Mode.)*

### 2. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://127.0.0.1:5173/ in your browser.

---

## Deployment (Vercel + Render + Neon + Docker)

- **Backend (Render):** Blueprint configured in `render.yaml` (`rootDir: backend`, build: `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`, start: `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 3`).
- **Frontend (Vercel):** Set Root Directory to `frontend`, Framework Preset to `Vite`, and `VITE_API_BASE_URL` to your Render `/api` URL. SPA routing is configured in `frontend/vercel.json`.
- **Docker Compose:** Run `docker compose up --build` to launch PostgreSQL, Redis, Django/Gunicorn, and Nginx/React.

---

## Testing & Verification

### Backend End-to-End Tests (`pytest`)
```bash
cd backend
pytest -v
```
Verified test cases in `backend/tests/test_end_to_end.py`:
- `test_full_grantflow_workflow`: Registration, JWT auth, cross-organization `403` isolation, document upload & chunking, RFP multi-agent analysis, compliance verification enforcement, 15-section proposal generation, deterministic readiness scoring, and validated PDF/DOCX exports.
- `test_one_click_demo_workspace`: Sandboxed demo workspace creation and dashboard analytics.

### Frontend Checks
```bash
cd frontend
npm run lint   # tsc --noEmit
npm run build  # vite build
```

---

## Hackathon Demo Walkthrough

1. Open https://grantflow-ai-ten.vercel.app/ and click **Launch Demo Workspace**.
2. Review the **Dashboard** KPIs, compliance breakdown chart, priority tasks, and upcoming deadlines.
3. Inspect **Organization Profile** (`Nexus Civic Systems [Demo Workspace]`) and **Document Library**.
4. Open **RFP Workspace** and **Requirement Explorer** to inspect page-cited requirements.
5. Open **Compliance & Gaps** to inspect matched evidence and verify a missing requirement.
6. Open **Proposal Workspace → Open Editor** to edit any of the 15 sections, review RAG citations, approve sections, and export **PDF** or **DOCX**.
7. Open **Readiness Evaluation** to inspect the deterministic `0–100` score, critical issues, and recommendations.
