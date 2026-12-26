import hashlib
import math
import re
from pathlib import Path
import pymupdf as fitz
from docx import Document as DocxDocument
from django.conf import settings
from .models import Document, DocumentChunk


def clean_text(text: str) -> str:
    text = re.sub(r"\r\n", "\n", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def generate_local_embedding(text: str, dim: int = 128) -> list[float]:
    """Deterministic lightweight hash-based embedding for local semantic search fallback."""
    vec = [0.0] * dim
    tokens = re.findall(r"[a-z0-9]{2,}", text.lower())
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:2], "big") % dim
        sign = 1.0 if (digest[2] % 2 == 0) else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def generate_embedding(text: str) -> list[float]:
    """Generate embedding via Gemini if configured, else deterministic local embedding."""
    api_key = getattr(settings, "GEMINI_API_KEY", "")
    ai_provider = getattr(settings, "AI_PROVIDER", "gemini")
    if api_key and ai_provider == "gemini":
        try:
            from google import genai
            client = genai.Client(api_key=api_key)
            model = getattr(settings, "GEMINI_EMBEDDING_MODEL", "text-embedding-004")
            resp = client.models.embed_content(model=model, contents=text[:8000])
            if resp and resp.embeddings:
                return list(resp.embeddings[0].values)
        except Exception:
            pass
    return generate_local_embedding(text)


def chunk_text_with_pages(pages: list[dict], chunk_size: int = 900, overlap: int = 150) -> list[dict]:
    """Split page-level text into overlapping chunks while preserving page numbers."""
    chunks = []
    idx = 0
    for page in pages:
        page_num = page["page_number"]
        text = page["text"]
        if not text:
            continue
        start = 0
        while start < len(text):
            end = start + chunk_size
            piece = text[start:end].strip()
            if piece:
                chunks.append({
                    "chunk_index": idx,
                    "page_number": page_num,
                    "content": piece,
                })
                idx += 1
            if end >= len(text):
                break
            start = max(0, end - overlap)
    return chunks


def extract_pdf(file_path: str) -> tuple[list[dict], list[dict]]:
    pages = []
    tables_data = []
    doc = fitz.open(file_path)
    try:
        for i, page in enumerate(doc, start=1):
            text = clean_text(page.get_text("text") or "")
            is_scanned = False
            ocr_note = ""
            if len(text) < 30 and len(page.get_images()) > 0:
                is_scanned = True
                try:
                    import pytesseract
                    from PIL import Image
                    import io
                    pix = page.get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_text = clean_text(pytesseract.image_to_string(img))
                    if ocr_text:
                        text = ocr_text
                        ocr_note = "OCR applied"
                except Exception:
                    ocr_note = "Scanned page detected; OCR binary unavailable"

            page_tables = []
            try:
                tabs = page.find_tables()
                for t in tabs:
                    extracted = t.extract()
                    if extracted:
                        page_tables.append(extracted)
                        tables_data.append({"page": i, "rows": extracted})
            except Exception:
                pass

            pages.append({
                "page_number": i,
                "text": text,
                "char_count": len(text),
                "tables_count": len(page_tables),
                "is_scanned": is_scanned,
                "ocr_note": ocr_note,
            })
    finally:
        doc.close()
    return pages, tables_data


def extract_docx(file_path: str) -> tuple[list[dict], list[dict]]:
    doc = DocxDocument(file_path)
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    tables_data = []
    for t_idx, table in enumerate(doc.tables, start=1):
        rows = []
        for row in table.rows:
            rows.append([cell.text.strip() for cell in row.cells])
        if rows:
            tables_data.append({"table_index": t_idx, "rows": rows})

    full_text = clean_text("\n\n".join(paragraphs))
    # Approximate pages by ~2500 chars for DOCX
    pages = []
    if not full_text:
        return [{"page_number": 1, "text": "", "char_count": 0, "tables_count": len(tables_data), "is_scanned": False}], tables_data
    step = 2500
    for idx in range(0, len(full_text), step):
        page_num = (idx // step) + 1
        chunk = full_text[idx:idx + step]
        pages.append({
            "page_number": page_num,
            "text": chunk,
            "char_count": len(chunk),
            "tables_count": len(tables_data) if page_num == 1 else 0,
            "is_scanned": False,
        })
    return pages, tables_data


def extract_txt(file_path: str) -> tuple[list[dict], list[dict]]:
    raw = Path(file_path).read_text(encoding="utf-8", errors="replace")
    full_text = clean_text(raw)
    pages = []
    step = 2500
    if not full_text:
        return [{"page_number": 1, "text": "", "char_count": 0, "tables_count": 0, "is_scanned": False}], []
    for idx in range(0, len(full_text), step):
        page_num = (idx // step) + 1
        chunk = full_text[idx:idx + step]
        pages.append({
            "page_number": page_num,
            "text": chunk,
            "char_count": len(chunk),
            "tables_count": 0,
            "is_scanned": False,
        })
    return pages, []


def process_document(document_id) -> Document:
    doc = Document.objects.get(id=document_id)
    doc.status = Document.Status.PROCESSING
    doc.processing_error = ""
    doc.save(update_fields=["status", "processing_error", "updated_at"])

    try:
        if doc.file:
            file_path = doc.file.path
            ext = Path(file_path).suffix.lower()
            if ext == ".pdf":
                pages, tables_data = extract_pdf(file_path)
            elif ext == ".docx":
                pages, tables_data = extract_docx(file_path)
            elif ext == ".txt":
                pages, tables_data = extract_txt(file_path)
            else:
                raise ValueError(f"Unsupported file extension: {ext}")
        elif doc.extracted_text:
            # Support pre-populated text (e.g. demo documents)
            pages = [{"page_number": 1, "text": clean_text(doc.extracted_text), "char_count": len(doc.extracted_text), "tables_count": 0, "is_scanned": False}]
            tables_data = doc.tables_data or []
        else:
            raise ValueError("No file or text content available for processing.")

        full_text = "\n\n".join(p["text"] for p in pages if p["text"])
        page_meta = [{k: v for k, v in p.items() if k != "text"} for p in pages]

        chunks_raw = chunk_text_with_pages(pages)
        DocumentChunk.objects.filter(document=doc).delete()
        chunk_objs = []
        for c in chunks_raw:
            emb = generate_embedding(c["content"])
            chunk_objs.append(
                DocumentChunk(
                    document=doc,
                    organization=doc.organization,
                    chunk_index=c["chunk_index"],
                    page_number=c["page_number"],
                    content=c["content"],
                    metadata={"category": doc.category, "document_title": doc.title},
                    embedding=emb,
                )
            )
        if chunk_objs:
            DocumentChunk.objects.bulk_create(chunk_objs)

        doc.extracted_text = full_text
        doc.page_count = len(pages)
        doc.page_metadata = page_meta
        doc.tables_data = tables_data
        doc.status = Document.Status.COMPLETED
        doc.save()
    except Exception as exc:
        doc.status = Document.Status.FAILED
        doc.processing_error = str(exc)
        doc.save(update_fields=["status", "processing_error", "updated_at"])

    return doc
