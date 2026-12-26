from pathlib import Path
from django.conf import settings
from rest_framework import serializers
from .models import Document, DocumentChunk


class DocumentChunkSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentChunk
        fields = ["id", "chunk_index", "page_number", "content", "metadata", "created_at"]


class DocumentSerializer(serializers.ModelSerializer):
    chunk_count = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            "id",
            "title",
            "original_filename",
            "file_size",
            "file_type",
            "category",
            "status",
            "extracted_text",
            "page_count",
            "page_metadata",
            "tables_data",
            "processing_error",
            "is_demo",
            "chunk_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "original_filename",
            "file_size",
            "file_type",
            "status",
            "extracted_text",
            "page_count",
            "page_metadata",
            "tables_data",
            "processing_error",
            "is_demo",
            "created_at",
            "updated_at",
        ]

    def get_chunk_count(self, obj):
        return obj.chunks.count()


class DocumentUploadSerializer(serializers.Serializer):
    file = serializers.FileField()
    title = serializers.CharField(max_length=255, required=False, allow_blank=True)
    category = serializers.ChoiceField(choices=Document.Category.choices, default=Document.Category.OTHER)

    def validate_file(self, value):
        if value.size > settings.MAX_UPLOAD_SIZE_BYTES:
            raise serializers.ValidationError("File size exceeds 25 MB limit.")
        ext = Path(value.name).suffix.lower()
        if ext not in settings.ALLOWED_UPLOAD_EXTENSIONS:
            raise serializers.ValidationError(f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT.")
        return value
