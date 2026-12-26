from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.organizations.models import OrganizationMembership
from apps.organizations.permissions import RoleBasedOrgPermission, get_active_membership
from apps.rfps.models import RFP
from apps.ai_engine.orchestrator import run_compliance_workflow
from .models import ComplianceAssessment, Evidence
from .serializers import ComplianceAssessmentSerializer, EvidenceSerializer


class ComplianceAssessmentViewSet(viewsets.ModelViewSet):
    serializer_class = ComplianceAssessmentSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.COMPLIANCE_OFFICER,
    }
    filterset_fields = ["rfp", "status", "requirement__category"]
    search_fields = ["requirement__req_code", "requirement__description", "explanation", "evidence_document_name"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return ComplianceAssessment.objects.filter(
            organization=membership.organization
        ).select_related("requirement", "rfp").prefetch_related("evidences")

    @action(detail=False, methods=["post"], url_path="run/(?P<rfp_id>[^/.]+)")
    def run_analysis(self, request, rfp_id=None):
        rfp = RFP.objects.filter(id=rfp_id, organization=request.organization).first()
        if not rfp:
            return Response({"detail": "RFP not found."}, status=status.HTTP_404_NOT_FOUND)
        result = run_compliance_workflow(rfp, user=request.user)
        assessments = self.get_queryset().filter(rfp=rfp)
        return Response({
            "execution": result,
            "assessments": ComplianceAssessmentSerializer(assessments, many=True).data,
        })

    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        assessment = self.get_object()
        new_status = request.data.get("status")
        note = request.data.get("note", "")
        if new_status not in ComplianceAssessment.Status.values:
            return Response({"detail": "Invalid compliance status."}, status=status.HTTP_400_BAD_REQUEST)

        # Enforce: Cannot become Verified without supporting evidence
        has_evidence = (
            assessment.evidences.exists()
            or bool(assessment.evidence_excerpt.strip())
            or bool(request.data.get("evidence_excerpt", "").strip())
        )
        if new_status == ComplianceAssessment.Status.VERIFIED and not has_evidence:
            return Response(
                {"detail": "A requirement cannot be marked Verified without supporting evidence."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if request.data.get("evidence_excerpt"):
            ev = Evidence.objects.create(
                organization=request.organization,
                source_type=request.data.get("source_type", Evidence.SourceType.DOCUMENT),
                source_title=request.data.get("evidence_document_name", "Manual Supporting Evidence"),
                page_number=request.data.get("evidence_page_number"),
                excerpt=request.data["evidence_excerpt"],
            )
            assessment.evidences.add(ev)
            assessment.evidence_document_name = ev.source_title
            assessment.evidence_page_number = ev.page_number
            assessment.evidence_excerpt = ev.excerpt

        old_status = assessment.status
        assessment.status = new_status
        assessment.verified_by = request.user
        assessment.verified_at = timezone.now()
        trail = list(assessment.audit_trail or [])
        trail.append({
            "timestamp": timezone.now().isoformat(),
            "user_email": request.user.email,
            "old_status": old_status,
            "new_status": new_status,
            "note": note,
        })
        assessment.audit_trail = trail
        assessment.save()
        return Response(ComplianceAssessmentSerializer(assessment).data)

    @action(detail=True, methods=["post"])
    def evidence(self, request, pk=None):
        assessment = self.get_object()
        serializer = EvidenceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ev = serializer.save(organization=request.organization)
        assessment.evidences.add(ev)
        if not assessment.evidence_excerpt:
            assessment.evidence_document_name = ev.source_title
            assessment.evidence_page_number = ev.page_number
            assessment.evidence_excerpt = ev.excerpt
            assessment.save(update_fields=["evidence_document_name", "evidence_page_number", "evidence_excerpt", "updated_at"])
        return Response(ComplianceAssessmentSerializer(assessment).data, status=status.HTTP_201_CREATED)
