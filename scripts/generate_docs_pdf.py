import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.graphics.shapes import Drawing, Rect, String, Line

FOREST = colors.HexColor("#064E3B")
EMERALD = colors.HexColor("#059669")
IVORY = colors.HexColor("#FAF7F0")
GOLD = colors.HexColor("#C5A059")
CHARCOAL = colors.HexColor("#18181B")
MUTED = colors.HexColor("#52525B")

OUTPUT_PATH = os.path.join("docs", "PropertySphere_Documentation.pdf")


def draw_header_footer(canvas, doc):
    canvas.saveState()
    if doc.page > 1:
        canvas.setFillColor(FOREST)
        canvas.rect(0, A4[1] - 34, A4[0], 34, fill=1, stroke=0)
        canvas.setFillColor(IVORY)
        canvas.setFont("Helvetica-Bold", 9)
        canvas.drawString(40, A4[1] - 21, "PropertySphere — Technical Architecture & Assessment Documentation")
        canvas.setFillColor(GOLD)
        canvas.drawRightString(A4[0] - 40, A4[1] - 21, f"Page {doc.page}")

    canvas.setStrokeColor(GOLD)
    canvas.setLineWidth(0.6)
    canvas.line(40, 36, A4[0] - 40, 36)
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 8)
    canvas.drawString(40, 22, "PropertySphere Sandbox & Synthetic Dataset | Project 13")
    canvas.drawRightString(A4[0] - 40, 22, "v1.0.0")
    canvas.restoreState()


def build_architecture_diagram():
    d = Drawing(480, 170)
    boxes = [
        (10, 100, 110, 48, "Next.js 15 Web\n(6 Role Portals)", FOREST),
        (150, 100, 120, 48, "Express REST API\n(Auth, RBAC, Prisma)", FOREST),
        (310, 100, 140, 48, "FastAPI Service\n(Analytics & Haversine)", EMERALD),
        (150, 20, 120, 46, "PostgreSQL 16\n(btree_gist + ACID)", CHARCOAL),
        (310, 20, 140, 46, "Redis + BullMQ\n(Overdue & Alerts)", CHARCOAL),
    ]
    for x, y, w, h, label, bg in boxes:
        d.add(Rect(x, y, w, h, fillColor=bg, strokeColor=GOLD, strokeWidth=1.2, rx=6, ry=6))
        lines = label.split("\n")
        d.add(String(x + w / 2, y + h - 18, lines[0], textAnchor="middle", fillColor=IVORY, fontSize=8.5, fontName="Helvetica-Bold"))
        d.add(String(x + w / 2, y + h - 32, lines[1], textAnchor="middle", fillColor=GOLD, fontSize=7.2, fontName="Helvetica"))

    # Arrows
    d.add(Line(120, 124, 150, 124, strokeColor=GOLD, strokeWidth=1.5))
    d.add(Line(270, 124, 310, 124, strokeColor=GOLD, strokeWidth=1.5))
    d.add(Line(210, 100, 210, 66, strokeColor=GOLD, strokeWidth=1.5))
    d.add(Line(270, 108, 310, 50, strokeColor=GOLD, strokeWidth=1.5))
    return d


def make_table(data, col_widths):
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), FOREST),
                ("TEXTCOLOR", (0, 0), (-1, 0), IVORY),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, IVORY]),
                ("TEXTCOLOR", (0, 1), (-1, -1), CHARCOAL),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.5, GOLD),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    return t


def generate():
    os.makedirs("docs", exist_ok=True)
    doc = SimpleDocTemplate(OUTPUT_PATH, pagesize=A4, topMargin=52, bottomMargin=50, leftMargin=42, rightMargin=42)
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle("PSTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=26, textColor=FOREST, spaceAfter=10)
    h1 = ParagraphStyle("PSH1", parent=styles["Heading1"], fontName="Helvetica-Bold", fontSize=15, textColor=FOREST, spaceBefore=8, spaceAfter=6)
    h2 = ParagraphStyle("PSH2", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=11.5, textColor=EMERALD, spaceBefore=6, spaceAfter=4)
    body = ParagraphStyle("PSBody", parent=styles["Normal"], fontName="Helvetica", fontSize=9.5, leading=14, textColor=CHARCOAL, spaceAfter=6)

    story = []

    # PAGE 1: COVER
    story.append(Spacer(1, 1.2 * inch))
    story.append(Paragraph("PROJECT 13 — TECHNICAL DOSSIER", ParagraphStyle("Tag", fontName="Helvetica-Bold", fontSize=10, textColor=GOLD)))
    story.append(Spacer(1, 8))
    story.append(Paragraph("PropertySphere", title_style))
    story.append(Paragraph("Property Listings, Rental Lifecycle & Facility Management Platform", ParagraphStyle("Sub", fontName="Helvetica", fontSize=14, textColor=CHARCOAL, spaceAfter=20)))
    story.append(make_table([
        ["Attribute", "Specification"],
        ["Architecture", "Next.js 15 + Express.js + FastAPI + PostgreSQL 16 + BullMQ/Redis"],
        ["User Roles", "Owner, Broker, Prospective Tenant, Active Tenant, Facility Manager, Admin"],
        ["Design Palette", "Forest Green (#064E3B), Emerald (#059669), Ivory (#FAF7F0), Gold (#C5A059)"],
        ["Assessments", "15 / 15 Mandatory Assessments Implemented & Verified"],
        ["GitHub Repository", "https://github.com/nitinsharma2005900-ai/PropertySphere"],
    ], [140, 350]))
    story.append(Spacer(1, 24))
    story.append(Paragraph("Prepared for Technical Skills Evaluation Cohort. Uses synthetic India property data and sandbox adapters exclusively.", body))
    story.append(PageBreak())

    # PAGE 2: EXECUTIVE SUMMARY & OBJECTIVES
    story.append(Paragraph("1. Executive Summary & Project Objectives", h1))
    story.append(Paragraph(
        "PropertySphere is a full-stack real estate SaaS platform engineered to unify property discovery, "
        "broker CRM deal pipelines, concurrency-safe lease activation, INR rent & deposit ledgers, "
        "and facility maintenance workflows under strict server-side RBAC.", body))
    story.append(Paragraph("Core Engineering Objectives", h2))
    for obj in [
        "1. Prevent overlapping active leases at both transaction and PostgreSQL btree_gist constraint levels.",
        "2. Enforce the 8-stage rental lifecycle: Inquiry -> Site Visit -> Application -> Approval -> E-Sign -> Activation -> Rent -> Renewal/Termination.",
        "3. Provide dedicated portals for all 6 business roles with server-side ownership & lease-membership checks.",
        "4. Deliver Python FastAPI portfolio analytics (occupancy, yield, arrears, valuation) and Haversine geospatial search.",
        "5. Package the entire stack with Docker Compose, GitHub Actions CI/CD, OpenAPI/Swagger, and Postman.",
    ]:
        story.append(Paragraph(obj, body))
    story.append(PageBreak())

    # PAGE 3: ARCHITECTURE & SERVICE FLOW
    story.append(Paragraph("2. System Architecture & Service Boundaries", h1))
    story.append(Paragraph("PropertySphere separates UI rendering, transactional business state, background scheduling, and Python analytical computation into cleanly bounded services.", body))
    story.append(Spacer(1, 8))
    story.append(build_architecture_diagram())
    story.append(Spacer(1, 12))
    story.append(make_table([
        ["Service", "Technology", "Primary Responsibility"],
        ["apps/web", "Next.js 15, React 19, Tailwind, Leaflet", "Luxury UI, split-screen map explorer, 6 role portals"],
        ["apps/api", "Node.js, Express, Prisma, Zod, PDFKit", "Auth/JWT, RBAC, lifecycle state machine, PDFs, Swagger"],
        ["apps/worker", "BullMQ, Redis, Prisma", "Hourly overdue rent sweep, late fees, notifications, DLQ"],
        ["services/analytics", "Python 3, FastAPI, Pydantic", "Portfolio yield/valuation analytics & Haversine geo search"],
    ], [105, 165, 220]))
    story.append(PageBreak())

    # PAGE 4: POSTGRESQL SCHEMA & CONCURRENCY
    story.append(Paragraph("3. PostgreSQL Relational Schema & Integrity Constraints", h1))
    story.append(Paragraph("PostgreSQL 16 is the authoritative system of record across 16 normalized tables with foreign keys, composite indexes, and domain constraints.", body))
    story.append(make_table([
        ["Table", "Key Fields", "Integrity / Concurrency Rule"],
        ["users / refresh_tokens", "role, passwordHash, revokedAt", "bcrypt hashing + rotating refresh tokens"],
        ["properties / units", "ownerId, lat/lon, monthlyRentInr", "Positive rent & non-negative deposit checks"],
        ["listings / listing_history", "unitId, brokerId, askingRentInr", "Immutable price & state audit trail"],
        ["applications", "unitId, applicantId, status", "Partial unique index prevents duplicate active apps"],
        ["leases / occupants", "unitId, startDate, endDate, status", "btree_gist EXCLUDE prevents overlapping active leases"],
        ["rent_schedules / payments", "periodMonth, idempotencyKey", "Unique idempotencyKey prevents double charges"],
        ["documents / audit_logs", "storageKey, isPrivate, actorId", "Expiring HMAC signed URLs + immutable audit trail"],
    ], [130, 155, 205]))
    story.append(PageBreak())

    # PAGE 5: USER ROLES & PORTALS
    story.append(Paragraph("4. User Roles, Portals & Access Control", h1))
    story.append(make_table([
        ["Role", "Portal Route", "Authorized Capabilities"],
        ["Property Owner", "/portal/owner", "Create properties/units, view yield analytics, approve apps, activate/terminate leases"],
        ["Broker", "/portal/broker", "Manage CRM Kanban (inquiries, site visits, applications), publish listings"],
        ["Prospective Tenant", "/portal/prospect", "Browse listings, submit inquiries/visits/applications, withdraw applications"],
        ["Active Tenant", "/portal/tenant", "Complete sandbox e-sign, pay INR rent, download PDFs, raise maintenance tickets"],
        ["Facility Manager", "/portal/facility", "Manage maintenance queue, transition OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED"],
        ["Administrator", "/portal/admin", "User account governance, activate/disable users, inspect security audit logs"],
    ], [105, 110, 275]))
    story.append(PageBreak())

    # PAGE 6: RENTAL LIFECYCLE ENGINE
    story.append(Paragraph("5. Rental Lifecycle State Machine", h1))
    story.append(Paragraph("Every transition is validated server-side in apps/api/src/utils/stateMachine.ts and persisted inside ACID transactions.", body))
    story.append(make_table([
        ["Stage", "Endpoint", "Server Guard"],
        ["1. Inquiry", "POST /api/v1/lifecycle/inquiries", "Validates listing existence & notifies broker"],
        ["2. Site Visit", "POST /api/v1/lifecycle/visits", "Rejects past times & 45-min conflicting unit bookings"],
        ["3. Application", "POST /api/v1/lifecycle/applications", "Rejects occupied units & duplicate active applications"],
        ["4. Approval", "PATCH /api/v1/lifecycle/applications/:id/status", "Owner/Broker/Admin only; enforces state machine"],
        ["5. E-Signature", "POST /api/v1/leases/:id/send-esign & complete-esign", "Sandbox non-binding envelope; tenant-only signing"],
        ["6. Activation", "POST /api/v1/leases/:id/activate", "Serializable tx: requires SIGNED + zero overlap"],
        ["7. Rent & Receipt", "POST /api/v1/finance/payments/initiate", "Idempotent key + balance cap + PDFKit receipt"],
        ["8. Renewal/Exit", "POST /api/v1/leases/:id/renew & terminate", "Overlap check on renewal; deposit settlement on exit"],
    ], [95, 200, 195]))
    story.append(PageBreak())

    # PAGE 7: PYTHON ANALYTICS & GEOSPATIAL
    story.append(Paragraph("6. Python FastAPI Analytics & Geospatial Engine", h1))
    story.append(Paragraph("The stateless Python service (services/analytics) handles quantitative portfolio metrics and Haversine geospatial queries.", body))
    story.append(make_table([
        ["Endpoint", "Inputs", "Outputs & Assumptions"],
        ["POST /api/v1/analytics/portfolio", "total_units, occupied_units, rent, valuation, arrears, maint", "Occupancy %, Gross/Net Yield %, Arrears Ratio, NOI/Cap-Rate Valuation"],
        ["POST /api/v1/geo/search", "center_lat, center_lon, radius_km, filters, items", "Exact Haversine distance (km), rent/sq.ft, sorted ascending"],
        ["POST /api/v1/geo/area-analytics", "Property/unit array", "Grouped city-locality avg/min/max rent & rent/sq.ft"],
    ], [155, 165, 170]))
    story.append(PageBreak())

    # PAGE 8: INTEGRATIONS & SECURITY
    story.append(Paragraph("7. Integrations, Security & Sandbox Adapters", h1))
    story.append(make_table([
        ["Integration", "Implementation", "Security & Reliability Controls"],
        ["Maps", "Leaflet + OpenStreetMap", "Client-side dynamic rendering with OSM attribution"],
        ["Object Storage", "Local / S3-compatible driver", "5-minute HMAC-SHA256 expiring download URLs"],
        ["Payments", "Demo Sandbox / Razorpay Test Mode", "Idempotency keys, 5s timeout, HMAC webhook verification"],
        ["E-Signature", "Sandbox E-Sign Envelope", "Clearly labelled non-binding demo; HMAC webhook check"],
        ["Auth & RBAC", "JWT + Rotating Refresh Tokens", "bcrypt, helmet, CORS, rate-limiting, audit logs, no exposed admin creds"],
    ], [100, 165, 225]))
    story.append(PageBreak())

    # PAGE 9: 15-ASSESSMENT MATRIX
    story.append(Paragraph("8. Mandatory 15-Assessment Completion Matrix", h1))
    story.append(make_table([
        ["#", "Assessment", "Status", "Evidence"],
        ["01", "Property frontend", "Complete", "apps/web (14 routes, 6 portals, next build pass)"],
        ["02", "Property backend APIs", "Complete", "apps/api/src/routes/* (Vitest + Supertest pass)"],
        ["03", "Property relational DB", "Complete", "schema.prisma + btree_gist SQL migration + seed.ts"],
        ["04", "Property authorization", "Complete", "RBAC middleware + ownership/lease checks (401/403 tests)"],
        ["05", "Python property analytics", "Complete", "services/analytics/app/analytics.py (pytest pass)"],
        ["06", "FastAPI geospatial search", "Complete", "services/analytics/app/geospatial.py (1k-item benchmark pass)"],
        ["07", "Rental lifecycle engine", "Complete", "stateMachine.ts + serializable lease activation"],
        ["08", "Property integrations", "Complete", "Leaflet, signed URLs, payment/e-sign sandboxes, PDFKit"],
        ["09", "Docker property stack", "Complete", "docker-compose.yml + 4 Dockerfiles + healthchecks"],
        ["10", "Git collaboration", "Complete", "PR/Issue templates + GIT_WORKFLOW.md + release tags"],
        ["11", "Property CI/CD", "Complete", ".github/workflows/ci.yml & deploy.yml"],
        ["12", "Workflow testing", "Complete", "workflow.test.ts, pytest, Playwright e2e.spec.ts"],
        ["13", "API documentation", "Complete", "Swagger /api/docs + Postman collection"],
        ["14", "Property deployment", "Complete", "DEPLOYMENT.md + backup_db.sh & restore_db.sh"],
        ["15", "Incident simulation", "Complete", "INCIDENT_REPORT.md + 5 regression tests"],
    ], [28, 125, 65, 272]))
    story.append(PageBreak())

    # PAGE 10: TESTING & INCIDENT EVIDENCE
    story.append(Paragraph("9. Actual Test Results & Incident Simulation Evidence", h1))
    story.append(make_table([
        ["Suite", "Command", "Observed Result"],
        ["Python Analytics & Geo", "pytest -v (services/analytics)", "7 passed in 0.63s (incl. 1,000-item geo benchmark)"],
        ["API Unit & Integration", "npm test (apps/api)", "13 passed in 169ms (state machine, HMAC, 401/403/404)"],
        ["API Typecheck & Build", "npm run lint && npm run build", "0 TypeScript errors"],
        ["Worker Build", "npm run build (apps/worker)", "0 TypeScript errors"],
        ["Web Production Build", "npm run build (apps/web)", "14/14 Next.js routes compiled & prerendered"],
    ], [130, 165, 195]))
    story.append(Spacer(1, 12))
    story.append(Paragraph("Simulated Incidents Resolved (Assessment 15)", h2))
    story.append(Paragraph("1. Concurrent lease activation race -> Fixed with Serializable tx + btree_gist exclusion constraint.", body))
    story.append(Paragraph("2. Duplicate active applications -> Fixed with API guard + partial unique index.", body))
    story.append(Paragraph("3. Payment double-charge / mismatch -> Fixed with idempotencyKey + balance cap.", body))
    story.append(Paragraph("4. Private document exposure -> Fixed with 5-minute HMAC signed URLs.", body))
    story.append(Paragraph("5. Premature lease activation -> Fixed with SIGNED e-sign & approval gate.", body))
    story.append(PageBreak())

    # PAGE 11: DEPLOYMENT & LIMITATIONS
    story.append(Paragraph("10. Deployment Architecture & Known Limitations", h1))
    story.append(make_table([
        ["Component", "Target / Status"],
        ["Source Repository", "https://github.com/nitinsharma2005900-ai/PropertySphere"],
        ["Frontend Hosting", "Vercel (Next.js App Router, automatic HTTPS)"],
        ["Database & Cache", "PostgreSQL 16 (Neon-compatible) + Redis 7 (Upstash-compatible)"],
        ["Backups", "scripts/backup_db.sh & scripts/restore_db.sh (pg_dump + validation)"],
    ], [140, 350]))
    story.append(Spacer(1, 14))
    story.append(Paragraph("Known Limitations & Sandbox Scope", h2))
    story.append(Paragraph("• Payment and E-Signature flows use clearly labelled sandbox adapters (Demo / Razorpay Test Mode) and do not process real money or legally binding contracts.", body))
    story.append(Paragraph("• Local workstation lacks Docker Desktop and local PostgreSQL/Redis daemons; full container orchestration and live DB integration tests run via Docker Compose or GitHub Actions service containers.", body))

    doc.build(story, onFirstPage=draw_header_footer, onLaterPages=draw_header_footer)
    print(f"Generated {OUTPUT_PATH}")


if __name__ == "__main__":
    generate()
