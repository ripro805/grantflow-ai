from rest_framework import serializers
from .models import Proposal, ProposalReview, ProposalSection, ProposalVersion


class ProposalSectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProposalSection
        fields = [
            "id",
            "proposal",
            "section_key",
            "title",
            "order",
            "content",
            "citations",
            "needs_human_review",
            "missing_info_notes",
            "is_approved",
            "approved_by",
            "approved_at",
            "updated_at",
        ]
        read_only_fields = ["id", "proposal", "section_key", "approved_by", "approved_at", "updated_at"]


class ProposalVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProposalVersion
        fields = ["id", "version_number", "note", "created_at"]


class ProposalReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProposalReview
        fields = [
            "id",
            "overall_score",
            "category_scores",
            "methodology",
            "missing_requirements",
            "critical_issues",
            "recommendations",
            "disclaimer",
            "evaluated_at",
        ]


class ProposalSerializer(serializers.ModelSerializer):
    sections = ProposalSectionSerializer(many=True, read_only=True)
    rfp_title = serializers.CharField(source="rfp.title", read_only=True)
    latest_review = serializers.SerializerMethodField()

    class Meta:
        model = Proposal
        fields = [
            "id",
            "rfp",
            "rfp_title",
            "title",
            "status",
            "readiness_score",
            "readiness_breakdown",
            "is_demo",
            "sections",
            "latest_review",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "readiness_score", "readiness_breakdown", "is_demo", "created_at", "updated_at"]

    def get_latest_review(self, obj):
        review = obj.reviews.first()
        return ProposalReviewSerializer(review).data if review else None
