from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    ActivityLogViewSet,
    CommentViewSet,
    DashboardAnalyticsView,
    DeadlineViewSet,
    NotificationViewSet,
    TaskViewSet,
)

router = DefaultRouter()
router.register("tasks", TaskViewSet, basename="task")
router.register("comments", CommentViewSet, basename="comment")
router.register("deadlines", DeadlineViewSet, basename="deadline")
router.register("activities", ActivityLogViewSet, basename="activity")
router.register("notifications", NotificationViewSet, basename="notification")

urlpatterns = [
    path("dashboard/", DashboardAnalyticsView.as_view(), name="dashboard-analytics"),
    path("", include(router.urls)),
]
