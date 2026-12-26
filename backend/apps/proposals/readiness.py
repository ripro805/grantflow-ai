from apps.compliance.models import ComplianceAssessment
from apps.rfps.models import Requirement
from .models import Proposal, ProposalReview, ProposalSection


DEFAULT_WEIGHTS = {
    "requirement_coverage": 0.25,
    "compliance_evidence": 0.30,
    "technical_completeness": 0.20,
    "financial_completeness": 0.15,
    "administrative_approval": 0.10,
}


def compute_deterministic_readiness(proposal: Proposal, weights: dict | None = None) -> dict:
    """
    Documented deterministic readiness scoring algorithm (0-100).
    Does not use arbitrary LLM-generated numbers.
    """
    w = weights or DEFAULT_WEIGHTS
    rfp = proposal.rfp
    requirements = list(Requirement.objects.filter(rfp=rfp))
    assessments = list(ComplianceAssessment.objects.filter(rfp=rfp))
    sections = list(ProposalSection.objects.filter(proposal=proposal))

    # 1. Compliance & Evidence Score (0-100)
    applicable = [a for a in assessments if a.status != ComplianceAssessment.Status.NOT_APPLICABLE]
    if applicable:
        status_points = {
            ComplianceAssessment.Status.VERIFIED: 1.0,
            ComplianceAssessment.Status.PARTIALLY_VERIFIED: 0.5,
            ComplianceAssessment.Status.NEEDS_REVIEW: 0.25,
            ComplianceAssessment.Status.MISSING: 0.0,
        }
        comp_score = (sum(status_points.get(a.status, 0.0) for a in applicable) / len(applicable)) * 100.0
    elif requirements:
        comp_score = 0.0
    else:
        comp_score = 50.0  # No requirements extracted yet

    # 2. Requirement Coverage Score (0-100)
    # Based on non-empty proposal sections and requirement verification/coverage
    non_empty_sections = [s for s in sections if len(s.content.strip()) >= 80]
    section_ratio = (len(non_empty_sections) / 15.0) if sections else 0.0
    if requirements:
        addressed_reqs = sum(
            1 for a in assessments if a.status in (ComplianceAssessment.Status.VERIFIED, ComplianceAssessment.Status.PARTIALLY_VERIFIED)
        )
        req_ratio = addressed_reqs / len(requirements)
        req_coverage_score = ((req_ratio * 0.6) + (min(section_ratio, 1.0) * 0.4)) * 100.0
    else:
        req_coverage_score = min(section_ratio, 1.0) * 100.0

    # 3. Technical Completeness Score (0-100)
    tech_keys = {"understanding_requirements", "technical_solution", "implementation_methodology", "project_work_plan", "deliverables", "project_timeline", "quality_assurance", "risk_management"}
    tech_sections = [s for s in sections if s.section_key in tech_keys]
    if tech_sections:
        tech_points = 0.0
        for s in tech_sections:
            txt = s.content.strip()
            if len(txt) >= 120:
                penalty = 0.2 if "Information required" in txt else 0.0
                tech_points += max(0.2, 1.0 - penalty)
        tech_score = (tech_points / len(tech_keys)) * 100.0
    else:
        tech_score = 0.0

    # 4. Financial Section Completeness (0-100)
    fin_sec = next((s for s in sections if s.section_key == "financial_proposal"), None)
    if fin_sec and len(fin_sec.content.strip()) >= 80:
        has_placeholder = "USER INPUT REQUIRED" in fin_sec.content.upper() or "Information required" in fin_sec.content
        if fin_sec.is_approved and not has_placeholder:
            fin_score = 100.0
        elif not has_placeholder:
            fin_score = 80.0
        else:
            fin_score = 45.0
    else:
        fin_score = 0.0

    # 5. Administrative & Approval Completeness (0-100)
    admin_keys = {"cover_page", "executive_summary", "organization_overview", "team_structure", "relevant_experience", "conclusion"}
    admin_sections = [s for s in sections if s.section_key in admin_keys]
    if sections:
        filled_admin = sum(1 for s in admin_sections if len(s.content.strip()) >= 50)
        approved_count = sum(1 for s in sections if s.is_approved)
        admin_score = ((filled_admin / len(admin_keys)) * 0.6 + (approved_count / len(sections)) * 0.4) * 100.0
    else:
        admin_score = 0.0

    overall = (
        req_coverage_score * w["requirement_coverage"]
        + comp_score * w["compliance_evidence"]
        + tech_score * w["technical_completeness"]
        + fin_score * w["financial_completeness"]
        + admin_score * w["administrative_approval"]
    )
    overall = round(min(max(overall, 0.0), 100.0), 1)

    missing_reqs = [
        {"req_code": a.requirement.req_code, "description": a.requirement.description, "category": a.requirement.category}
        for a in assessments
        if a.status == ComplianceAssessment.Status.MISSING
    ]

    critical_issues = []
    if not requirements:
        critical_issues.append("No RFP requirements have been extracted yet. Run RFP Analysis.")
    mandatory_missing = [
        a.requirement.req_code for a in assessments
        if a.requirement.is_mandatory and a.status == ComplianceAssessment.Status.MISSING
    ]
    if mandatory_missing:
        critical_issues.append(f"{len(mandatory_missing)} mandatory requirement(s) are missing evidence: {', '.join(mandatory_missing[:5])}.")
    if fin_score < 60:
        critical_issues.append("Financial Proposal contains unverified placeholders or is incomplete.")
    unapproved_count = sum(1 for s in sections if not s.is_approved)
    if unapproved_count > 0:
        critical_issues.append(f"{unapproved_count} proposal section(s) still require human review and approval.")

    recommendations = []
    if missing_reqs:
        recommendations.append("Upload supporting documents or certificates for missing compliance requirements.")
    if fin_score < 100:
        recommendations.append("Finalize pricing tables and budget figures in the Financial Proposal section and mark it approved.")
    if tech_score < 85:
        recommendations.append("Review technical sections flagged for human review and add project-specific architecture details.")
    if not recommendations:
        recommendations.append("Perform final executive sign-off and export the submission package.")

    category_scores = {
        "requirement_coverage": round(req_coverage_score, 1),
        "compliance_evidence": round(comp_score, 1),
        "technical_completeness": round(tech_score, 1),
        "financial_completeness": round(fin_score, 1),
        "administrative_approval": round(admin_score, 1),
    }

    methodology = {
        "formula": "Weighted sum of deterministic sub-scores across 5 dimensions (0-100).",
        "weights": w,
        "note": "Scores are computed deterministically from database records, compliance evidence, and section completion/approval states.",
    }

    proposal.readiness_score = overall
    proposal.readiness_breakdown = category_scores
    proposal.save(update_fields=["readiness_score", "readiness_breakdown", "updated_at"])

    review = ProposalReview.objects.create(
        proposal=proposal,
        overall_score=overall,
        category_scores=category_scores,
        methodology=methodology,
        missing_requirements=missing_reqs,
        critical_issues=critical_issues,
        recommendations=recommendations,
    )

    return {
        "overall_score": overall,
        "category_scores": category_scores,
        "methodology": methodology,
        "missing_requirements": missing_reqs,
        "critical_issues": critical_issues,
        "recommendations": recommendations,
        "disclaimer": review.disclaimer,
        "evaluated_at": review.evaluated_at.isoformat(),
    }
