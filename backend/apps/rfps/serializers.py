from rest_framework import serializers
from .models import RFP, RFPAnalysis, Requirement


class RequirementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Requirement
        fields = [
            "id",
            "rfp",
            "req_code",
            "description",
            "category",
            "priority",
            "is_mandatory",
            "source_page",
            "source_text",
            "extraction_confidence",
            "verification_status",
            "created_at",
        ]
        read_only_fields = ["id", "rfp", "created_at"]


class RFPAnalysisSerializer(serializers.ModelSerializer):
    class Meta:
        model = RFPAnalysis
        fields = [
            "id",
            "summary",
            "objectives",
            "general_info",
            "key_dates",
            "evaluation_criteria",
            "conflicts_detected",
            "ai_mode",
            "analyzed_at",
        ]


class RFPSerializer(serializers.ModelSerializer):
    analysis = RFPAnalysisSerializer(read_only=True)
    requirement_count = serializers.SerializerMethodField()
    document_title = serializers.CharField(source="document.title", read_only=True, default=None)

    class Meta:
        model = RFP
        fields = [
            "id",
            "document",
            "document_title",
            "title",
            "issuing_organization",
            "reference_number",
            "status",
            "submission_deadline",
            "estimated_budget",
            "project_duration",
            "geographic_scope",
            "contact_info",
            "is_demo",
            "analysis",
            "requirement_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_demo", "created_at", "updated_at"]

    def get_requirement_count(self, obj):
        return obj.requirements.count()
