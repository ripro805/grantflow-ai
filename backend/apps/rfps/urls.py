from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import RFPViewSet, RequirementViewSet

router = DefaultRouter()
router.register("requirements", RequirementViewSet, basename="requirement")
router.register("", RFPViewSet, basename="rfp")

urlpatterns = [
    path("", include(router.urls)),
]
