from rest_framework import viewsets
from apps.organizations.permissions import IsOrgMember, get_active_membership
from .models import AIExecutionLog
from rest_framework import serializers


class AIExecutionLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIExecutionLog
        fields = [
            "id",
            "workflow_name",
            "agent_name",
            "ai_mode",
            "status",
            "input_summary",
            "output_summary",
            "error_message",
            "duration_ms",
            "created_at",
        ]


class AIExecutionLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AIExecutionLogSerializer
    permission_classes = [IsOrgMember]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return AIExecutionLog.objects.filter(organization=membership.organization)
