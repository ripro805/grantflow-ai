import uuid
from django.conf import settings
from django.db import models
from apps.organizations.models import Organization
from apps.rfps.models import RFP


STANDARD_PROPOSAL_SECTIONS = [
    ("cover_page", "Cover Page", 1),
    ("executive_summary", "Executive Summary", 2),
    ("organization_overview", "Organization Overview", 3),
    ("understanding_requirements", "Understanding of Project Requirements", 4),
    ("technical_solution", "Proposed Technical Solution", 5),
    ("implementation_methodology", "Implementation Methodology", 6),
    ("project_work_plan", "Project Work Plan", 7),
    ("deliverables", "Deliverables", 8),
    ("project_timeline", "Project Timeline", 9),
    ("team_structure", "Team Structure", 10),
    ("relevant_experience", "Relevant Experience", 11),
    ("risk_management", "Risk Management", 12),
    ("quality_assurance", "Quality Assurance", 13),
    ("financial_proposal", "Financial Proposal", 14),
    ("conclusion", "Conclusion", 15),
]


class Proposal(models.Model):
    class Status(models.TextChoices):
        DRAFT = "Draft", "Draft"
        IN_REVIEW = "In Review", "In Review"
        APPROVED = "Approved", "Approved"
        SUBMISSION_READY = "Submission Ready", "Submission Ready"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfp = models.ForeignKey(RFP, on_delete=models.CASCADE, related_name="proposals")
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="proposals")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_proposals"
    )
    title = models.CharField(max_length=300)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)
    readiness_score = models.FloatField(default=0.0)
    readiness_breakdown = models.JSONField(default=dict, blank=True)
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.title


class ProposalSection(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    proposal = models.ForeignKey(Proposal, on_delete=models.CASCADE, related_name="sections")
    section_key = models.CharField(max_length=60)
    title = models.CharField(max_length=150)
    order = models.PositiveIntegerField(default=1)
    content = models.TextField(blank=True, default="")
    citations = models.JSONField(default=list, blank=True)
    needs_human_review = models.BooleanField(default=True)
    missing_info_notes = models.JSONField(default=list, blank=True)
    is_approved = models.BooleanField(default=False)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_sections"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["order"]
        unique_together = ("proposal", "section_key")

    def __str__(self):
        return f"{self.proposal.title} - {self.title}"


class ProposalVersion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    proposal = models.ForeignKey(Proposal, on_delete=models.CASCADE, related_name="versions")
    version_number = models.PositiveIntegerField(default=1)
    snapshot = models.JSONField(default=dict)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    note = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-version_number"]


class ProposalReview(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    proposal = models.ForeignKey(Proposal, on_delete=models.CASCADE, related_name="reviews")
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    overall_score = models.FloatField(default=0.0)
    category_scores = models.JSONField(default=dict, blank=True)
    methodology = models.JSONField(default=dict, blank=True)
    missing_requirements = models.JSONField(default=list, blank=True)
    critical_issues = models.JSONField(default=list, blank=True)
    recommendations = models.JSONField(default=list, blank=True)
    disclaimer = models.TextField(
        default="Readiness score measures internal documentation, compliance evidence, and requirement coverage completeness. It does not represent the probability of winning a grant or contract."
    )
    evaluated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-evaluated_at"]
