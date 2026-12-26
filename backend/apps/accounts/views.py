from django.db import transaction
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from apps.organizations.models import Organization, OrganizationMembership, OrganizationProfile
from apps.organizations.serializers import OrganizationMembershipSummarySerializer
from .models import User
from .serializers import LoginSerializer, RegisterSerializer, UserSerializer


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            full_name=data["full_name"],
            job_title=data.get("job_title", ""),
        )

        org_name = data.get("organization_name", "").strip()
        if org_name:
            org = Organization.objects.create(name=org_name)
            OrganizationProfile.objects.create(organization=org)
            OrganizationMembership.objects.create(
                user=user,
                organization=org,
                role=OrganizationMembership.Role.OWNER,
            )

        refresh = RefreshToken.for_user(user)
        memberships = OrganizationMembership.objects.filter(user=user, is_active=True).select_related("organization")
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "organizations": OrganizationMembershipSummarySerializer(memberships, many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        memberships = OrganizationMembership.objects.filter(user=user, is_active=True).select_related("organization")
        return Response(
            {
                "user": UserSerializer(user).data,
                "access": serializer.validated_data["access"],
                "refresh": serializer.validated_data["refresh"],
                "organizations": OrganizationMembershipSummarySerializer(memberships, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        memberships = OrganizationMembership.objects.filter(user=request.user, is_active=True).select_related("organization")
        return Response(
            {
                "user": UserSerializer(request.user).data,
                "organizations": OrganizationMembershipSummarySerializer(memberships, many=True).data,
            }
        )

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"user": serializer.data})
