import uuid
from django.conf import settings
from django.db import models
from apps.documents.models import Document
from apps.organizations.models import Organization


class RFP(models.Model):
    class Status(models.TextChoices):
        DRAFT = "Draft", "Draft"
        ANALYZING = "Analyzing", "Analyzing"
        ANALYZED = "Analyzed", "Analyzed"
        IN_PROGRESS = "In Progress", "In Progress"
        READY = "Ready", "Ready"
        ARCHIVED = "Archived", "Archived"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="rfps")
    document = models.ForeignKey(Document, on_delete=models.SET_NULL, null=True, blank=True, related_name="rfps")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_rfps"
    )
    title = models.CharField(max_length=300)
    issuing_organization = models.CharField(max_length=255, blank=True, default="Not Specified")
    reference_number = models.CharField(max_length=120, blank=True, default="Not Specified")
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)
    submission_deadline = models.DateTimeField(null=True, blank=True)
    estimated_budget = models.CharField(max_length=150, blank=True, default="Not Specified")
    project_duration = models.CharField(max_length=150, blank=True, default="Not Specified")
    geographic_scope = models.CharField(max_length=200, blank=True, default="Not Specified")
    contact_info = models.TextField(blank=True, default="Not Specified")
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "status"]),
        ]

    def __str__(self):
        return self.title


class RFPAnalysis(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfp = models.OneToOneField(RFP, on_delete=models.CASCADE, related_name="analysis")
    summary = models.TextField(blank=True, default="")
    objectives = models.JSONField(default=list, blank=True)
    general_info = models.JSONField(default=dict, blank=True)
    key_dates = models.JSONField(default=list, blank=True)
    evaluation_criteria = models.JSONField(default=list, blank=True)
    conflicts_detected = models.JSONField(default=list, blank=True)
    ai_mode = models.CharField(max_length=40, default="demo")
    analyzed_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Analysis: {self.rfp.title}"


class Requirement(models.Model):
    class Category(models.TextChoices):
        ELIGIBILITY = "Eligibility", "Eligibility"
        TECHNICAL = "Technical", "Technical"
        ADMINISTRATIVE = "Administrative", "Administrative"
        FINANCIAL = "Financial", "Financial"
        OTHER = "Other", "Other"

    class Priority(models.TextChoices):
        HIGH = "High", "High"
        MEDIUM = "Medium", "Medium"
        LOW = "Low", "Low"

    class VerificationStatus(models.TextChoices):
        PENDING = "Pending", "Pending"
        VERIFIED = "Verified", "Verified"
        FLAGGED = "Flagged", "Flagged"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    rfp = models.ForeignKey(RFP, on_delete=models.CASCADE, related_name="requirements")
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="requirements")
    req_code = models.CharField(max_length=30)
    description = models.TextField()
    category = models.CharField(max_length=30, choices=Category.choices, default=Category.OTHER)
    priority = models.CharField(max_length=20, choices=Priority.choices, default=Priority.MEDIUM)
    is_mandatory = models.BooleanField(default=True)
    source_page = models.PositiveIntegerField(default=1)
    source_text = models.TextField(blank=True, default="")
    extraction_confidence = models.FloatField(default=0.85)
    verification_status = models.CharField(
        max_length=20, choices=VerificationStatus.choices, default=VerificationStatus.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["req_code"]
        indexes = [
            models.Index(fields=["rfp", "category"]),
            models.Index(fields=["organization", "is_mandatory"]),
        ]

    def __str__(self):
        return f"{self.req_code}: {self.description[:50]}"
