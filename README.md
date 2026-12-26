# GrantFlow AI

**From Complex RFPs to Submission-Ready Proposals, Powered by AI.**

GrantFlow AI is a full-stack, enterprise-grade AI Grant & RFP Response Automation Platform. It helps startups, NGOs, research organizations, consultancies, and government contractors analyze complex RFP documents, assess eligibility, identify compliance gaps against their knowledge base, generate evidence-grounded 15-section proposals, and evaluate submission readiness with transparent, deterministic scoring.

---

## Core Architecture

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts, Framer Motion, TanStack Query, React Router v6
- **Backend**: Python, Django 5, Django REST Framework, SimpleJWT, drf-spectacular (OpenAPI/Swagger), Celery
- **AI & RAG Engine**:
  - Configurable LLM provider abstraction (`GeminiLLMProvider` via `google-genai`, `OpenAICompatibleProvider`, and deterministic grounded **Demo Mode** when no API key is configured)
  - LangGraph multi-agent orchestration (`StateGraph`)
  - Document Intelligence (`PyMuPDF`, `python-docx`, table extraction, scanned PDF detection, overlapping page-preserving chunking, vector similarity RAG)
- **Exports**: Validated PDF (`reportlab`) and DOCX (`python-docx`) generation for proposals, RFP analyses, compliance gap reports, readiness reports, and checklists.

## Multi-Agent AI Pipeline

1. **Document Intelligence Agent**: Extracts general RFP metadata, scope, budget, and objectives strictly from untrusted document text.
2. **Requirement Analysis Agent**: Extracts and classifies mandatory/optional requirements across Eligibility, Technical, Administrative, Financial, and Other categories with page citations.
3. **Compliance Analysis Agent**: Cross-checks requirements against `OrganizationProfile`, `Certification`, `OrganizationProject`, and `DocumentChunk` RAG results. Enforces that no requirement is marked `Verified` without supporting evidence.
4. **Proposal Generation Agent**: Drafts 15 structured proposal sections grounded in RFP context and verified organization data, flagging missing data with `"Information required. Please provide supporting evidence."`
5. **Proposal Evaluation Agent**: Computes a documented deterministic `0–100` readiness score weighted across Requirement Coverage (25%), Compliance Evidence (30%), Technical Completeness (20%), Financial Completeness (15%), and Administrative Approvals (10%).
6. **Workflow Management Agent**: Automatically creates high-priority tasks for missing mandatory evidence.

---

## Local Development Setup

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```

API Documentation (Swagger UI): `http://localhost:8000/api/docs/`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: `http://localhost:5173`

### 3. Environment Variables

Copy `.env.example` to `.env` at the repository root and configure as needed:

- `DJANGO_SECRET_KEY`: Secret key for Django
- `DATABASE_URL`: PostgreSQL connection string (leave unset to use SQLite in local development)
- `AI_PROVIDER`: `gemini` or `openai_compatible`
- `GEMINI_API_KEY`: Google Gemini API key (if unset, GrantFlow AI runs in clearly labeled deterministic Demo Mode)
- `CORS_ALLOWED_ORIGINS`: Comma-separated allowed frontend origins

---

## Running Tests

```bash
cd backend
pytest -v
```

```bash
cd frontend
npm run lint
npm run build
```

---

## Hackathon Demo Walkthrough

1. Open `http://localhost:5173` and click **Launch Demo Workspace** (or **One-Click Hackathon Demo Workspace** on `/auth`).
2. Inspect the **Dashboard** metrics, compliance breakdown chart, priority tasks, and upcoming deadlines.
3. Review **Organization Profile** (certifications, past projects, capabilities) and **Document Library** (capability statement + sample RFP).
4. Open **RFP Workspace** and **Requirement Explorer** to inspect page-cited requirements.
5. Open **Compliance & Gaps** to inspect matched evidence and verify a missing requirement with supporting evidence.
6. Open **Proposal Workspace → Open Editor** to edit any of the 15 sections, inspect RAG citations, approve sections, and export **PDF** or **DOCX**.
7. Open **Readiness Evaluation** to review the deterministic `0–100` score, methodology, critical issues, and recommendations.
