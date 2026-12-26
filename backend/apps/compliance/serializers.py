from rest_framework import serializers
from apps.rfps.serializers import RequirementSerializer
from .models import ComplianceAssessment, Evidence


class EvidenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Evidence
        fields = [
            "id",
            "document",
            "source_type",
            "source_title",
            "page_number",
            "excerpt",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class ComplianceAssessmentSerializer(serializers.ModelSerializer):
    requirement_detail = RequirementSerializer(source="requirement", read_only=True)
    evidences = EvidenceSerializer(many=True, read_only=True)

    class Meta:
        model = ComplianceAssessment
        fields = [
            "id",
            "rfp",
            "requirement",
            "requirement_detail",
            "status",
            "evidences",
            "evidence_document_name",
            "evidence_page_number",
            "evidence_excerpt",
            "confidence",
            "explanation",
            "recommended_action",
            "verified_by",
            "verified_at",
            "audit_trail",
            "updated_at",
        ]
        read_only_fields = ["id", "rfp", "requirement", "verified_by", "verified_at", "audit_trail", "updated_at"]
