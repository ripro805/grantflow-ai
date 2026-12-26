import io
from datetime import datetime, timezone
from docx import Document as DocxDocument
from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def _validate_pdf_bytes(data: bytes) -> bytes:
    if not data or not data.startswith(b"%PDF"):
        raise ValueError("Generated PDF failed validation.")
    return data


def _validate_docx_bytes(data: bytes) -> bytes:
    if not data or not data.startswith(b"PK"):
        raise ValueError("Generated DOCX failed validation.")
    return data


def build_pdf_report(title: str, org_name: str, project_title: str, sections: list[tuple[str, str]], table_rows: list[list[str]] | None = None) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=LETTER, leftMargin=50, rightMargin=50, topMargin=50, bottomMargin=50)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("GFTitle", parent=styles["Heading1"], fontSize=18, textColor=colors.HexColor("#0f172a"), spaceAfter=6)
    meta_style = ParagraphStyle("GFMeta", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#475569"), spaceAfter=14)
    h2_style = ParagraphStyle("GFH2", parent=styles["Heading2"], fontSize=13, textColor=colors.HexColor("#1e293b"), spaceBefore=12, spaceAfter=6)
    body_style = ParagraphStyle("GFBody", parent=styles["Normal"], fontSize=10, leading=14, textColor=colors.HexColor("#1e293b"), spaceAfter=8)

    story = [
        Paragraph(title, title_style),
        Paragraph(
            f"Organization: {org_name} &nbsp;|&nbsp; Project: {project_title} &nbsp;|&nbsp; Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            meta_style,
        ),
    ]

    for sec_title, sec_body in sections:
        story.append(Paragraph(sec_title, h2_style))
        for para in (sec_body or "No content.").split("\n\n"):
            safe = para.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")
            story.append(Paragraph(safe, body_style))

    if table_rows and len(table_rows) > 1:
        story.append(Spacer(1, 10))
        t = Table(table_rows, repeatRows=1)
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(t)

    doc.build(story)
    return _validate_pdf_bytes(buf.getvalue())


def build_docx_report(title: str, org_name: str, project_title: str, sections: list[tuple[str, str]], table_rows: list[list[str]] | None = None) -> bytes:
    doc = DocxDocument()
    doc.add_heading(title, level=0)
    meta = doc.add_paragraph(
        f"Organization: {org_name} | Project: {project_title} | Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}"
    )
    meta.runs[0].italic = True

    for sec_title, sec_body in sections:
        doc.add_heading(sec_title, level=1)
        for para in (sec_body or "No content.").split("\n\n"):
            doc.add_paragraph(para)

    if table_rows and len(table_rows) > 1:
        table = doc.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        table.style = "Table Grid"
        for r_idx, row in enumerate(table_rows):
            for c_idx, val in enumerate(row):
                table.cell(r_idx, c_idx).text = str(val)

    buf = io.BytesIO()
    doc.save(buf)
    return _validate_docx_bytes(buf.getvalue())
