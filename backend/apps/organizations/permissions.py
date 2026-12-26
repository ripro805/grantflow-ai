from rest_framework import permissions
from rest_framework.exceptions import PermissionDenied
from .models import OrganizationMembership


def get_active_membership(request):
    """Resolve and validate the user's active OrganizationMembership."""
    if not request.user or not request.user.is_authenticated:
        raise PermissionDenied("Authentication required.")

    org_id = request.headers.get("X-Organization-ID") or request.query_params.get("organization_id")
    qs = OrganizationMembership.objects.filter(user=request.user, is_active=True).select_related("organization")

    if org_id:
        membership = qs.filter(organization_id=org_id).first()
        if not membership:
            raise PermissionDenied("You do not have access to the requested organization.")
        return membership

    membership = qs.first()
    if not membership:
        raise PermissionDenied("No active organization membership found. Please create or join an organization.")
    return membership


class IsOrgMember(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        membership = get_active_membership(request)
        request.organization = membership.organization
        request.membership = membership
        return True


class RoleBasedOrgPermission(permissions.BasePermission):
    """Check membership and optionally restrict write methods to specific roles."""
    write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
    }

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        membership = get_active_membership(request)
        request.organization = membership.organization
        request.membership = membership
        if request.method in permissions.SAFE_METHODS:
            return True
        allowed = getattr(view, "allowed_write_roles", self.write_roles)
        return membership.role in allowed
