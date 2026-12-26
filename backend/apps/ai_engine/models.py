import uuid
from django.conf import settings
from django.db import models
from apps.organizations.models import Organization


class AIExecutionLog(models.Model):
    class Status(models.TextChoices):
        RUNNING = "Running", "Running"
        COMPLETED = "Completed", "Completed"
        FAILED = "Failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="ai_logs")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    workflow_name = models.CharField(max_length=120)
    agent_name = models.CharField(max_length=120)
    ai_mode = models.CharField(max_length=40, default="demo")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.RUNNING)
    input_summary = models.TextField(blank=True, default="")
    output_summary = models.TextField(blank=True, default="")
    error_message = models.TextField(blank=True, default="")
    duration_ms = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
