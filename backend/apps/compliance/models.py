import uuid
from django.conf import settings
from django.db import models
from apps.documents.models import Document
from apps.organizations.models import Organization
from apps.rfps.models import RFP, Requirement


class Evidence(models.Model):
    class SourceType(models.TextChoices):
        DOCUMENT = "Document", "Document"
        CERTIFICATION = "Certification", "Certification"
        PROJECT = "Project", "Project"
        PROFILE = "Organization Profile", "Organization Profile"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="evidences")
    document = models.ForeignKey(Document, on_delete=models.SET_NULL, null=True, blank=True, related_name="evidences")
    source_type = models.CharField(max_length=40, choices=SourceType.choices, default=SourceType.DOCUMENT)
    source_title = models.CharField(max_length=255)
    page_number = models.PositiveIntegerField(null=True, blank=True)
    excerpt = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.source_type}: {self.source_title}"


class ComplianceAssessment(models.Model):
    class Status(models.TextChoices):
        VERIFIED = "Verified", "Verified"
        PARTIALLY_VERIFIED = "Partially Verified", "Partially Verified"
        MISSING = "Missing", "Missing"
        NEEDS_REVIEW = "Needs Review", "Needs Review"
        NOT_APPLICABLE = "Not Applicable", "Not Applicable"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfp = models.ForeignKey(RFP, on_delete=models.CASCADE, related_name="compliance_assessments")
    requirement = models.OneToOneField(Requirement, on_delete=models.CASCADE, related_name="compliance")
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="compliance_assessments")
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.MISSING)
    evidences = models.ManyToManyField(Evidence, blank=True, related_name="assessments")
    evidence_document_name = models.CharField(max_length=255, blank=True, default="")
    evidence_page_number = models.PositiveIntegerField(null=True, blank=True)
    evidence_excerpt = models.TextField(blank=True, default="")
    confidence = models.FloatField(default=0.0)
    explanation = models.TextField(blank=True, default="")
    recommended_action = models.TextField(blank=True, default="")
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="verified_compliance"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    audit_trail = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["requirement__req_code"]
        indexes = [
            models.Index(fields=["rfp", "status"]),
            models.Index(fields=["organization", "status"]),
        ]

    def __str__(self):
        return f"{self.requirement.req_code} -> {self.status}"
