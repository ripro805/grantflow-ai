import math
import re
from apps.documents.models import Document, DocumentChunk
from apps.documents.processor import generate_embedding
from apps.organizations.models import Certification, Organization, OrganizationProfile, OrganizationProject


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (na * nb)


def _keyword_overlap(query: str, text: str) -> float:
    q_tokens = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
    if not q_tokens:
        return 0.0
    t_tokens = set(re.findall(r"[a-z0-9]{3,}", text.lower()))
    return len(q_tokens & t_tokens) / len(q_tokens)


def retrieve_relevant_chunks(
    organization: Organization,
    query_text: str,
    exclude_document_id=None,
    only_document_id=None,
    top_k: int = 5,
) -> list[dict]:
    """Retrieve semantically relevant document chunks with metadata and page numbers."""
    qs = DocumentChunk.objects.filter(organization=organization).select_related("document")
    if only_document_id:
        qs = qs.filter(document_id=only_document_id)
    if exclude_document_id:
        qs = qs.exclude(document_id=exclude_document_id)

    chunks = list(qs[:400])
    if not chunks:
        return []

    q_emb = generate_embedding(query_text)
    scored = []
    for ch in chunks:
        sim = _cosine_similarity(q_emb, ch.embedding or [])
        kw = _keyword_overlap(query_text, ch.content)
        score = (sim * 0.65) + (kw * 0.35)
        if score > 0.05:
            scored.append((score, ch))

    scored.sort(key=lambda x: x[0], reverse=True)
    results = []
    for score, ch in scored[:top_k]:
        results.append({
            "document_id": str(ch.document_id),
            "document_name": ch.document.title,
            "category": ch.document.category,
            "page_number": ch.page_number,
            "excerpt": ch.content[:450],
            "source_type": "Document",
            "score": round(score, 3),
        })
    return results


def get_organization_knowledge_context(organization: Organization) -> dict:
    """Gather verified structured organization knowledge for RAG & compliance."""
    profile = OrganizationProfile.objects.filter(organization=organization).first()
    certs = list(Certification.objects.filter(organization=organization))
    projects = list(OrganizationProject.objects.filter(organization=organization))
    docs = list(Document.objects.filter(organization=organization, status=Document.Status.COMPLETED).exclude(category=Document.Category.RFP))

    return {
        "organization_name": organization.name,
        "profile": {
            "industry": profile.industry if profile else "",
            "country": profile.country if profile else "",
            "organization_size": profile.organization_size if profile else "",
            "years_of_experience": profile.years_of_experience if profile else 0,
            "description": profile.description if profile else "",
            "core_services": profile.core_services if profile else [],
            "technical_capabilities": profile.technical_capabilities if profile else [],
            "key_team_members": profile.key_team_members if profile else [],
            "annual_revenue": profile.annual_revenue if profile else "",
        },
        "certifications": [
            {
                "name": c.name,
                "issuer": c.issuer,
                "certificate_number": c.certificate_number,
                "status": c.status,
            }
            for c in certs
        ],
        "projects": [
            {
                "title": p.title,
                "client_name": p.client_name,
                "sector": p.sector,
                "budget_value": p.budget_value,
                "summary": p.summary,
                "outcomes": p.outcomes,
                "technologies": p.technologies,
            }
            for p in projects
        ],
        "supporting_documents": [{"id": str(d.id), "title": d.title, "category": d.category} for d in docs],
    }
