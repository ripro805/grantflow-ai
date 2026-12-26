from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import (
    Certification,
    Organization,
    OrganizationMembership,
    OrganizationProfile,
    OrganizationProject,
)
from .permissions import IsOrgMember, RoleBasedOrgPermission, get_active_membership
from .serializers import (
    CertificationSerializer,
    OrganizationMemberSerializer,
    OrganizationMembershipSummarySerializer,
    OrganizationProfileSerializer,
    OrganizationProjectSerializer,
    OrganizationSerializer,
)

User = get_user_model()


class OrganizationListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        memberships = OrganizationMembership.objects.filter(
            user=request.user, is_active=True
        ).select_related("organization")
        return Response(OrganizationMembershipSummarySerializer(memberships, many=True).data)

    @transaction.atomic
    def post(self, request):
        serializer = OrganizationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        org = Organization.objects.create(name=serializer.validated_data["name"])
        OrganizationProfile.objects.create(organization=org)
        membership = OrganizationMembership.objects.create(
            user=request.user,
            organization=org,
            role=OrganizationMembership.Role.OWNER,
        )
        return Response(
            OrganizationMembershipSummarySerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class OrganizationProfileView(APIView):
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
    }

    def get(self, request):
        profile, _ = OrganizationProfile.objects.get_or_create(organization=request.organization)
        return Response(OrganizationProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = OrganizationProfile.objects.get_or_create(organization=request.organization)
        org_name = request.data.get("organization_name")
        if org_name and isinstance(org_name, str) and org_name.strip():
            request.organization.name = org_name.strip()
            request.organization.save(update_fields=["name", "updated_at"])
        serializer = OrganizationProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class OrganizationMemberListCreateView(APIView):
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
    }

    def get(self, request):
        members = OrganizationMembership.objects.filter(
            organization=request.organization
        ).select_related("user")
        return Response(OrganizationMemberSerializer(members, many=True).data)

    def post(self, request):
        email = request.data.get("email", "").strip().lower()
        role = request.data.get("role", OrganizationMembership.Role.VIEWER)
        if not email:
            return Response({"detail": "Email is required."}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(email=email).first()
        if not user:
            return Response(
                {"detail": "No registered user found with this email."},
                status=status.HTTP_404_NOT_FOUND,
            )
        membership, created = OrganizationMembership.objects.get_or_create(
            user=user,
            organization=request.organization,
            defaults={"role": role, "is_active": True},
        )
        if not created:
            membership.role = role
            membership.is_active = True
            membership.save(update_fields=["role", "is_active"])
        return Response(
            OrganizationMemberSerializer(membership).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class OrganizationMemberDetailView(APIView):
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
    }

    def patch(self, request, member_id):
        membership = OrganizationMembership.objects.filter(
            id=member_id, organization=request.organization
        ).first()
        if not membership:
            return Response({"detail": "Member not found."}, status=status.HTTP_404_NOT_FOUND)
        role = request.data.get("role")
        if role and role in OrganizationMembership.Role.values:
            membership.role = role
        if "is_active" in request.data:
            membership.is_active = bool(request.data["is_active"])
        membership.save()
        return Response(OrganizationMemberSerializer(membership).data)


class CertificationViewSet(viewsets.ModelViewSet):
    serializer_class = CertificationSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.COMPLIANCE_OFFICER,
    }

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Certification.objects.filter(organization=membership.organization)

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization)


class OrganizationProjectViewSet(viewsets.ModelViewSet):
    serializer_class = OrganizationProjectSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.TECHNICAL_LEAD,
    }

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return OrganizationProject.objects.filter(organization=membership.organization)

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization)
