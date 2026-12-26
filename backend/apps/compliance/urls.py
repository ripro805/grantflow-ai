from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import ComplianceAssessmentViewSet

router = DefaultRouter()
router.register("", ComplianceAssessmentViewSet, basename="compliance")

urlpatterns = [
    path("", include(router.urls)),
]
