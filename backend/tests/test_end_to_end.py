import io
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_full_grantflow_workflow():
    client = APIClient()

    # 1. Register User A with Org A
    reg_res = client.post(
        "/api/auth/register/",
        {
            "email": "alice@civictech.org",
            "full_name": "Alice Smith",
            "password": "StrongPassword123!",
            "organization_name": "CivicTech Alpha",
        },
        format="json",
    )
    assert reg_res.status_code == 201
    token_a = reg_res.data["access"]
    org_a_id = reg_res.data["organizations"][0]["organization_id"]

    # 2. Register User B with Org B and verify cross-org isolation
    reg_b = client.post(
        "/api/auth/register/",
        {
            "email": "bob@otherorg.org",
            "full_name": "Bob Jones",
            "password": "StrongPassword123!",
            "organization_name": "Other Org Beta",
        },
        format="json",
    )
    assert reg_b.status_code == 201
    token_b = reg_b.data["access"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_b}", HTTP_X_ORGANIZATION_ID=org_a_id)
    denied = client.get("/api/organizations/profile/")
    assert denied.status_code == 403

    # 3. Switch back to User A and upload an RFP TXT document
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token_a}", HTTP_X_ORGANIZATION_ID=org_a_id)
    rfp_content = (
        b"REQUEST FOR PROPOSAL: Cloud Grant Portal\n"
        b"Issuing Organization: Ministry of Innovation\n"
        b"Estimated Budget: $500,000 USD\n"
        b"The bidder must hold an active ISO 27001 certification.\n"
        b"The platform shall provide JWT authentication and RBAC.\n"
    )
    upload_res = client.post(
        "/api/documents/upload/",
        {
            "file": SimpleUploadedFile("sample_rfp.txt", rfp_content, content_type="text/plain"),
            "title": "Cloud Grant Portal RFP",
            "category": "RFP",
        },
        format="multipart",
    )
    assert upload_res.status_code == 201
    doc_id = upload_res.data["id"]
    assert upload_res.data["status"] == "Completed"
    assert upload_res.data["chunk_count"] >= 1

    # 4. Create RFP and Run Multi-Agent Analysis
    rfp_res = client.post(
        "/api/rfps/",
        {"title": "Cloud Grant Portal RFP", "document": doc_id},
        format="json",
    )
    assert rfp_res.status_code == 201
    rfp_id = rfp_res.data["id"]

    analyze_res = client.post(f"/api/rfps/{rfp_id}/analyze/", {}, format="json")
    assert analyze_res.status_code == 200
    assert analyze_res.data["execution"]["requirements_extracted"] >= 1

    # 5. Compliance: verify cannot mark Verified without evidence
    comp_list = client.get("/api/compliance/").data["results"]
    assert len(comp_list) >= 1
    first_comp = comp_list[0]
    if not first_comp["evidence_excerpt"]:
        bad_verify = client.post(
            f"/api/compliance/{first_comp['id']}/verify/",
            {"status": "Verified"},
            format="json",
        )
        assert bad_verify.status_code == 400

    # Verify with evidence succeeds
    good_verify = client.post(
        f"/api/compliance/{first_comp['id']}/verify/",
        {
            "status": "Verified",
            "evidence_document_name": "ISO Certificate 2026",
            "evidence_excerpt": "Active ISO 27001 certification verified.",
            "note": "Checked by compliance officer.",
        },
        format="json",
    )
    assert good_verify.status_code == 200
    assert good_verify.data["status"] == "Verified"

    # 6. Create Proposal, Generate Sections, Check Readiness, and Export PDF/DOCX
    prop_res = client.post(
        "/api/proposals/",
        {"title": "CivicTech Alpha Proposal", "rfp": rfp_id},
        format="json",
    )
    assert prop_res.status_code == 201
    prop_id = prop_res.data["id"]

    gen_res = client.post(f"/api/proposals/{prop_id}/generate/", {}, format="json")
    assert gen_res.status_code == 200
    assert len(gen_res.data["proposal"]["sections"]) == 15
    assert gen_res.data["proposal"]["readiness_score"] > 0

    pdf_res = client.get(f"/api/proposals/{prop_id}/export/?format=pdf&report_type=proposal")
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF")

    docx_res = client.get(f"/api/proposals/{prop_id}/export/?format=docx&report_type=compliance")
    assert docx_res.status_code == 200
    assert docx_res.content.startswith(b"PK")


@pytest.mark.django_db
def test_one_click_demo_workspace():
    client = APIClient()
    res = client.post("/api/demo/enter/", {}, format="json")
    assert res.status_code == 200
    assert "access" in res.data
    token = res.data["access"]
    org_id = res.data["active_organization_id"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}", HTTP_X_ORGANIZATION_ID=org_id)
    dash = client.get("/api/dashboard/")
    assert dash.status_code == 200
    assert dash.data["is_demo"] is True
    assert dash.data["metrics"]["total_rfps_analyzed"] >= 1
    assert dash.data["metrics"]["average_readiness_score"] > 0
