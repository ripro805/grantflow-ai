from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.ai_engine.orchestrator import generate_proposal_sections_workflow
from apps.compliance.models import ComplianceAssessment
from apps.organizations.models import OrganizationMembership
from apps.organizations.permissions import RoleBasedOrgPermission, get_active_membership
from apps.rfps.models import Requirement
from .exports import build_docx_report, build_pdf_report
from .models import Proposal, ProposalSection, ProposalVersion, STANDARD_PROPOSAL_SECTIONS
from .readiness import compute_deterministic_readiness
from .serializers import ProposalSectionSerializer, ProposalSerializer


class ProposalViewSet(viewsets.ModelViewSet):
    serializer_class = ProposalSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.TECHNICAL_LEAD,
        OrganizationMembership.Role.FINANCE_OFFICER,
    }
    filterset_fields = ["rfp", "status", "is_demo"]
    search_fields = ["title", "rfp__title"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Proposal.objects.filter(
            organization=membership.organization
        ).select_related("rfp").prefetch_related("sections", "reviews")

    def perform_create(self, serializer):
        proposal = serializer.save(organization=self.request.organization, created_by=self.request.user)
        for key, title, order in STANDARD_PROPOSAL_SECTIONS:
            ProposalSection.objects.get_or_create(
                proposal=proposal,
                section_key=key,
                defaults={"title": title, "order": order},
            )

    @action(detail=True, methods=["post"])
    def generate(self, request, pk=None):
        proposal = self.get_object()
        section_key = request.data.get("section_key")
        result = generate_proposal_sections_workflow(proposal, section_key=section_key, user=request.user)
        compute_deterministic_readiness(proposal)
        proposal.refresh_from_db()
        return Response({
            "proposal": ProposalSerializer(proposal).data,
            "execution": result,
        })

    @action(detail=True, methods=["get", "patch"], url_path="sections")
    def sections(self, request, pk=None):
        proposal = self.get_object()
        if request.method == "GET":
            secs = ProposalSection.objects.filter(proposal=proposal)
            return Response(ProposalSectionSerializer(secs, many=True).data)
        section_id = request.data.get("id")
        sec = ProposalSection.objects.filter(proposal=proposal, id=section_id).first()
        if not sec:
            return Response({"detail": "Section not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = ProposalSectionSerializer(sec, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if request.data.get("is_approved") is True:
            sec.approved_by = request.user
            sec.approved_at = timezone.now()
            sec.save(update_fields=["approved_by", "approved_at"])
        compute_deterministic_readiness(proposal)
        return Response(ProposalSectionSerializer(sec).data)

    @action(detail=True, methods=["post"], url_path="save-version")
    def save_version(self, request, pk=None):
        proposal = self.get_object()
        last = proposal.versions.first()
        next_num = (last.version_number + 1) if last else 1
        snapshot = {
            "title": proposal.title,
            "sections": [
                {"section_key": s.section_key, "title": s.title, "content": s.content, "is_approved": s.is_approved}
                for s in proposal.sections.all()
            ],
        }
        v = ProposalVersion.objects.create(
            proposal=proposal,
            version_number=next_num,
            snapshot=snapshot,
            created_by=request.user,
            note=request.data.get("note", f"Version {next_num}"),
        )
        return Response({"id": str(v.id), "version_number": v.version_number, "note": v.note}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get", "post"])
    def readiness(self, request, pk=None):
        proposal = self.get_object()
        evaluation = compute_deterministic_readiness(proposal)
        return Response(evaluation)

    @action(detail=True, methods=["get"])
    def evaluation(self, request, pk=None):
        proposal = self.get_object()
        evaluation = compute_deterministic_readiness(proposal)
        return Response(evaluation)

    @action(detail=True, methods=["get"])
    def export(self, request, pk=None):
        proposal = self.get_object()
        fmt = request.query_params.get("format", "pdf").lower()
        report_type = request.query_params.get("report_type", "proposal").lower()
        org_name = proposal.organization.name
        rfp = proposal.rfp

        sections = []
        table_rows = None
        doc_title = proposal.title

        if report_type == "proposal":
            doc_title = f"Proposal: {proposal.title}"
            for sec in proposal.sections.all():
                body = sec.content or "Information required. Please provide supporting content."
                if sec.citations:
                    cites = "\n".join(f"- [{c.get('source_type', 'Doc')}] {c.get('document_name', 'Source')} (p.{c.get('page_number', '?')}): {c.get('excerpt', '')[:120]}" for c in sec.citations)
                    body = f"{body}\n\nSupporting References:\n{cites}"
                sections.append((f"{sec.order}. {sec.title}", body))
        elif report_type == "compliance":
            doc_title = f"Compliance & Gap Analysis Report: {rfp.title}"
            assessments = ComplianceAssessment.objects.filter(rfp=rfp).select_related("requirement")
            table_rows = [["Code", "Category", "Status", "Evidence", "Recommended Action"]]
            for a in assessments:
                table_rows.append([
                    a.requirement.req_code,
                    a.requirement.category,
                    a.status,
                    a.evidence_document_name or "None",
                    a.recommended_action[:80],
                ])
            sections.append(("Summary", f"Total Requirements Assessed: {assessments.count()}"))
        elif report_type == "readiness":
            doc_title = f"Proposal Readiness Report: {proposal.title}"
            ev = compute_deterministic_readiness(proposal)
            sections.append(("Overall Readiness Score", f"{ev['overall_score']} / 100\n\n{ev['disclaimer']}"))
            sections.append(("Category Scores", "\n".join(f"- {k.replace('_', ' ').title()}: {v}%" for k, v in ev["category_scores"].items())))
            sections.append(("Critical Issues", "\n".join(f"- {i}" for i in ev["critical_issues"]) or "None"))
            sections.append(("Recommendations", "\n".join(f"- {r}" for r in ev["recommendations"])))
        elif report_type == "rfp_analysis":
            doc_title = f"RFP Analysis Report: {rfp.title}"
            analysis = getattr(rfp, "analysis", None)
            sections.append(("General Information", f"Issuing Organization: {rfp.issuing_organization}\nBudget: {rfp.estimated_budget}\nDuration: {rfp.project_duration}\nScope: {rfp.geographic_scope}"))
            sections.append(("Executive Summary", analysis.summary if analysis else "Not yet analyzed."))
        elif report_type in ("checklist", "submission_checklist"):
            doc_title = f"Submission & Requirement Checklist: {rfp.title}"
            reqs = Requirement.objects.filter(rfp=rfp)
            table_rows = [["Code", "Mandatory", "Category", "Description", "Page"]]
            for r in reqs:
                table_rows.append([r.req_code, "Yes" if r.is_mandatory else "No", r.category, r.description[:100], str(r.source_page)])
            sections.append(("Checklist Overview", f"Total Requirements: {reqs.count()}"))

        if fmt == "docx":
            content = build_docx_report(doc_title, org_name, rfp.title, sections, table_rows)
            resp = HttpResponse(content, content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document")
            resp["Content-Disposition"] = f'attachment; filename="{report_type}_{proposal.id}.docx"'
            return resp
        else:
            content = build_pdf_report(doc_title, org_name, rfp.title, sections, table_rows)
            resp = HttpResponse(content, content_type="application/pdf")
            resp["Content-Disposition"] = f'attachment; filename="{report_type}_{proposal.id}.pdf"'
            return resp
