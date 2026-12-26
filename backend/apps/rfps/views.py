from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.organizations.models import OrganizationMembership
from apps.organizations.permissions import RoleBasedOrgPermission, get_active_membership
from apps.ai_engine.orchestrator import run_rfp_analysis_workflow
from .models import RFP, Requirement
from .serializers import RFPSerializer, RequirementSerializer


class RFPViewSet(viewsets.ModelViewSet):
    serializer_class = RFPSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.TECHNICAL_LEAD,
    }
    filterset_fields = ["status", "is_demo"]
    search_fields = ["title", "issuing_organization", "reference_number"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return RFP.objects.filter(organization=membership.organization).select_related("analysis", "document")

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization, created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def analyze(self, request, pk=None):
        rfp = self.get_object()
        result = run_rfp_analysis_workflow(rfp, user=request.user)
        rfp.refresh_from_db()
        return Response(
            {
                "rfp": RFPSerializer(rfp).data,
                "execution": result,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["get"])
    def requirements(self, request, pk=None):
        rfp = self.get_object()
        qs = Requirement.objects.filter(rfp=rfp)
        category = request.query_params.get("category")
        priority = request.query_params.get("priority")
        mandatory = request.query_params.get("is_mandatory")
        search = request.query_params.get("search")
        if category:
            qs = qs.filter(category=category)
        if priority:
            qs = qs.filter(priority=priority)
        if mandatory in ("true", "false"):
            qs = qs.filter(is_mandatory=(mandatory == "true"))
        if search:
            qs = qs.filter(description__icontains=search) | qs.filter(req_code__icontains=search)
        return Response(RequirementSerializer(qs, many=True).data)


class RequirementViewSet(viewsets.ModelViewSet):
    serializer_class = RequirementSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.COMPLIANCE_OFFICER,
    }
    filterset_fields = ["rfp", "category", "priority", "is_mandatory", "verification_status"]
    search_fields = ["req_code", "description", "source_text"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Requirement.objects.filter(organization=membership.organization)
