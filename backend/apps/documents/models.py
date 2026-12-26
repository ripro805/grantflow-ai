import uuid
from django.conf import settings
from django.db import models
from apps.organizations.models import Organization


def document_upload_path(instance, filename):
    return f"org_{instance.organization_id}/documents/{instance.id}_{filename}"


class Document(models.Model):
    class Category(models.TextChoices):
        RFP = "RFP", "RFP"
        GRANT_GUIDELINES = "Grant Guidelines", "Grant Guidelines"
        COMPANY_PROFILE = "Company Profile", "Company Profile"
        CERTIFICATE = "Certificate", "Certificate"
        FINANCIAL_STATEMENT = "Financial Statement", "Financial Statement"
        PREVIOUS_PROPOSAL = "Previous Proposal", "Previous Proposal"
        PROJECT_PORTFOLIO = "Project Portfolio", "Project Portfolio"
        TECHNICAL_DOCUMENTATION = "Technical Documentation", "Technical Documentation"
        OTHER = "Other Supporting Documents", "Other Supporting Documents"

    class Status(models.TextChoices):
        UPLOADED = "Uploaded", "Uploaded"
        PROCESSING = "Processing", "Processing"
        COMPLETED = "Completed", "Completed"
        FAILED = "Failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="documents")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="uploaded_documents"
    )
    title = models.CharField(max_length=255)
    original_filename = models.CharField(max_length=255)
    file = models.FileField(upload_to=document_upload_path, null=True, blank=True)
    file_size = models.PositiveBigIntegerField(default=0)
    file_type = models.CharField(max_length=20, blank=True, default="")
    category = models.CharField(max_length=60, choices=Category.choices, default=Category.OTHER)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UPLOADED)
    extracted_text = models.TextField(blank=True, default="")
    page_count = models.PositiveIntegerField(default=0)
    page_metadata = models.JSONField(default=list, blank=True)
    tables_data = models.JSONField(default=list, blank=True)
    processing_error = models.TextField(blank=True, default="")
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["organization", "category"]),
            models.Index(fields=["organization", "status"]),
        ]

    def __str__(self):
        return f"{self.title} ({self.category})"


class DocumentChunk(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name="chunks")
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="document_chunks")
    chunk_index = models.PositiveIntegerField(default=0)
    page_number = models.PositiveIntegerField(default=1)
    content = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)
    embedding = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["document", "chunk_index"]
        indexes = [
            models.Index(fields=["organization", "document"]),
        ]

    def __str__(self):
        return f"{self.document.title} [p.{self.page_number} #{self.chunk_index}]"
