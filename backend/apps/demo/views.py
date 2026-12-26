from datetime import timedelta
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from apps.ai_engine.orchestrator import generate_proposal_sections_workflow, run_rfp_analysis_workflow
from apps.collaboration.models import ActivityLog, Deadline, Task
from apps.documents.models import Document
from apps.documents.processor import process_document
from apps.organizations.models import (
    Certification,
    Organization,
    OrganizationMembership,
    OrganizationProfile,
    OrganizationProject,
)
from apps.organizations.serializers import OrganizationMembershipSummarySerializer
from apps.proposals.models import Proposal
from apps.proposals.readiness import compute_deterministic_readiness
from apps.rfps.models import RFP

User = get_user_model()

SAMPLE_RFP_TEXT = """REQUEST FOR PROPOSAL (RFP) - SAMPLE DEMONSTRATION DOCUMENT
Reference Number: DPI-INTL-2026-042
Issuing Organization: International Digital Governance Consortium (IDGC)
Project Title: Global Digital Public Infrastructure Modernization & Citizen Portal
Estimated Budget: $1,250,000 USD
Project Duration: 18 months
Geographic Scope: Multi-region (Europe, South Asia, East Africa)

1. PROJECT OBJECTIVES
The International Digital Governance Consortium seeks an experienced technology partner to design, build, and deploy a cloud-native Citizen Services & Grant Management Portal.
- Modernize legacy citizen portal into a secure, accessible web platform.
- Provide open RESTful APIs and WCAG 2.1 AA compliance.
- Deliver automated audit logging, role-based access control, and multi-language support.

2. ELIGIBILITY REQUIREMENTS
- REQ-ELIG-1: The bidder must have at least 5 years of organizational experience delivering enterprise or public-sector software platforms.
- REQ-ELIG-2: The bidder must hold an active ISO 27001 Information Security Management certification.
- REQ-ELIG-3: The bidder must demonstrate at least 2 completed public-sector or NGO digital transformation projects within the last 5 years.
- REQ-ELIG-4: The bidder must provide audited financial statements for the past 2 fiscal years.

3. TECHNICAL REQUIREMENTS
- REQ-TECH-1: The proposed architecture must be cloud-native, containerized, and support PostgreSQL with encrypted data at rest.
- REQ-TECH-2: The platform shall provide JWT/OAuth2 authentication and fine-grained Role-Based Access Control (RBAC).
- REQ-TECH-3: Automated CI/CD pipelines, unit/integration test coverage >= 80%, and disaster recovery RPO < 1 hour are mandatory.

4. ADMINISTRATIVE & FINANCIAL REQUIREMENTS
- REQ-ADM-1: Proposals must be submitted in PDF format with signed executive cover letter before the stated submission deadline.
- REQ-FIN-1: Financial proposal must include itemized milestone-based pricing in USD not exceeding the $1,250,000 USD cap.
"""

SAMPLE_CAPABILITY_TEXT = """NEXUS CIVIC SYSTEMS LTD. - CAPABILITY STATEMENT & SECURITY OVERVIEW (DEMO)
Nexus Civic Systems Ltd. has 8 years of experience building cloud-native civic technology, grant management, and digital public infrastructure platforms.
Security & Compliance:
We maintain active ISO 27001:2022 certification (Cert #ISO-27001-88421) and SOC 2 Type II attestation.
Technical Architecture:
Our engineering teams specialize in Python/Django, React/TypeScript, PostgreSQL, Docker, Kubernetes, OAuth2/JWT, and WCAG 2.1 AA accessible interfaces.
"""


@transaction.atomic
def create_or_get_demo_workspace(user) -> Organization:
    existing = OrganizationMembership.objects.filter(
        user=user, organization__is_demo=True, is_active=True
    ).select_related("organization").first()
    if existing:
        return existing.organization

    org = Organization.objects.create(name="Nexus Civic Systems [Demo Workspace]", is_demo=True)
    OrganizationMembership.objects.create(
        user=user, organization=org, role=OrganizationMembership.Role.OWNER
    )
    OrganizationProfile.objects.create(
        organization=org,
        industry="Civic Tech & Enterprise Software",
        website="https://nexus-civic.example.org",
        description="Nexus Civic Systems Ltd. is a sample demonstration organization specializing in digital public infrastructure, grant portals, and cloud-native government systems.",
        country="United Kingdom / Global",
        organization_size="50-150 employees",
        years_of_experience=8,
        core_services=["Digital Public Infrastructure", "Cloud Modernization", "Grant & RFP Platforms", "Security & Compliance Engineering"],
        technical_capabilities=["Python / Django", "React / TypeScript", "PostgreSQL & pgvector", "Kubernetes & Terraform", "OAuth2 / JWT / RBAC"],
        key_team_members=[
            {"name": "Dr. Elena Vance", "role": "Program Director", "experience": "12 years in GovTech"},
            {"name": "Marcus Chen", "role": "Principal Cloud Architect", "experience": "10 years in AWS/GCP & Security"},
            {"name": "Priya Nair", "role": "Compliance & QA Lead", "experience": "9 years in ISO 27001 & WCAG"},
        ],
        contact_email="proposals@nexus-civic.example.org",
        annual_revenue="$6.4M USD (FY2025)",
    )

    Certification.objects.create(
        organization=org,
        name="ISO 27001:2022 Information Security",
        issuer="BSI Assurance",
        certificate_number="ISO-27001-88421",
        status=Certification.Status.ACTIVE,
    )
    Certification.objects.create(
        organization=org,
        name="ISO 9001:2015 Quality Management",
        issuer="SGS",
        certificate_number="ISO-9001-44109",
        status=Certification.Status.ACTIVE,
    )

    OrganizationProject.objects.create(
        organization=org,
        title="National Municipal Grant & Citizen Portal",
        client_name="Ministry of Digital Affairs (Sample)",
        sector="Public Sector",
        budget_value="$920,000 USD",
        summary="Designed and deployed a cloud-native citizen services and grant distribution portal serving 1.4M citizens with PostgreSQL, Django, and React.",
        outcomes="Reduced grant processing time by 58% and achieved 99.95% uptime.",
        technologies=["Python", "Django", "React", "PostgreSQL", "Docker"],
    )
    OrganizationProject.objects.create(
        organization=org,
        title="East Africa NGO Aid Transparency Platform",
        client_name="Global Relief Network (Sample)",
        sector="NGO / International Development",
        budget_value="$540,000 USD",
        summary="Built multi-tenant reporting, audit logging, and financial compliance tracking across 14 regional offices.",
        outcomes="100% audit traceability across $45M in annual disbursements.",
        technologies=["TypeScript", "PostgreSQL", "REST APIs", "RBAC"],
    )

    cap_doc = Document.objects.create(
        organization=org,
        uploaded_by=user,
        title="Nexus Civic Capability Statement [Demo]",
        original_filename="nexus_capability_statement_demo.txt",
        file_size=len(SAMPLE_CAPABILITY_TEXT.encode("utf-8")),
        file_type="txt",
        category=Document.Category.COMPANY_PROFILE,
        extracted_text=SAMPLE_CAPABILITY_TEXT,
        is_demo=True,
    )
    process_document(cap_doc.id)

    rfp_doc = Document.objects.create(
        organization=org,
        uploaded_by=user,
        title="Global DPI Modernization RFP [Demo]",
        original_filename="global_dpi_rfp_2026_demo.txt",
        file_size=len(SAMPLE_RFP_TEXT.encode("utf-8")),
        file_type="txt",
        category=Document.Category.RFP,
        extracted_text=SAMPLE_RFP_TEXT,
        is_demo=True,
    )
    process_document(rfp_doc.id)

    deadline_dt = timezone.now() + timedelta(days=21)
    rfp = RFP.objects.create(
        organization=org,
        document=rfp_doc,
        created_by=user,
        title="Global Digital Public Infrastructure Modernization RFP [Demo]",
        issuing_organization="International Digital Governance Consortium (IDGC)",
        reference_number="DPI-INTL-2026-042",
        submission_deadline=deadline_dt,
        estimated_budget="$1,250,000 USD",
        project_duration="18 months",
        geographic_scope="Multi-region (Europe, South Asia, East Africa)",
        is_demo=True,
    )

    run_rfp_analysis_workflow(rfp, user=user)

    Deadline.objects.create(
        organization=org,
        rfp=rfp,
        title="Final RFP Submission — IDGC DPI Modernization [Demo]",
        due_at=deadline_dt,
        category="Submission",
        notes="Submit signed PDF package via IDGC portal.",
    )
    Deadline.objects.create(
        organization=org,
        rfp=rfp,
        title="Internal Compliance & Financial Sign-off [Demo]",
        due_at=timezone.now() + timedelta(days=14),
        category="Internal Review",
        notes="Attach audited FY2024-2025 financial statements.",
    )

    proposal = Proposal.objects.create(
        rfp=rfp,
        organization=org,
        created_by=user,
        title="Nexus Civic Proposal — Global DPI Modernization [Demo]",
        status=Proposal.Status.IN_REVIEW,
        is_demo=True,
    )
    generate_proposal_sections_workflow(proposal, user=user)
    compute_deterministic_readiness(proposal)

    Task.objects.create(
        organization=org,
        rfp=rfp,
        proposal=proposal,
        title="Upload Audited Financial Statements (FY2024 & FY2025) [Demo]",
        description="Required by REQ-ELIG-4 to complete compliance verification.",
        priority=Task.Priority.HIGH,
        status=Task.Status.TODO,
        assigned_to=user,
        due_date=timezone.now() + timedelta(days=7),
    )

    ActivityLog.objects.create(
        organization=org,
        actor=user,
        action="demo_loaded",
        target_type="Organization",
        target_id=str(org.id),
        summary="Loaded GrantFlow AI Demonstration Workspace.",
    )
    return org


class LoadDemoWorkspaceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        org = create_or_get_demo_workspace(request.user)
        memberships = OrganizationMembership.objects.filter(
            user=request.user, is_active=True
        ).select_related("organization")
        return Response({
            "demo_organization_id": str(org.id),
            "demo_organization_name": org.name,
            "organizations": OrganizationMembershipSummarySerializer(memberships, many=True).data,
        })


class OneClickDemoLoginView(APIView):
    """Allows hackathon judges to enter a sandboxed Demo Workspace in one click."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        demo_email = "judge.demo@grantflow.ai"
        user, created = User.objects.get_or_create(
            email=demo_email,
            defaults={
                "full_name": "Hackathon Judge (Demo)",
                "job_title": "Proposal Director",
            },
        )
        if created:
            user.set_password("DemoJudge2026!")
            user.save()
        org = create_or_get_demo_workspace(user)
        refresh = RefreshToken.for_user(user)
        memberships = OrganizationMembership.objects.filter(
            user=user, is_active=True
        ).select_related("organization")
        return Response(
            {
                "user": {
                    "id": str(user.id),
                    "email": user.email,
                    "full_name": user.full_name,
                    "job_title": user.job_title,
                },
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "active_organization_id": str(org.id),
                "organizations": OrganizationMembershipSummarySerializer(memberships, many=True).data,
            },
            status=status.HTTP_200_OK,
        )
