from django.contrib.auth import get_user_model
from django.db.models import Avg
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.compliance.models import ComplianceAssessment
from apps.documents.models import Document
from apps.organizations.models import OrganizationMembership
from apps.organizations.permissions import IsOrgMember, RoleBasedOrgPermission, get_active_membership
from apps.proposals.models import Proposal
from apps.rfps.models import RFP, Requirement
from .models import ActivityLog, Comment, Deadline, Notification, Task
from .serializers import (
    ActivityLogSerializer,
    CommentSerializer,
    DeadlineSerializer,
    NotificationSerializer,
    TaskSerializer,
)

User = get_user_model()


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.TECHNICAL_LEAD,
        OrganizationMembership.Role.FINANCE_OFFICER,
        OrganizationMembership.Role.COMPLIANCE_OFFICER,
    }
    filterset_fields = ["status", "priority", "rfp", "proposal", "assigned_to"]
    search_fields = ["title", "description"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Task.objects.filter(organization=membership.organization).select_related("assigned_to")

    def perform_create(self, serializer):
        task = serializer.save(organization=self.request.organization, created_by=self.request.user)
        ActivityLog.objects.create(
            organization=self.request.organization,
            actor=self.request.user,
            action="task_created",
            target_type="Task",
            target_id=str(task.id),
            summary=f"Created task: {task.title}",
        )

    @action(detail=True, methods=["post"])
    def assign(self, request, pk=None):
        task = self.get_object()
        user_id = request.data.get("assigned_to")
        if user_id:
            member = OrganizationMembership.objects.filter(
                organization=request.organization, user_id=user_id, is_active=True
            ).first()
            if not member:
                return Response({"detail": "User is not an active member of this organization."}, status=status.HTTP_400_BAD_REQUEST)
            task.assigned_to = member.user
        else:
            task.assigned_to = None
        task.save(update_fields=["assigned_to", "updated_at"])
        return Response(TaskSerializer(task).data)


class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [IsOrgMember]
    filterset_fields = ["proposal", "task", "section_key"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Comment.objects.filter(organization=membership.organization).select_related("author")

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization, author=self.request.user)


class DeadlineViewSet(viewsets.ModelViewSet):
    serializer_class = DeadlineSerializer
    permission_classes = [RoleBasedOrgPermission]
    filterset_fields = ["rfp", "is_completed", "category"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Deadline.objects.filter(organization=membership.organization).select_related("rfp")

    def perform_create(self, serializer):
        serializer.save(organization=self.request.organization)


class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ActivityLogSerializer
    permission_classes = [IsOrgMember]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return ActivityLog.objects.filter(organization=membership.organization).select_related("actor")


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [IsOrgMember]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Notification.objects.filter(organization=membership.organization, user=self.request.user)


class DashboardAnalyticsView(APIView):
    permission_classes = [IsOrgMember]

    def get(self, request):
        org = request.organization
        rfps = RFP.objects.filter(organization=org)
        proposals = Proposal.objects.filter(organization=org)
        reqs = Requirement.objects.filter(organization=org)
        assessments = ComplianceAssessment.objects.filter(organization=org)
        docs = Document.objects.filter(organization=org)
        tasks = Task.objects.filter(organization=org)
        deadlines = Deadline.objects.filter(organization=org, is_completed=False, due_at__gte=timezone.now())

        avg_readiness = proposals.aggregate(avg=Avg("readiness_score"))["avg"] or 0.0

        compliance_summary = {
            "Verified": assessments.filter(status=ComplianceAssessment.Status.VERIFIED).count(),
            "Partially Verified": assessments.filter(status=ComplianceAssessment.Status.PARTIALLY_VERIFIED).count(),
            "Missing": assessments.filter(status=ComplianceAssessment.Status.MISSING).count(),
            "Needs Review": assessments.filter(status=ComplianceAssessment.Status.NEEDS_REVIEW).count(),
            "Not Applicable": assessments.filter(status=ComplianceAssessment.Status.NOT_APPLICABLE).count(),
        }

        recent_activities = ActivityLogSerializer(
            ActivityLog.objects.filter(organization=org)[:10], many=True
        ).data

        upcoming_deadlines = DeadlineSerializer(deadlines[:5], many=True).data
        priority_tasks = TaskSerializer(
            tasks.exclude(status=Task.Status.COMPLETED)[:6], many=True
        ).data

        return Response({
            "organization_name": org.name,
            "is_demo": org.is_demo,
            "metrics": {
                "total_rfps_analyzed": rfps.filter(status__in=[RFP.Status.ANALYZED, RFP.Status.IN_PROGRESS, RFP.Status.READY]).count(),
                "total_rfps": rfps.count(),
                "active_proposals": proposals.exclude(status=Proposal.Status.SUBMISSION_READY).count(),
                "completed_proposals": proposals.filter(status=Proposal.Status.SUBMISSION_READY).count(),
                "total_documents": docs.count(),
                "pending_requirements": reqs.filter(verification_status=Requirement.VerificationStatus.PENDING).count(),
                "verified_requirements": assessments.filter(status=ComplianceAssessment.Status.VERIFIED).count(),
                "missing_evidence_count": assessments.filter(status=ComplianceAssessment.Status.MISSING).count(),
                "upcoming_deadlines_count": deadlines.count(),
                "average_readiness_score": round(avg_readiness, 1),
            },
            "compliance_summary": compliance_summary,
            "recent_activities": recent_activities,
            "upcoming_deadlines": upcoming_deadlines,
            "priority_tasks": priority_tasks,
        })
