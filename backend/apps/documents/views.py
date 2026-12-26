from pathlib import Path
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.organizations.models import OrganizationMembership
from apps.organizations.permissions import RoleBasedOrgPermission, get_active_membership
from .models import Document, DocumentChunk
from .processor import process_document
from .serializers import DocumentChunkSerializer, DocumentSerializer, DocumentUploadSerializer


class DocumentViewSet(viewsets.ModelViewSet):
    serializer_class = DocumentSerializer
    permission_classes = [RoleBasedOrgPermission]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.TECHNICAL_LEAD,
        OrganizationMembership.Role.COMPLIANCE_OFFICER,
        OrganizationMembership.Role.FINANCE_OFFICER,
    }
    filterset_fields = ["category", "status", "is_demo"]
    search_fields = ["title", "original_filename", "extracted_text"]

    def get_queryset(self):
        membership = get_active_membership(self.request)
        return Document.objects.filter(organization=membership.organization)

    @action(detail=True, methods=["get"])
    def status(self, request, pk=None):
        doc = self.get_object()
        return Response({
            "id": str(doc.id),
            "status": doc.status,
            "page_count": doc.page_count,
            "chunk_count": doc.chunks.count(),
            "processing_error": doc.processing_error,
        })

    @action(detail=True, methods=["get"])
    def chunks(self, request, pk=None):
        doc = self.get_object()
        chunks = DocumentChunk.objects.filter(document=doc)
        return Response(DocumentChunkSerializer(chunks, many=True).data)

    @action(detail=True, methods=["post"])
    def reprocess(self, request, pk=None):
        doc = self.get_object()
        doc = process_document(doc.id)
        return Response(DocumentSerializer(doc).data)


class DocumentUploadView(APIView):
    permission_classes = [RoleBasedOrgPermission]
    parser_classes = [MultiPartParser, FormParser]
    allowed_write_roles = {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.PROPOSAL_MANAGER,
        OrganizationMembership.Role.TECHNICAL_LEAD,
        OrganizationMembership.Role.COMPLIANCE_OFFICER,
        OrganizationMembership.Role.FINANCE_OFFICER,
    }

    def post(self, request):
        serializer = DocumentUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        uploaded_file = serializer.validated_data["file"]
        title = serializer.validated_data.get("title") or Path(uploaded_file.name).stem
        category = serializer.validated_data["category"]
        ext = Path(uploaded_file.name).suffix.lower().lstrip(".")

        doc = Document.objects.create(
            organization=request.organization,
            uploaded_by=request.user,
            title=title,
            original_filename=uploaded_file.name,
            file=uploaded_file,
            file_size=uploaded_file.size,
            file_type=ext,
            category=category,
            status=Document.Status.UPLOADED,
        )
        doc = process_document(doc.id)
        return Response(DocumentSerializer(doc).data, status=status.HTTP_201_CREATED)
