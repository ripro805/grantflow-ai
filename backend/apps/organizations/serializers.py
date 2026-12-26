from rest_framework import serializers
from .models import (
    Certification,
    Organization,
    OrganizationMembership,
    OrganizationProfile,
    OrganizationProject,
)


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = ["id", "name", "slug", "is_demo", "created_at", "updated_at"]
        read_only_fields = ["id", "slug", "is_demo", "created_at", "updated_at"]


class OrganizationMembershipSummarySerializer(serializers.ModelSerializer):
    organization_id = serializers.UUIDField(source="organization.id", read_only=True)
    organization_name = serializers.CharField(source="organization.name", read_only=True)
    organization_slug = serializers.CharField(source="organization.slug", read_only=True)
    is_demo = serializers.BooleanField(source="organization.is_demo", read_only=True)

    class Meta:
        model = OrganizationMembership
        fields = ["id", "organization_id", "organization_name", "organization_slug", "is_demo", "role", "joined_at"]


class OrganizationMemberSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    job_title = serializers.CharField(source="user.job_title", read_only=True)

    class Meta:
        model = OrganizationMembership
        fields = ["id", "user", "email", "full_name", "job_title", "role", "is_active", "joined_at"]
        read_only_fields = ["id", "user", "joined_at"]


class OrganizationProfileSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source="organization.name", read_only=True)

    class Meta:
        model = OrganizationProfile
        fields = [
            "id",
            "organization_name",
            "industry",
            "website",
            "description",
            "country",
            "organization_size",
            "years_of_experience",
            "core_services",
            "technical_capabilities",
            "key_team_members",
            "contact_email",
            "contact_phone",
            "address",
            "tax_id",
            "annual_revenue",
            "updated_at",
        ]
        read_only_fields = ["id", "organization_name", "updated_at"]


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certification
        fields = [
            "id",
            "name",
            "issuer",
            "certificate_number",
            "issue_date",
            "expiry_date",
            "status",
            "notes",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class OrganizationProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrganizationProject
        fields = [
            "id",
            "title",
            "client_name",
            "sector",
            "start_date",
            "end_date",
            "budget_value",
            "summary",
            "outcomes",
            "technologies",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]
