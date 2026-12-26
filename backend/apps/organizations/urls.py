from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    CertificationViewSet,
    OrganizationListCreateView,
    OrganizationMemberDetailView,
    OrganizationMemberListCreateView,
    OrganizationProfileView,
    OrganizationProjectViewSet,
)

router = DefaultRouter()
router.register("certifications", CertificationViewSet, basename="certification")
router.register("projects", OrganizationProjectViewSet, basename="org-project")

urlpatterns = [
    path("", OrganizationListCreateView.as_view(), name="organization-list-create"),
    path("profile/", OrganizationProfileView.as_view(), name="organization-profile"),
    path("members/", OrganizationMemberListCreateView.as_view(), name="organization-members"),
    path("members/<uuid:member_id>/", OrganizationMemberDetailView.as_view(), name="organization-member-detail"),
    path("", include(router.urls)),
]
