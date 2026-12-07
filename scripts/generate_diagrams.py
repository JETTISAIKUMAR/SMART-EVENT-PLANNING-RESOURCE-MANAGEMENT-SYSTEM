"""
Generate High-Resolution Architecture and ERD Diagrams for EventSphere
Outputs:
1. docs/system_architecture.png
2. docs/deployment_architecture.png
3. docs/database_schema.png
"""

import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches

os.makedirs('docs', exist_ok=True)

def generate_system_architecture():
    fig, ax = plt.subplots(figsize=(16, 12), dpi=300)
    ax.set_xlim(0, 16)
    ax.set_ylim(0, 12)
    ax.axis('off')

    # Background
    fig.patch.set_facecolor('#0F172A')
    ax.set_facecolor('#0F172A')

    # Title
    ax.text(8, 11.4, "EventSphere — System Architecture & Data Flow", 
            ha='center', va='center', fontsize=22, fontweight='bold', color='#F8FAFC', fontfamily='sans-serif')
    ax.text(8, 11.0, "Smart Event Planning & Resource Management System • End-to-End Modular Flow", 
            ha='center', va='center', fontsize=12, color='#94A3B8', fontfamily='sans-serif')

    # 1. User / Client Layer
    box_user = patches.FancyBboxPatch((1.0, 9.4), 14.0, 1.2, boxstyle="round,pad=0.2", 
                                      facecolor='#1E293B', edgecolor='#38BDF8', linewidth=2)
    ax.add_patch(box_user)
    ax.text(1.5, 10.0, "CLIENT / USER ACTORS", fontsize=11, fontweight='bold', color='#38BDF8')
    ax.text(8.0, 10.0, "Event Organizers (Admin)  •  Regular Attendees  •  Gate Staff / Ushers (QR Scanner)  •  Sponsors & Vendors", 
            fontsize=12, color='#E2E8F0', ha='center', va='center')

    # Arrow Down
    ax.annotate('', xy=(8, 8.8), xytext=(8, 9.4),
                arrowprops=dict(facecolor='#38BDF8', edgecolor='#38BDF8', width=2, headwidth=8))

    # 2. Frontend Layer (React 18 + Vite)
    box_fe = patches.FancyBboxPatch((1.0, 7.4), 14.0, 1.4, boxstyle="round,pad=0.2", 
                                    facecolor='#1E293B', edgecolor='#818CF8', linewidth=2)
    ax.add_patch(box_fe)
    ax.text(1.5, 8.4, "FRONTEND APPLICATION LAYER (React 18 Single Page App)", fontsize=11, fontweight='bold', color='#818CF8')
    ax.text(8.0, 8.1, "React.js 18 • Vite 6 Build Engine • Lucide Icons • HTML5-QRCode Scanner • Canvas/QR Rendering", 
            fontsize=11, color='#C7D2FE', ha='center', fontweight='bold')
    ax.text(8.0, 7.7, "Pages: Dashboard | Events | Attendees & Badges | Venues & Resources | Budgets & Expenses | Vendors | Reports | Optimization | Forecasting", 
            fontsize=9.5, color='#94A3B8', ha='center')

    # Arrow Down
    ax.annotate('', xy=(8, 6.8), xytext=(8, 7.4),
                arrowprops=dict(facecolor='#818CF8', edgecolor='#818CF8', width=2, headwidth=8))
    ax.text(8.2, 7.1, "HTTP / REST JSON (Session & Basic Auth)", fontsize=9, color='#CBD5E1')

    # 3. Backend & Business Logic Layer (Django 5 + DRF)
    box_be = patches.FancyBboxPatch((1.0, 2.4), 14.0, 4.4, boxstyle="round,pad=0.2", 
                                    facecolor='#1E293B', edgecolor='#34D399', linewidth=2)
    ax.add_patch(box_be)
    ax.text(1.5, 6.4, "BACKEND SERVICES & BUSINESS LOGIC (Django 5 REST Framework)", fontsize=11, fontweight='bold', color='#34D399')
    
    # Modules Grid inside Backend
    modules = [
        ("Authentication & Access", "PBKDF2/SHA256, RBAC,\nSession & Basic Auth", 1.5, 4.8),
        ("Event Scheduling", "Venue assignment,\nCollision validation", 4.3, 4.8),
        ("Attendee & QR Code", "EVT sequential IDs,\nAuto QR generation", 7.1, 4.8),
        ("QR Check-in & Gate", "Instant validation (2ms),\nDuplicate check-in blocks", 9.9, 4.8),
        ("Vendor & Contracts", "Service categories,\nEvent allocations", 12.7, 4.8),
        
        ("Budget & Expenses", "Approval workflow,\nUtil = Spend/Budget", 1.5, 3.1),
        ("Sponsorship Engine", "Milestone tracking,\nPledges & payments", 4.3, 3.1),
        ("Notification Center", "Real-time alerts,\nSMTP console/email", 7.1, 3.1),
        ("Analytics & Reports", "Live MySQL aggregations,\nReportLab PDF & CSV", 9.9, 3.1),
        ("Forecasting & AI", "Attendance projection,\nDemand optimization", 12.7, 3.1),
    ]

    for title, desc, x, y in modules:
        m_box = patches.FancyBboxPatch((x, y), 2.5, 1.3, boxstyle="round,pad=0.1", 
                                       facecolor='#0F172A', edgecolor='#475569', linewidth=1)
        ax.add_patch(m_box)
        ax.text(x + 1.25, y + 0.95, title, fontsize=9, fontweight='bold', color='#38BDF8', ha='center')
        ax.text(x + 1.25, y + 0.45, desc, fontsize=7.5, color='#94A3B8', ha='center')

    # Arrow Down
    ax.annotate('', xy=(8, 1.8), xytext=(8, 2.4),
                arrowprops=dict(facecolor='#34D399', edgecolor='#34D399', width=2, headwidth=8))
    ax.text(8.2, 2.1, "Django ORM / PyMySQL Connector", fontsize=9, color='#CBD5E1')

    # 4. Persistence Layer (MySQL 8.0)
    box_db = patches.FancyBboxPatch((1.0, 0.4), 14.0, 1.4, boxstyle="round,pad=0.2", 
                                    facecolor='#1E293B', edgecolor='#FBBF24', linewidth=2)
    ax.add_patch(box_db)
    ax.text(1.5, 1.4, "DATA PERSISTENCE & STORAGE LAYER (MySQL 8.0 Engine)", fontsize=11, fontweight='bold', color='#FBBF24')
    ax.text(8.0, 1.1, "MySQL 8.0 Database (eventsphere_db) • InnoDB Engine • utf8mb4 Charset", 
            fontsize=11, color='#FDE68A', ha='center', fontweight='bold')
    ax.text(8.0, 0.7, "16 Relational Tables • Foreign Key Constraints • Atomic Transactions • B-Tree Indexes • Docker Persistent Volume", 
            fontsize=9.5, color='#94A3B8', ha='center')

    plt.tight_layout()
    plt.savefig('docs/system_architecture.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
    plt.close()
    print("✓ Created docs/system_architecture.png")


def generate_deployment_architecture():
    fig, ax = plt.subplots(figsize=(16, 11), dpi=300)
    ax.set_xlim(0, 16)
    ax.set_ylim(0, 11)
    ax.axis('off')

    fig.patch.set_facecolor('#0F172A')
    ax.set_facecolor('#0F172A')

    # Title
    ax.text(8, 10.4, "EventSphere — Docker Container Deployment Architecture", 
            ha='center', va='center', fontsize=22, fontweight='bold', color='#F8FAFC')
    ax.text(8, 10.0, "Isolated Multi-Container Topology • Reverse Proxy • Health Checks • Persistent Storage", 
            ha='center', va='center', fontsize=12, color='#94A3B8')

    # Outer Docker Network Box
    box_net = patches.FancyBboxPatch((0.8, 1.2), 14.4, 8.2, boxstyle="round,pad=0.2", 
                                    facecolor='#111827', edgecolor='#0284C7', linewidth=2, linestyle='--')
    ax.add_patch(box_net)
    ax.text(1.2, 9.0, "DOCKER BRIDGE NETWORK: eventsphere-network", fontsize=11, fontweight='bold', color='#38BDF8')

    # 1. Client Browser Box (External)
    box_client = patches.FancyBboxPatch((1.2, 7.0), 3.0, 1.6, boxstyle="round,pad=0.2", 
                                        facecolor='#1E293B', edgecolor='#38BDF8', linewidth=2)
    ax.add_patch(box_client)
    ax.text(2.7, 8.1, "Client Browser", fontsize=12, fontweight='bold', color='#38BDF8', ha='center')
    ax.text(2.7, 7.5, "HTTP Port 80 / 5173\nDesktop / Tablet / Mobile", fontsize=9, color='#CBD5E1', ha='center')

    # Arrow from Client to Frontend
    ax.annotate('', xy=(5.2, 7.8), xytext=(4.2, 7.8),
                arrowprops=dict(facecolor='#38BDF8', edgecolor='#38BDF8', width=2, headwidth=8))
    ax.text(4.7, 8.1, "HTTP", fontsize=9, color='#38BDF8', ha='center')

    # 2. Frontend Container (Nginx)
    box_fe = patches.FancyBboxPatch((5.2, 6.2), 4.2, 2.8, boxstyle="round,pad=0.2", 
                                    facecolor='#1E293B', edgecolor='#818CF8', linewidth=2)
    ax.add_patch(box_fe)
    ax.text(7.3, 8.5, "eventsphere-frontend", fontsize=12, fontweight='bold', color='#818CF8', ha='center')
    ax.text(7.3, 8.0, "Nginx Alpine (Port 80)", fontsize=10, color='#C7D2FE', ha='center')
    ax.text(7.3, 7.2, "• Serves React SPA Bundle (/)\n• Reverse Proxy (/api/ -> backend)\n• Reverse Proxy (/admin/)\n• Static asset gzip & caching", 
            fontsize=8.5, color='#94A3B8', ha='center')

    # Arrow from Frontend to Backend
    ax.annotate('', xy=(10.4, 7.8), xytext=(9.4, 7.8),
                arrowprops=dict(facecolor='#818CF8', edgecolor='#818CF8', width=2, headwidth=8))
    ax.text(9.9, 8.1, "Proxy /api", fontsize=9, color='#818CF8', ha='center')

    # 3. Backend Container (Django + Gunicorn)
    box_be = patches.FancyBboxPatch((10.4, 5.0), 4.4, 4.0, boxstyle="round,pad=0.2", 
                                    facecolor='#1E293B', edgecolor='#34D399', linewidth=2)
    ax.add_patch(box_be)
    ax.text(12.6, 8.5, "eventsphere-backend", fontsize=12, fontweight='bold', color='#34D399', ha='center')
    ax.text(12.6, 8.0, "Django 5 + Gunicorn (Port 8000)", fontsize=10, color='#A7F3D0', ha='center')
    ax.text(12.6, 6.8, "• 3 Gunicorn WSGI Workers\n• Entrypoint migration runner\n• Static file collection\n• Healthcheck: /api/health/\n• PDF & CSV Generation", 
            fontsize=8.5, color='#94A3B8', ha='center')

    # Arrow from Backend to MySQL
    ax.annotate('', xy=(12.6, 3.8), xytext=(12.6, 5.0),
                arrowprops=dict(facecolor='#34D399', edgecolor='#34D399', width=2, headwidth=8))
    ax.text(13.2, 4.4, "TCP 3306", fontsize=9, color='#34D399', ha='left')

    # 4. MySQL Container
    box_db = patches.FancyBboxPatch((10.4, 1.6), 4.4, 2.2, boxstyle="round,pad=0.2", 
                                    facecolor='#1E293B', edgecolor='#FBBF24', linewidth=2)
    ax.add_patch(box_db)
    ax.text(12.6, 3.3, "eventsphere-db", fontsize=12, fontweight='bold', color='#FBBF24', ha='center')
    ax.text(12.6, 2.8, "MySQL 8.0 Engine (Port 3306)", fontsize=10, color='#FDE68A', ha='center')
    ax.text(12.6, 2.1, "• Healthcheck: mysqladmin ping\n• Database: eventsphere_db\n• Charset: utf8mb4_unicode_ci", 
            fontsize=8.5, color='#94A3B8', ha='center')

    # 5. Persistent Volume
    box_vol = patches.FancyBboxPatch((5.2, 1.6), 4.2, 2.2, boxstyle="round,pad=0.2", 
                                     facecolor='#1E293B', edgecolor='#F59E0B', linewidth=1.5, linestyle=':')
    ax.add_patch(box_vol)
    ax.text(7.3, 3.3, "Persistent Docker Volumes", fontsize=11, fontweight='bold', color='#F59E0B', ha='center')
    ax.text(7.3, 2.5, "• mysql_data -> /var/lib/mysql\n• static_volume -> /app/staticfiles\n• media_volume -> /app/media", 
            fontsize=9, color='#CBD5E1', ha='center')

    # Arrow from DB to Volume
    ax.annotate('', xy=(9.4, 2.7), xytext=(10.4, 2.7),
                arrowprops=dict(facecolor='#F59E0B', edgecolor='#F59E0B', width=2, headwidth=8))
    ax.text(9.9, 3.0, "Storage", fontsize=9, color='#F59E0B', ha='center')

    # CI/CD Box at Bottom
    box_ci = patches.FancyBboxPatch((0.8, 0.2), 14.4, 0.8, boxstyle="round,pad=0.1", 
                                    facecolor='#1E293B', edgecolor='#94A3B8', linewidth=1)
    ax.add_patch(box_ci)
    ax.text(8.0, 0.6, "CI/CD PIPELINE: GitHub Actions (.github/workflows/ci-cd.yml)  ->  Automated Test Matrix  ->  Docker Buildx  ->  Deploy", 
            fontsize=10, fontweight='bold', color='#E2E8F0', ha='center', va='center')

    plt.tight_layout()
    plt.savefig('docs/deployment_architecture.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
    plt.close()
    print("✓ Created docs/deployment_architecture.png")


def generate_database_schema():
    fig, ax = plt.subplots(figsize=(18, 14), dpi=300)
    ax.set_xlim(0, 18)
    ax.set_ylim(0, 14)
    ax.axis('off')

    fig.patch.set_facecolor('#0F172A')
    ax.set_facecolor('#0F172A')

    # Title
    ax.text(9, 13.5, "EventSphere — Entity Relationship Diagram (ERD)", 
            ha='center', va='center', fontsize=22, fontweight='bold', color='#F8FAFC')
    ax.text(9, 13.1, "Verified Django ORM Models & MySQL Relational Schema (16 Core Entities)", 
            ha='center', va='center', fontsize=12, color='#94A3B8')

    # Entity definition: (title, [fields], x, y, width, height, border_color)
    tables = [
        # Center: Event
        ("planner_event", [
            "PK id : BigAutoField",
            "FK venue_id : ForeignKey(Venue)",
            "FK created_by_id : ForeignKey(User)",
            "name : CharField(200)",
            "event_type : CharField(50)",
            "start_at : DateTimeField",
            "end_at : DateTimeField",
            "expected_attendees : Int",
            "budget : Decimal(12,2)",
            "status : CharField(50)",
        ], 7.0, 6.8, 4.0, 3.2, '#38BDF8'),

        # Left Top: Venue
        ("planner_venue", [
            "PK id : BigAutoField",
            "name : CharField(150)",
            "location : CharField(255)",
            "capacity : PositiveInt",
            "contact_email : EmailField",
            "contact_phone : CharField(20)",
        ], 1.5, 9.8, 3.8, 2.2, '#818CF8'),

        # Left Mid: Resource & Allocation
        ("planner_resource", [
            "PK id : BigAutoField",
            "name : CharField(100)",
            "resource_type : CharField(50)",
            "total_quantity : PositiveInt",
            "available_quantity : PositiveInt",
        ], 1.5, 6.8, 3.8, 2.2, '#A78BFA'),

        ("planner_resourceallocation", [
            "PK id : BigAutoField",
            "FK event_id : ForeignKey(Event)",
            "FK resource_id : ForeignKey(Resource)",
            "quantity : PositiveInt",
            "created_at : DateTimeField",
        ], 1.5, 3.8, 3.8, 2.2, '#C084FC'),

        # Right Top: Attendees & Tickets
        ("planner_attendee", [
            "PK id : BigAutoField",
            "FK event_id : ForeignKey(Event)",
            "name : CharField(200)",
            "email : EmailField",
            "phone : CharField(20)",
            "category : CharField(50)",
            "status : CharField(50)",
            "check_in_status : CharField(50)",
            "ticket_number : CharField(50)",
        ], 12.7, 9.2, 3.8, 3.0, '#34D399'),

        ("planner_ticket", [
            "PK id : BigAutoField",
            "FK attendee_id : OneToOne(Attendee)",
            "ticket_id : CharField(50) [EVT...]",
            "qr_token : CharField(100)",
            "status : CharField(20) [VALID/USED]",
            "verified_at : DateTimeField",
        ], 12.7, 6.2, 3.8, 2.4, '#10B981'),

        ("planner_attendance", [
            "PK id : BigAutoField",
            "FK attendee_id : ForeignKey(Attendee)",
            "FK event_id : ForeignKey(Event)",
            "FK ticket_id : ForeignKey(Ticket)",
            "status : CharField(20) [PRESENT]",
            "checked_in_at : DateTimeField",
            "location : CharField(100)",
        ], 12.7, 3.2, 3.8, 2.4, '#059669'),

        # Bottom Left: Budget & Expenses
        ("planner_budget", [
            "PK id : BigAutoField",
            "FK event_id : OneToOne(Event)",
            "total_budget : Decimal(12,2)",
            "allocated_at : DateTimeField",
        ], 1.5, 0.8, 3.8, 2.0, '#FBBF24'),

        ("planner_expense", [
            "PK id : BigAutoField",
            "FK event_id : ForeignKey(Event)",
            "title : CharField(200)",
            "category : CharField(50)",
            "amount : Decimal(12,2)",
            "payment_status : CharField(50)",
            "approval_status : CharField(50)",
        ], 6.0, 0.8, 3.8, 2.4, '#F59E0B'),

        # Bottom Right: Vendor & Sponsorship
        ("planner_vendor", [
            "PK id : BigAutoField",
            "vendor_name : CharField(150)",
            "service_category : CharField(100)",
            "email : EmailField",
            "phone : CharField(20)",
            "approval_status : CharField(50)",
        ], 10.5, 0.8, 3.4, 2.0, '#EC4899'),

        ("planner_vendorassignment", [
            "PK id : BigAutoField",
            "FK vendor_id : ForeignKey(Vendor)",
            "FK event_id : ForeignKey(Event)",
            "agreed_amount : Decimal(12,2)",
            "assignment_status : CharField(50)",
        ], 14.3, 0.8, 3.2, 2.0, '#F43F5E'),

        # Top Mid: User / Auth
        ("auth_user", [
            "PK id : AutoField",
            "username : CharField(150)",
            "email : EmailField",
            "password : CharField(128) [PBKDF2]",
            "is_staff : BooleanField",
            "is_superuser : BooleanField",
        ], 7.0, 10.8, 4.0, 2.0, '#E2E8F0'),
    ]

    for title, fields, x, y, w, h, col in tables:
        # Table container
        box = patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.1", 
                                     facecolor='#1E293B', edgecolor=col, linewidth=1.8)
        ax.add_patch(box)
        # Header banner
        header = patches.FancyBboxPatch((x, y + h - 0.45), w, 0.45, boxstyle="round,pad=0.05", 
                                        facecolor=col, edgecolor=col, linewidth=1)
        ax.add_patch(header)
        ax.text(x + w/2, y + h - 0.25, title, fontsize=9.5, fontweight='bold', color='#0F172A', ha='center', va='center')
        
        # Field lines
        for i, field in enumerate(fields):
            line_y = y + h - 0.75 - (i * 0.22)
            f_col = '#38BDF8' if 'PK' in field else ('#FBBF24' if 'FK' in field else '#E2E8F0')
            ax.text(x + 0.15, line_y, field, fontsize=7.2, color=f_col, va='center', fontfamily='monospace')

    # Relationships Connectors
    # 1. User -> Event
    ax.annotate('', xy=(9.0, 10.0), xytext=(9.0, 10.8),
                arrowprops=dict(facecolor='#94A3B8', edgecolor='#94A3B8', width=1.2, headwidth=5))
    # 2. Venue -> Event
    ax.annotate('', xy=(7.0, 8.5), xytext=(5.3, 10.5),
                arrowprops=dict(facecolor='#818CF8', edgecolor='#818CF8', width=1.2, headwidth=5))
    # 3. Event -> Attendee
    ax.annotate('', xy=(12.7, 10.0), xytext=(11.0, 8.5),
                arrowprops=dict(facecolor='#34D399', edgecolor='#34D399', width=1.2, headwidth=5))
    # 4. Attendee -> Ticket (1:1)
    ax.annotate('', xy=(14.6, 8.6), xytext=(14.6, 9.2),
                arrowprops=dict(facecolor='#10B981', edgecolor='#10B981', width=1.2, headwidth=5))
    # 5. Event -> Budget (1:1)
    ax.annotate('', xy=(3.5, 2.8), xytext=(7.5, 6.8),
                arrowprops=dict(facecolor='#FBBF24', edgecolor='#FBBF24', width=1.2, headwidth=5))
    # 6. Event -> Expense (1:N)
    ax.annotate('', xy=(7.8, 3.2), xytext=(8.5, 6.8),
                arrowprops=dict(facecolor='#F59E0B', edgecolor='#F59E0B', width=1.2, headwidth=5))
    # 7. Event -> ResourceAllocation
    ax.annotate('', xy=(5.3, 5.0), xytext=(7.0, 7.5),
                arrowprops=dict(facecolor='#C084FC', edgecolor='#C084FC', width=1.2, headwidth=5))
    # 8. Event -> VendorAssignment
    ax.annotate('', xy=(14.5, 2.8), xytext=(10.5, 6.8),
                arrowprops=dict(facecolor='#F43F5E', edgecolor='#F43F5E', width=1.2, headwidth=5))

    plt.tight_layout()
    plt.savefig('docs/database_schema.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
    plt.close()
    print("✓ Created docs/database_schema.png")

if __name__ == '__main__':
    generate_system_architecture()
    generate_deployment_architecture()
    generate_database_schema()
    print("All diagrams generated successfully!")
