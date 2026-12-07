"""
Generate Professional 16-Slide PowerPoint Presentation for EventSphere
Output: docs/EventSphere_Final_Presentation.pptx
"""

import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

def create_presentation():
    prs = Presentation()
    # 16:9 widescreen layout
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    blank_layout = prs.slide_layouts[6]

    # Color Palette Constants
    BG_COLOR = RGBColor(15, 23, 42)      # Deep Navy #0F172A
    CARD_BG = RGBColor(30, 41, 59)       # Dark Slate #1E293B
    TEXT_WHITE = RGBColor(248, 250, 252) # Light White #F8FAFC
    TEXT_MUTED = RGBColor(148, 163, 184) # Slate Muted #94A3B8
    PRIMARY_CYAN = RGBColor(56, 189, 248)# Sky Cyan #38BDF8
    ACCENT_EMERALD = RGBColor(52, 211, 153) # Mint Emerald #34D399
    ACCENT_AMBER = RGBColor(251, 191, 36)   # Amber #FBBF24
    ACCENT_INDIGO = RGBColor(129, 140, 248) # Indigo #818CF8

    def apply_background(slide):
        bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
        bg.fill.solid()
        bg.fill.fore_color.rgb = BG_COLOR
        bg.line.fill.background()
        return bg

    def add_header(slide, title, category="EVENTSPHERE • MILESTONE 4 FINAL DEFENSE"):
        tb = slide.shapes.add_textbox(Inches(0.8), Inches(0.4), Inches(11.7), Inches(1.1))
        tf = tb.text_frame
        tf.word_wrap = True
        tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0

        p0 = tf.paragraphs[0]
        p0.text = category.upper()
        p0.font.size = Pt(11)
        p0.font.bold = True
        p0.font.color.rgb = PRIMARY_CYAN

        p1 = tf.add_paragraph()
        p1.text = title
        p1.font.size = Pt(26)
        p1.font.bold = True
        p1.font.color.rgb = TEXT_WHITE
        p1.space_before = Pt(4)

    # -------------------------------------------------------------------------
    # SLIDE 1: Title Slide
    # -------------------------------------------------------------------------
    slide1 = prs.slides.add_slide(blank_layout)
    apply_background(slide1)

    tb = slide1.shapes.add_textbox(Inches(1.0), Inches(2.0), Inches(11.3), Inches(3.8))
    tf = tb.text_frame
    tf.word_wrap = True

    p0 = tf.paragraphs[0]
    p0.text = "SMART EVENT PLANNING & RESOURCE MANAGEMENT SYSTEM"
    p0.font.size = Pt(14)
    p0.font.bold = True
    p0.font.color.rgb = PRIMARY_CYAN

    p1 = tf.add_paragraph()
    p1.text = "EventSphere"
    p1.font.size = Pt(50)
    p1.font.bold = True
    p1.font.color.rgb = TEXT_WHITE
    p1.space_before = Pt(10)

    p2 = tf.add_paragraph()
    p2.text = "Comprehensive Full-Stack Solution for Enterprise Event Scheduling, Ticketing, Budget Governance, and Operational Forecasting"
    p2.font.size = Pt(18)
    p2.font.color.rgb = TEXT_MUTED
    p2.space_before = Pt(12)

    p3 = tf.add_paragraph()
    p3.text = "Milestone 4 Final Project Presentation • React 18 | Django 5 | MySQL 8.0 | Docker"
    p3.font.size = Pt(13)
    p3.font.color.rgb = ACCENT_EMERALD
    p3.space_before = Pt(28)

    # -------------------------------------------------------------------------
    # SLIDE 2: Introduction & Executive Overview
    # -------------------------------------------------------------------------
    slide2 = prs.slides.add_slide(blank_layout)
    apply_background(slide2)
    add_header(slide2, "Executive Overview & Core Identity")

    cards_data = [
        ("Unified Ecosystem", "Consolidates scheduling, venues, resources, ticketing, and budgets into a single cohesive, high-performance platform.", PRIMARY_CYAN),
        ("Sub-Second Check-In", "Cryptographic QR code verification engine validating attendee badges in under 2.5 milliseconds at entrance gates.", ACCENT_EMERALD),
        ("Financial Governance", "Automated expense approval workflows with strict mathematical budget remaining enforcement and zero leakage.", ACCENT_AMBER),
        ("Operational Intelligence", "Machine learning and statistical demand forecasting anticipating future attendee counts and equipment needs.", ACCENT_INDIGO),
    ]
    for i, (ctitle, cdesc, col) in enumerate(cards_data):
        x = Inches(0.8 + (i * 2.95))
        card = slide2.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, Inches(1.8), Inches(2.8), Inches(4.8))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.5)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = f"0{i+1}"
        p.font.size = Pt(28)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = ctitle
        p2.font.size = Pt(16)
        p2.font.bold = True
        p2.font.color.rgb = TEXT_WHITE
        p2.space_before = Pt(14)

        p3 = tf.add_paragraph()
        p3.text = cdesc
        p3.font.size = Pt(12)
        p3.font.color.rgb = TEXT_MUTED
        p3.space_before = Pt(10)

    # -------------------------------------------------------------------------
    # SLIDE 3: Problem Statement
    # -------------------------------------------------------------------------
    slide3 = prs.slides.add_slide(blank_layout)
    apply_background(slide3)
    add_header(slide3, "Problem Statement: Enterprise Event Bottlenecks")

    problems = [
        ("Fragmented Management Tools", "Organizers use disjointed spreadsheets, paper forms, and isolated messaging apps, leading to communication breakdowns and data inconsistencies."),
        ("Venue Collisions & Double-Booking", "Lack of centralized schedule validation results in conflicting room reservations and resource overallocations during overlapping events."),
        ("Slow Gate Entry & Ticket Fraud", "Manual guestlist lookups create lengthy entrance queues, while paper tickets lack forgery prevention and duplicate-entry detection."),
        ("Budget Overruns & Blind Spending", "Expenses submitted post-event without pre-approval cause significant budget deficits and poor financial visibility for stakeholders."),
    ]
    for i, (title, desc) in enumerate(problems):
        y = Inches(1.8 + (i * 1.3))
        card = slide3.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), y, Inches(11.7), Inches(1.1))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = RGBColor(239, 68, 68) # Red
        card.line.width = Pt(1)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = f"•  {title}"
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = RGBColor(252, 165, 165)

        p2 = tf.add_paragraph()
        p2.text = f"   {desc}"
        p2.font.size = Pt(11.5)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(4)

    # -------------------------------------------------------------------------
    # SLIDE 4: Project Objectives
    # -------------------------------------------------------------------------
    slide4 = prs.slides.add_slide(blank_layout)
    apply_background(slide4)
    add_header(slide4, "Project Objectives & Architectural Pillars")

    objectives = [
        ("Centralized Platform", "Engineer a responsive React SPA unified with a Django REST API and live MySQL database for complete lifecycle management.", PRIMARY_CYAN),
        ("Automated Schedule Protection", "Implement atomic validation preventing venue scheduling overlaps and inventory shortages at database creation time.", ACCENT_EMERALD),
        ("High-Speed Digital Badging", "Generate unique sequential EVT tickets with QR tokens and millisecond-level check-in verification.", ACCENT_AMBER),
        ("Strict Financial Accounting", "Provide expense approval workflows ensuring Remaining Budget = Total Budget - Approved Expenses.", ACCENT_INDIGO),
        ("Dynamic Data Visualization", "Support interactive charts, filtered tabular reports, and one-click PDF & CSV exports with corporate formatting.", PRIMARY_CYAN),
        ("Predictive Operational Planning", "Analyze historical event attendance patterns to forecast equipment, space, and vendor capacity 6 months ahead.", ACCENT_EMERALD),
    ]
    for i, (otitle, odesc, col) in enumerate(objectives):
        col_idx = i % 2
        row_idx = i // 2
        x = Inches(0.8 + (col_idx * 5.95))
        y = Inches(1.8 + (row_idx * 1.7))

        card = slide4.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(5.75), Inches(1.5))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.2)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = otitle
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = odesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(4)

    # -------------------------------------------------------------------------
    # SLIDE 5: Existing vs. Proposed System
    # -------------------------------------------------------------------------
    slide5 = prs.slides.add_slide(blank_layout)
    apply_background(slide5)
    add_header(slide5, "Comparative Analysis: Traditional vs. EventSphere")

    # Table
    rows, cols = 6, 3
    table_shape = slide5.shapes.add_table(rows, cols, Inches(0.8), Inches(1.8), Inches(11.7), Inches(4.8))
    table = table_shape.table
    table.columns[0].width = Inches(3.2)
    table.columns[1].width = Inches(4.25)
    table.columns[2].width = Inches(4.25)

    headers = ["Functional Capability", "Traditional / Legacy Systems", "EventSphere Proposed Platform"]
    for c_idx, h_text in enumerate(headers):
        cell = table.cell(0, c_idx)
        cell.text = h_text
        cell.fill.solid()
        cell.fill.fore_color.rgb = RGBColor(51, 65, 85)
        for p in cell.text_frame.paragraphs:
            p.font.size = Pt(13)
            p.font.bold = True
            p.font.color.rgb = TEXT_WHITE

    comparison_data = [
        ("Venue & Scheduling", "Manual calendar entry; frequent collisions and double-booking errors.", "Real-time collision detection blocks overlapping venue schedules at API level."),
        ("Guest Check-In", "Slow manual paper lookup; high fraud rate with easily photocopied passes.", "Instant cryptographic QR scan (2.18ms) with duplicate-entry lockout."),
        ("Budget Governance", "Post-hoc expense tallying; frequent unapproved deficit spending.", "Pre-approval expense workflow enforcing mathematical remaining budget bounds."),
        ("Vendor Coordination", "Ad-hoc messaging, untracked contracts, and vague fulfillment dates.", "Structured vendor directories, linked event contracts, and service statuses."),
        ("Reporting & Forecasting", "Static, stale periodic summaries; zero forward-looking planning.", "Live MySQL aggregations, corporate PDF/CSV exports, and predictive demand AI."),
    ]
    for r_idx, (feat, leg, prop) in enumerate(comparison_data, start=1):
        table.cell(r_idx, 0).text = feat
        table.cell(r_idx, 1).text = leg
        table.cell(r_idx, 2).text = prop
        for c_idx in range(3):
            cell = table.cell(r_idx, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = CARD_BG
            for p in cell.text_frame.paragraphs:
                p.font.size = Pt(11)
                p.font.color.rgb = ACCENT_EMERALD if c_idx == 2 else (RGBColor(252, 165, 165) if c_idx == 1 else TEXT_WHITE)

    # -------------------------------------------------------------------------
    # SLIDE 6: Modern Full-Stack Technology Stack
    # -------------------------------------------------------------------------
    slide6 = prs.slides.add_slide(blank_layout)
    apply_background(slide6)
    add_header(slide6, "Modern Full-Stack Engineering Stack")

    tech_stack = [
        ("Frontend Engine", "React.js 18 & Vite 6", "Single Page Application architecture with fast HMR, Lucide icons, responsive CSS grids, and mobile touch targets.", PRIMARY_CYAN),
        ("Backend Framework", "Django 5 & Django REST Framework", "Modular viewsets, robust ORM, serializers, PBKDF2 authentication, and custom validation exceptions.", ACCENT_EMERALD),
        ("Relational Database", "MySQL 8.0 Server", "Enterprise ACID relational database with InnoDB engine, utf8mb4 charset, foreign keys, and B-Tree indexes.", ACCENT_AMBER),
        ("Document Generation", "ReportLab 4 & CSV Engine", "Two-pass canvas PDF generator dynamically calculating page numbers alongside Excel-ready UTF-8 BOM CSV export.", ACCENT_INDIGO),
        ("DevOps & Packaging", "Docker & Docker Compose", "Multi-stage Nginx + Python slim containers, healthchecks, bridge networking, and persistent host volumes.", PRIMARY_CYAN),
        ("CI/CD Pipeline", "GitHub Actions Automation", "Automated Python system checks, Django migrations, unit tests, Node build, and Docker Buildx pipelines.", ACCENT_EMERALD),
    ]
    for i, (cat, tech, desc, col) in enumerate(tech_stack):
        col_idx = i % 3
        row_idx = i // 3
        x = Inches(0.8 + (col_idx * 3.95))
        y = Inches(1.8 + (row_idx * 2.6))

        card = slide6.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(3.8), Inches(2.4))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.5)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = cat.upper()
        p.font.size = Pt(10)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = tech
        p2.font.size = Pt(15)
        p2.font.bold = True
        p2.font.color.rgb = TEXT_WHITE
        p2.space_before = Pt(6)

        p3 = tf.add_paragraph()
        p3.text = desc
        p3.font.size = Pt(10.5)
        p3.font.color.rgb = TEXT_MUTED
        p3.space_before = Pt(8)

    # -------------------------------------------------------------------------
    # SLIDE 7: System & Deployment Architecture (With Embedded PNG)
    # -------------------------------------------------------------------------
    slide7 = prs.slides.add_slide(blank_layout)
    apply_background(slide7)
    add_header(slide7, "Multi-Tier System & Container Architecture")

    # Embed system_architecture.png if available
    img_path = 'docs/system_architecture.png'
    if os.path.exists(img_path):
        slide7.shapes.add_picture(img_path, Inches(0.8), Inches(1.8), width=Inches(8.0))
    
    # Side description box
    side_card = slide7.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(9.0), Inches(1.8), Inches(3.5), Inches(5.1))
    side_card.fill.solid()
    side_card.fill.fore_color.rgb = CARD_BG
    side_card.line.color.rgb = PRIMARY_CYAN
    side_card.line.width = Pt(1.5)

    tf = side_card.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = "Key Architectural Highlights"
    p.font.size = Pt(15)
    p.font.bold = True
    p.font.color.rgb = PRIMARY_CYAN

    points = [
        "4-Tier Architecture: Client -> Nginx Reverse Proxy -> Django REST API -> MySQL Database.",
        "Stateless REST Endpoints: Scalable JSON communication with basic/session authentication.",
        "Docker Bridge Network: Isolated container-to-container communication on internal DNS.",
        "Persistent Volumes: Database files safe from container restarts via mysql_data host mount.",
        "Production Health Checks: Automated ping commands ensuring zero-downtime startup.",
    ]
    for pt in points:
        p_pt = tf.add_paragraph()
        p_pt.text = f"• {pt}"
        p_pt.font.size = Pt(10.5)
        p_pt.font.color.rgb = TEXT_MUTED
        p_pt.space_before = Pt(10)

    # -------------------------------------------------------------------------
    # SLIDE 8: Relational Database Design (With Embedded ERD PNG)
    # -------------------------------------------------------------------------
    slide8 = prs.slides.add_slide(blank_layout)
    apply_background(slide8)
    add_header(slide8, "Relational Database Design & Entity Relationships")

    erd_path = 'docs/database_schema.png'
    if os.path.exists(erd_path):
        slide8.shapes.add_picture(erd_path, Inches(0.8), Inches(1.8), width=Inches(8.0))

    side_card8 = slide8.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(9.0), Inches(1.8), Inches(3.5), Inches(5.1))
    side_card8.fill.solid()
    side_card8.fill.fore_color.rgb = CARD_BG
    side_card8.line.color.rgb = ACCENT_AMBER
    side_card8.line.width = Pt(1.5)

    tf8 = side_card8.text_frame
    tf8.word_wrap = True
    p8 = tf8.paragraphs[0]
    p8.text = "Schema Highlights"
    p8.font.size = Pt(15)
    p8.font.bold = True
    p8.font.color.rgb = ACCENT_AMBER

    db_points = [
        "16 Normalized Entities: Strict referential integrity using MySQL InnoDB foreign keys.",
        "Event Hub: Central entity connecting Venues (1:N), Budgets (1:1), Attendees (1:N), and Vendors (N:M).",
        "1:1 Badge Generation: Each registered Attendee is linked to exactly one Ticket with unique QR token.",
        "Atomic Allocations: Unique composite constraints prevent resource double-assignment.",
        "Financial Separation: Budgets and itemized Expenses maintain separate approved spend aggregations.",
    ]
    for pt in db_points:
        p_pt = tf8.add_paragraph()
        p_pt.text = f"• {pt}"
        p_pt.font.size = Pt(10.5)
        p_pt.font.color.rgb = TEXT_MUTED
        p_pt.space_before = Pt(10)

    # -------------------------------------------------------------------------
    # SLIDE 9: Core Operational Modules
    # -------------------------------------------------------------------------
    slide9 = prs.slides.add_slide(blank_layout)
    apply_background(slide9)
    add_header(slide9, "Core Operational Management: Events, Venues & Resources")

    modules9 = [
        ("Event Scheduling Engine", "Allows organizers to schedule multi-day conferences, workshops, and galas with category classifications, expected attendee counts, and assigned venues. Validates start and end timestamps automatically.", PRIMARY_CYAN),
        ("Smart Venue Collision Detection", "Monitors venue availability in real-time. If an organizer attempts to schedule an event at a venue that is already occupied during that time slot, the system rejects the creation with a clear conflict alert.", ACCENT_EMERALD),
        ("Resource Inventory Management", "Maintains active stock of audiovisual gear, projectors, stage furniture, and microphones. Decrements available stock atomically during allocation and restores stock on event cancellation.", ACCENT_AMBER),
        ("Over-Allocation Protection", "Enforces transactional checks preventing an organizer from requesting more equipment units than are physically available in inventory (HTTP 400 rejection).", ACCENT_INDIGO),
    ]
    for i, (mtitle, mdesc, col) in enumerate(modules9):
        col_idx = i % 2
        row_idx = i // 2
        x = Inches(0.8 + (col_idx * 5.95))
        y = Inches(1.8 + (row_idx * 2.5))

        card = slide9.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(5.75), Inches(2.3))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.2)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = mtitle
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = mdesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(6)

    # -------------------------------------------------------------------------
    # SLIDE 10: Attendee Badging & QR Check-In
    # -------------------------------------------------------------------------
    slide10 = prs.slides.add_slide(blank_layout)
    apply_background(slide10)
    add_header(slide10, "Digital Badging, QR Verification & Gate Access")

    gate_steps = [
        ("1. Registration & Ticket Provisioning", "Upon attendee registration, the backend automatically generates a sequential ticket ID (EVT1001) and a cryptographically unique 16-byte QR token.", PRIMARY_CYAN),
        ("2. Digital Badge Rendering", "Frontend dynamically generates a professional, high-contrast digital badge featuring QR code, attendee name, pass category (VIP/General), and event info.", ACCENT_EMERALD),
        ("3. Instant Gate Verification (2.18 ms)", "Gate staff scan the QR code via webcam or optical scanner. The indexed ticket lookup validates ticket status in under 2.5 milliseconds.", ACCENT_AMBER),
        ("4. Duplicate Entry & Fraud Lockout", "Once confirmed, the ticket transitions to USED. Any subsequent scan of the same ticket immediately triggers an ALREADY_CHECKED_IN lockout warning.", RGBColor(239, 68, 68)),
    ]
    for i, (gtitle, gdesc, col) in enumerate(gate_steps):
        y = Inches(1.8 + (i * 1.3))
        card = slide10.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), y, Inches(11.7), Inches(1.15))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = gtitle
        p.font.size = Pt(14)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = gdesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(3)

    # -------------------------------------------------------------------------
    # SLIDE 11: Financial Governance & Budgets
    # -------------------------------------------------------------------------
    slide11 = prs.slides.add_slide(blank_layout)
    apply_background(slide11)
    add_header(slide11, "Financial Governance: Budgets, Expenses & Sponsorships")

    finances = [
        ("Event Budget Allocation", "Organizers establish a formal master budget record for each event, tracking total allocated capital and utilization milestones.", PRIMARY_CYAN),
        ("Strict Expense Approvals", "Expenses are submitted in Pending status. Only authorized organizers can Approve or Reject expenses with attached administrative remarks.", ACCENT_EMERALD),
        ("Formula Integrity Proof", "Enforces Remaining = Total Budget - Approved Spend. Rejected or pending amounts are strictly excluded from spent calculations.", ACCENT_AMBER),
        ("Sponsorship Milestones", "Tracks pledges across Title, Platinum, and Gold tiers, recording milestone installment payments with real-time progress indicators.", ACCENT_INDIGO),
    ]
    for i, (ftitle, fdesc, col) in enumerate(finances):
        col_idx = i % 2
        row_idx = i // 2
        x = Inches(0.8 + (col_idx * 5.95))
        y = Inches(1.8 + (row_idx * 2.5))

        card = slide11.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(5.75), Inches(2.3))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.2)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = ftitle
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = fdesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(6)

    # -------------------------------------------------------------------------
    # SLIDE 12: Vendor Management
    # -------------------------------------------------------------------------
    slide12 = prs.slides.add_slide(blank_layout)
    apply_background(slide12)
    add_header(slide12, "Vendor Contracting & Operations Ecosystem")

    vendors = [
        ("Vendor Master Directory", "Maintains approved suppliers organized by service category (Catering, Audiovisual, Staging, Security, Logistics) with contact persons and verification status.", PRIMARY_CYAN),
        ("Contract Schedules & Assignments", "Links vendors to specific event schedules, establishing agreed contract values, service start/end dates, and fulfillment deliverables.", ACCENT_EMERALD),
        ("Performance Metrics", "Evaluates vendor delivery across events, aggregating total contract values and active assignment counts.", ACCENT_AMBER),
        ("Automated Alerts & Notifications", "Issues operational notifications to coordinators and vendors regarding assignment confirmations and schedule updates.", ACCENT_INDIGO),
    ]
    for i, (vtitle, vdesc, col) in enumerate(vendors):
        col_idx = i % 2
        row_idx = i // 2
        x = Inches(0.8 + (col_idx * 5.95))
        y = Inches(1.8 + (row_idx * 2.5))

        card = slide12.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(5.75), Inches(2.3))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.2)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = vtitle
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = vdesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(6)

    # -------------------------------------------------------------------------
    # SLIDE 13: Analytics & Reporting
    # -------------------------------------------------------------------------
    slide13 = prs.slides.add_slide(blank_layout)
    apply_background(slide13)
    add_header(slide13, "Analytics & Corporate PDF / CSV Reporting Engine")

    rep_features = [
        ("Live MySQL Aggregations", "Aggregates real-time data across Event Performance, Attendee Registrations, Budget Financials, and Vendor Engagements without stale caching.", PRIMARY_CYAN),
        ("Multi-Dimensional Filtering", "Allows slicing data by event, custom date ranges (start/end dates), pass tier, and lifecycle status (Upcoming, Ongoing, Completed).", ACCENT_EMERALD),
        ("Two-Pass Corporate PDF Generator", "Uses ReportLab Flowables and custom NumberedCanvas to dynamically compute and stamp Page X of Y footers and corporate headers.", ACCENT_AMBER),
        ("Excel-Compatible CSV Export", "Outputs spreadsheets encoded with UTF-8 BOM, ensuring seamless character rendering in Microsoft Excel without encoding glitches.", ACCENT_INDIGO),
    ]
    for i, (rtitle, rdesc, col) in enumerate(rep_features):
        col_idx = i % 2
        row_idx = i // 2
        x = Inches(0.8 + (col_idx * 5.95))
        y = Inches(1.8 + (row_idx * 2.5))

        card = slide13.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(5.75), Inches(2.3))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.2)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = rtitle
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = rdesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(6)

    # -------------------------------------------------------------------------
    # SLIDE 14: Resource Optimization & Forecasting
    # -------------------------------------------------------------------------
    slide14 = prs.slides.add_slide(blank_layout)
    apply_background(slide14)
    add_header(slide14, "Resource Optimization & Operational Demand Forecasting")

    opt_features = [
        ("Real-Time Capacity Optimization", "Monitors venue occupancy ratios and highlights under-utilized physical spaces across all booked dates.", PRIMARY_CYAN),
        ("Conflict & Bottleneck Alerts", "Identifies simultaneous demand peaks for high-value equipment (microphones, screens) and suggests alternative inventory.", ACCENT_EMERALD),
        ("Attendance Forecasting Model", "Analyzes historical registration trends and category preferences to predict turnout for upcoming scheduled events.", ACCENT_AMBER),
        ("6-Month Procurement Projections", "Forecasts future equipment demand curves and venue capacity requirements to guide contracting months in advance.", ACCENT_INDIGO),
    ]
    for i, (otitle, odesc, col) in enumerate(opt_features):
        col_idx = i % 2
        row_idx = i // 2
        x = Inches(0.8 + (col_idx * 5.95))
        y = Inches(1.8 + (row_idx * 2.5))

        card = slide14.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, Inches(5.75), Inches(2.3))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.2)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = otitle
        p.font.size = Pt(15)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = odesc
        p2.font.size = Pt(11)
        p2.font.color.rgb = TEXT_MUTED
        p2.space_before = Pt(6)

    # -------------------------------------------------------------------------
    # SLIDE 15: Quality Assurance & 10k Scalability
    # -------------------------------------------------------------------------
    slide15 = prs.slides.add_slide(blank_layout)
    apply_background(slide15)
    add_header(slide15, "Quality Assurance, Security & 10,000+ Scalability Results")

    metrics = [
        ("33 / 33", "E2E Workflows Passed", "100.0% pass rate across all 8 core modules in live testing.", PRIMARY_CYAN),
        ("526 ms", "Average API Latency", "Measured across 30 REST endpoints with 0.0% error rate.", ACCENT_EMERALD),
        ("4,808", "Records / Sec Ingestion", "10,000 attendee records bulk-inserted in 2.08 seconds.", ACCENT_AMBER),
        ("2.18 ms", "QR Verification Time", "Instant indexed ticket validation and gate check-in.", ACCENT_INDIGO),
    ]
    for i, (mval, mlbl, mdesc, col) in enumerate(metrics):
        x = Inches(0.8 + (i * 2.95))
        card = slide15.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, Inches(1.8), Inches(2.8), Inches(4.8))
        card.fill.solid()
        card.fill.fore_color.rgb = CARD_BG
        card.line.color.rgb = col
        card.line.width = Pt(1.5)

        tf = card.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = mval
        p.font.size = Pt(32)
        p.font.bold = True
        p.font.color.rgb = col

        p2 = tf.add_paragraph()
        p2.text = mlbl
        p2.font.size = Pt(15)
        p2.font.bold = True
        p2.font.color.rgb = TEXT_WHITE
        p2.space_before = Pt(10)

        p3 = tf.add_paragraph()
        p3.text = mdesc
        p3.font.size = Pt(11)
        p3.font.color.rgb = TEXT_MUTED
        p3.space_before = Pt(12)

        p4 = tf.add_paragraph()
        p4.text = "VERIFIED IN QA HARNESS"
        p4.font.size = Pt(9)
        p4.font.bold = True
        p4.font.color.rgb = col
        p4.space_before = Pt(20)

    # -------------------------------------------------------------------------
    # SLIDE 16: Conclusion & Production Readiness
    # -------------------------------------------------------------------------
    slide16 = prs.slides.add_slide(blank_layout)
    apply_background(slide16)
    add_header(slide16, "Conclusion: Production Readiness & Future Horizons")

    card16 = slide16.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.8), Inches(11.7), Inches(4.8))
    card16.fill.solid()
    card16.fill.fore_color.rgb = CARD_BG
    card16.line.color.rgb = ACCENT_EMERALD
    card16.line.width = Pt(2)

    tf16 = card16.text_frame
    tf16.word_wrap = True
    p = tf16.paragraphs[0]
    p.text = "Production Readiness Verification Complete"
    p.font.size = Pt(20)
    p.font.bold = True
    p.font.color.rgb = ACCENT_EMERALD

    final_points = [
        "Full Operational Integrity: All Milestone 1 to Milestone 4 features completely implemented, integrated, and verified.",
        "Zero-Mock Backend: Every data point, report metric, and forecast projection derives from live MySQL relational queries.",
        "Deployment-Ready: Production Dockerfiles, docker-compose orchestration, and GitHub Actions CI/CD pipelines fully authored.",
        "Comprehensive Documentation: Full REST API specification, deployment manual, organizer guide, and testing reports delivered.",
        "Future Enhancements: Potential additions include native mobile app scanner, RFID gate turnstiles, and automated payment gateway webhooks.",
    ]
    for pt in final_points:
        p_pt = tf16.add_paragraph()
        p_pt.text = f"✔  {pt}"
        p_pt.font.size = Pt(13)
        p_pt.font.color.rgb = TEXT_WHITE
        p_pt.space_before = Pt(14)

    output_path = 'docs/EventSphere_Final_Presentation.pptx'
    prs.save(output_path)
    print(f"✓ Created {output_path} (16 slides)")

if __name__ == '__main__':
    create_presentation()
