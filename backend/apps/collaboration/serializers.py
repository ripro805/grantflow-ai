from rest_framework import serializers
from .models import ActivityLog, Comment, Deadline, Notification, Task


class TaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default=None)
    assigned_to_email = serializers.EmailField(source="assigned_to.email", read_only=True, default=None)

    class Meta:
        model = Task
        fields = [
            "id",
            "rfp",
            "proposal",
            "title",
            "description",
            "status",
            "priority",
            "assigned_to",
            "assigned_to_name",
            "assigned_to_email",
            "due_date",
            "is_ai_suggested",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class CommentSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.full_name", read_only=True, default="System")

    class Meta:
        model = Comment
        fields = ["id", "proposal", "task", "author", "author_name", "body", "section_key", "created_at"]
        read_only_fields = ["id", "author", "created_at"]


class ActivityLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="System")

    class Meta:
        model = ActivityLog
        fields = ["id", "actor_name", "action", "target_type", "target_id", "summary", "created_at"]


class DeadlineSerializer(serializers.ModelSerializer):
    rfp_title = serializers.CharField(source="rfp.title", read_only=True, default=None)

    class Meta:
        model = Deadline
        fields = ["id", "rfp", "rfp_title", "title", "due_at", "category", "is_completed", "notes", "created_at"]
        read_only_fields = ["id", "created_at"]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "message", "is_read", "created_at"]
