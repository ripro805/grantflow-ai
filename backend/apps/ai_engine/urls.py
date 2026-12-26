from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import AIExecutionLogViewSet

router = DefaultRouter()
router.register("logs", AIExecutionLogViewSet, basename="ai-log")

urlpatterns = [
    path("", include(router.urls)),
]
