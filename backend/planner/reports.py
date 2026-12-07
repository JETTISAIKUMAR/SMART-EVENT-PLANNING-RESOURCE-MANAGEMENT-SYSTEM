import io
import csv
from datetime import datetime, date
from decimal import Decimal
from django.utils import timezone
from django.db.models import Sum, Count, Q
from django.http import HttpResponse

from .models import (
    Event, Venue, Resource, ResourceAllocation, 
    Attendee, Attendance, Ticket, Budget, Expense, 
    Vendor, VendorAssignment, VendorContract
)

# ReportLab imports for professional PDF generation
from reportlab.lib.pagesizes import letter, A4, landscape
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas


class NumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas to dynamically compute and print 'Page X of Y' in footers.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_number(num_pages)
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

    def draw_page_number(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        
        # Draw bottom footer line
        width, height = self._pagesize
        self.setStrokeColor(colors.HexColor("#CBD5E1"))
        self.setLineWidth(0.5)
        self.line(36, 28, width - 36, 28)
        
        footer_text = "EventSphere — Smart Event Planning & Resource Management System • Confidential & Proprietary"
        self.drawString(36, 16, footer_text)
        
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(width - 36, 16, page_str)
        self.restoreState()


def parse_date_param(val):
    if not val:
        return None
    val_str = str(val).strip()
    if val_str.lower() in ['', 'none', 'null', 'undefined']:
        return None
    for fmt in ('%Y-%m-%d', '%d-%m-%Y', '%Y/%m/%d', '%d/%m/%Y'):
        try:
            return datetime.strptime(val_str, fmt).date()
        except ValueError:
            continue
    return None


def generate_report_data(
    report_type='all',
    event_id=None,
    start_date=None,
    end_date=None,
    status=None,
    category=None,
    search=None
):
    """
    Main aggregator for Milestone 4 Day 2 Reporting & Data Visualization.
    Queries live MySQL database across Events, Attendees, Budgets, and Vendors.
    Respects event filtering, date ranges, status/category filters, and search.
    """
    # Normalize report_type aliases
    rt = str(report_type).lower().strip() if report_type else 'all'
    if rt in ['budget', 'budgets', 'budget_report', 'event_budget']:
        report_type = 'budgets'
    elif rt in ['event', 'events', 'event_performance']:
        report_type = 'events'
    elif rt in ['attendee', 'attendees', 'attendee_registration']:
        report_type = 'attendees'
    elif rt in ['vendor', 'vendors', 'vendor_performance']:
        report_type = 'vendors'

    now = timezone.now()
    d_start = parse_date_param(start_date)
    d_end = parse_date_param(end_date)
    
    # Date range validation
    date_error = None
    if d_start and d_end and d_end < d_start:
        date_error = "End date cannot be earlier than start date."

    # Normalized event_id filter
    is_event_filtered = False
    clean_event_id = None
    if event_id and str(event_id).strip().lower() not in ['all', '', 'none', 'null']:
        clean_event_id = str(event_id).strip()
        is_event_filtered = True

    # -------------------------------------------------------------------------
    # 1. Base Querysets
    # -------------------------------------------------------------------------
    events_qs = Event.objects.all().select_related('venue').order_by('start_at')
    if is_event_filtered:
        if clean_event_id.isdigit():
            events_qs = events_qs.filter(id=int(clean_event_id))
        else:
            events_qs = events_qs.filter(name__icontains=clean_event_id)

    if d_start:
        events_qs = events_qs.filter(start_at__date__gte=d_start)
    if d_end:
        events_qs = events_qs.filter(start_at__date__lte=d_end)

    if search:
        events_qs = events_qs.filter(
            Q(name__icontains=search) |
            Q(event_type__icontains=search) |
            Q(venue__name__icontains=search) |
            Q(venue__location__icontains=search)
        )

    # -------------------------------------------------------------------------
    # 2. EVENT PERFORMANCE REPORT
    # -------------------------------------------------------------------------
    ev_perf_qs = events_qs
    if status and str(status).strip().lower() not in ['all', '', 'none']:
        st_clean = str(status).strip()
        if st_clean.lower() == 'upcoming':
            ev_perf_qs = ev_perf_qs.filter(start_at__gte=now).exclude(status__in=['Cancelled', 'Completed'])
        elif st_clean.lower() == 'ongoing':
            ev_perf_qs = ev_perf_qs.filter(
                Q(status='In Progress') | (Q(start_at__lte=now, end_at__gte=now) & ~Q(status__in=['Cancelled', 'Completed']))
            )
        elif st_clean.lower() == 'completed':
            ev_perf_qs = ev_perf_qs.filter(Q(status='Completed') | (Q(end_at__lt=now) & ~Q(status='Cancelled')))
        elif st_clean.lower() == 'cancelled':
            ev_perf_qs = ev_perf_qs.filter(status='Cancelled')
        else:
            ev_perf_qs = ev_perf_qs.filter(status__iexact=st_clean)

    if category and str(category).strip().lower() not in ['all', '', 'none']:
        ev_perf_qs = ev_perf_qs.filter(event_type__iexact=str(category).strip())

    event_performance_records = []
    total_perf_attendees = 0
    total_perf_budget = 0.0
    total_perf_expenses = 0.0

    for ev in ev_perf_qs:
        ev_atts = ev.attendees.all()
        att_count = ev_atts.count()
        active_count = ev_atts.exclude(status='Cancelled').count()
        checked_count = ev_atts.filter(Q(status='Checked In') | Q(check_in_status='Checked In')).count()

        # Budget calculation
        if hasattr(ev, 'budget_record') and ev.budget_record:
            b_total = float(ev.budget_record.total_budget)
        else:
            b_total = float(ev.budget or 0.0)

        approved_exp = float(ev.expenses.filter(approval_status='Approved').aggregate(s=Sum('amount'))['s'] or 0.0)
        rem_budget = round(b_total - approved_exp, 2)
        util_pct = round((approved_exp / b_total * 100), 1) if b_total > 0 else 0.0

        total_perf_attendees += att_count
        total_perf_budget += b_total
        total_perf_expenses += approved_exp

        event_performance_records.append({
            'event_id': ev.id,
            'event_name': ev.name,
            'event_category': ev.event_type or 'General',
            'event_date': ev.start_at.strftime('%Y-%m-%d') if ev.start_at else '',
            'start_at': ev.start_at.isoformat() if ev.start_at else None,
            'end_at': ev.end_at.isoformat() if ev.end_at else None,
            'venue_name': ev.venue.name if ev.venue else 'Unassigned',
            'venue_location': ev.venue.location if ev.venue else '',
            'event_status': ev.status,
            'total_registered_attendees': att_count,
            'active_attendees': active_count,
            'checked_in_attendees': checked_count,
            'total_budget': b_total,
            'total_expenses': approved_exp,
            'remaining_budget': rem_budget,
            'budget_utilization': util_pct,
        })

    # Summary cards for Event Report
    perf_completed = ev_perf_qs.filter(Q(status='Completed') | (Q(end_at__lt=now) & ~Q(status='Cancelled'))).count()
    perf_upcoming = ev_perf_qs.filter(start_at__gte=now).exclude(status__in=['Cancelled', 'Completed']).count()

    event_summary_cards = {
        'total_events': ev_perf_qs.count(),
        'completed_events': perf_completed,
        'upcoming_events': perf_upcoming,
        'total_attendees': total_perf_attendees,
        'total_budget': round(total_perf_budget, 2),
        'total_expenses': round(total_perf_expenses, 2),
    }

    # Visualizations for Event Report
    status_counts_dict = {}
    for r in event_performance_records:
        st = r['event_status']
        status_counts_dict[st] = status_counts_dict.get(st, 0) + 1

    events_by_status_chart = [
        {'status': st, 'count': c, 'percentage': round(c / len(event_performance_records) * 100, 1) if event_performance_records else 0}
        for st, c in sorted(status_counts_dict.items(), key=lambda x: x[1], reverse=True)
    ]

    event_attendee_chart = [
        {'event_name': r['event_name'], 'attendee_count': r['total_registered_attendees'], 'checked_in': r['checked_in_attendees']}
        for r in sorted(event_performance_records, key=lambda x: x['total_registered_attendees'], reverse=True)[:8]
    ]

    # -------------------------------------------------------------------------
    # 3. ATTENDEE REGISTRATION REPORT
    # -------------------------------------------------------------------------
    attendees_qs = Attendee.objects.all().select_related('event', 'ticket').order_by('-created_at')
    if is_event_filtered:
        if clean_event_id.isdigit():
            attendees_qs = attendees_qs.filter(event_id=int(clean_event_id))
        else:
            attendees_qs = attendees_qs.filter(event__name__icontains=clean_event_id)

    if d_start:
        attendees_qs = attendees_qs.filter(created_at__date__gte=d_start)
    if d_end:
        attendees_qs = attendees_qs.filter(created_at__date__lte=d_end)

    if status and str(status).strip().lower() not in ['all', '', 'none']:
        st_clean = str(status).strip()
        if st_clean.lower() == 'checked in':
            attendees_qs = attendees_qs.filter(Q(status='Checked In') | Q(check_in_status='Checked In'))
        elif st_clean.lower() == 'registered':
            attendees_qs = attendees_qs.filter(status='Registered').exclude(check_in_status='Checked In')
        elif st_clean.lower() == 'cancelled':
            attendees_qs = attendees_qs.filter(status='Cancelled')
        else:
            attendees_qs = attendees_qs.filter(status__iexact=st_clean)

    if category and str(category).strip().lower() not in ['all', '', 'none']:
        attendees_qs = attendees_qs.filter(
            Q(category__iexact=str(category).strip()) | Q(ticket_type__iexact=str(category).strip())
        )

    if search:
        attendees_qs = attendees_qs.filter(
            Q(name__icontains=search) |
            Q(email__icontains=search) |
            Q(phone__icontains=search) |
            Q(event__name__icontains=search) |
            Q(ticket_number__icontains=search) |
            Q(ticket__ticket_id__icontains=search)
        )

    attendee_records = []
    total_checked_in = 0
    total_cancelled = 0
    categories_set = set()
    date_trend_dict = {}

    for a in attendees_qs:
        is_checked = (a.status == 'Checked In' or a.check_in_status == 'Checked In')
        is_canc = (a.status == 'Cancelled')

        if is_checked:
            total_checked_in += 1
        if is_canc:
            total_cancelled += 1

        cat = a.category or a.ticket_type or 'General'
        categories_set.add(cat)

        reg_date_str = a.created_at.strftime('%Y-%m-%d') if a.created_at else ''
        if reg_date_str:
            date_trend_dict[reg_date_str] = date_trend_dict.get(reg_date_str, 0) + 1

        tid = getattr(a, 'ticket_number', None)
        if not tid and hasattr(a, 'ticket') and a.ticket:
            tid = a.ticket.ticket_id
        if not tid:
            tid = f"EVT{a.id}"

        ticket_st = a.ticket.status if hasattr(a, 'ticket') and a.ticket else ('CANCELLED' if is_canc else ('USED' if is_checked else 'VALID'))

        attendee_records.append({
            'attendee_id': a.id,
            'attendee_name': a.name,
            'email': a.email,
            'phone': a.phone or 'N/A',
            'event_id': a.event_id,
            'event_name': a.event.name if a.event else 'Unassigned',
            'registration_date': reg_date_str,
            'ticket_type': cat,
            'ticket_id': tid,
            'ticket_status': ticket_st,
            'attendance_status': 'Checked In' if is_checked else ('Cancelled' if is_canc else 'Registered'),
        })

    total_att_count = len(attendee_records)
    pending_checkins = max(0, total_att_count - total_checked_in - total_cancelled)

    attendee_summary_cards = {
        'total_registrations': total_att_count,
        'checked_in_attendees': total_checked_in,
        'pending_checkins': pending_checkins,
        'cancelled_registrations': total_cancelled,
        'registration_categories': len(categories_set),
        'check_in_rate': round(total_checked_in / total_att_count * 100, 1) if total_att_count > 0 else 0.0
    }

    # Visualizations for Attendee Report
    registration_trends_chart = [
        {'date': d_key, 'count': cnt}
        for d_key, cnt in sorted(date_trend_dict.items(), key=lambda x: x[0])[-10:]
    ]

    att_cat_dist_chart = []
    cat_counts_dict = {}
    for r in attendee_records:
        c_name = r['ticket_type']
        cat_counts_dict[c_name] = cat_counts_dict.get(c_name, 0) + 1

    for c_name, c_cnt in sorted(cat_counts_dict.items(), key=lambda x: x[1], reverse=True):
        att_cat_dist_chart.append({
            'category': c_name,
            'count': c_cnt,
            'percentage': round(c_cnt / total_att_count * 100, 1) if total_att_count > 0 else 0
        })

    # -------------------------------------------------------------------------
    # 4. EVENT-WISE BUDGET REPORT
    # -------------------------------------------------------------------------
    budget_records = []
    tot_alloc_budget = 0.0
    tot_appr_expenses = 0.0
    tot_pend_expenses = 0.0
    tot_rej_expenses = 0.0
    tot_all_expenses = 0.0

    for ev in events_qs:
        if hasattr(ev, 'budget_record') and ev.budget_record:
            b_total = float(ev.budget_record.total_budget)
        else:
            b_total = float(ev.budget or 0.0)

        ev_expenses = ev.expenses.all()
        appr_sum = float(ev_expenses.filter(approval_status='Approved').aggregate(s=Sum('amount'))['s'] or 0.0)
        pend_sum = float(ev_expenses.filter(approval_status='Pending').aggregate(s=Sum('amount'))['s'] or 0.0)
        rej_sum = float(ev_expenses.filter(approval_status='Rejected').aggregate(s=Sum('amount'))['s'] or 0.0)
        all_sum = float(ev_expenses.aggregate(s=Sum('amount'))['s'] or 0.0)

        rem_budget = round(b_total - appr_sum, 2)
        util_pct = round((appr_sum / b_total * 100), 1) if b_total > 0 else 0.0
        is_high = util_pct >= 75.0
        is_over = appr_sum > b_total

        # Filter by status if requested (e.g. 'over_budget', 'high_utilization', 'within_budget')
        if status and str(status).strip().lower() not in ['all', '', 'none']:
            st_req = str(status).strip().lower()
            if st_req in ['over budget', 'over_budget'] and not is_over:
                continue
            elif st_req in ['high utilization', 'high_utilization'] and not is_high:
                continue
            elif st_req in ['within budget', 'within_budget'] and is_over:
                continue

        tot_alloc_budget += b_total
        tot_appr_expenses += appr_sum
        tot_pend_expenses += pend_sum
        tot_rej_expenses += rej_sum
        tot_all_expenses += all_sum

        budget_records.append({
            'event_id': ev.id,
            'event_name': ev.name,
            'event_category': ev.event_type or 'General',
            'event_date': ev.start_at.strftime('%Y-%m-%d') if ev.start_at else '',
            'total_allocated_budget': b_total,
            'total_expenses': all_sum,
            'approved_expenses': appr_sum,
            'pending_expenses': pend_sum,
            'rejected_expenses': rej_sum,
            'remaining_budget': rem_budget,
            'budget_utilization_percentage': util_pct,
            'is_high_utilization': is_high,
            'is_over_budget': is_over,
        })

    budget_records.sort(key=lambda x: x['total_allocated_budget'], reverse=True)

    rem_all_budget = round(tot_alloc_budget - tot_appr_expenses, 2)
    overall_util_pct = round((tot_appr_expenses / tot_alloc_budget * 100), 1) if tot_alloc_budget > 0 else 0.0

    budget_summary_cards = {
        'total_budget': round(tot_alloc_budget, 2),
        'total_approved_expenses': round(tot_appr_expenses, 2),
        'total_pending_expenses': round(tot_pend_expenses, 2),
        'total_rejected_expenses': round(tot_rej_expenses, 2),
        'remaining_budget': rem_all_budget,
        'budget_utilization': overall_util_pct,
        'events_count': len(budget_records),
    }

    # Visualizations for Budget Report
    budget_comparison_chart = [
        {
            'event_name': b['event_name'],
            'budget': b['total_allocated_budget'],
            'approved_expenses': b['approved_expenses'],
            'remaining_budget': b['remaining_budget'],
            'utilization_percentage': b['budget_utilization_percentage']
        }
        for b in budget_records[:8]
    ]

    # -------------------------------------------------------------------------
    # 5. VENDOR PERFORMANCE STATISTICS
    # -------------------------------------------------------------------------
    vendors_qs = Vendor.objects.all().prefetch_related('assignments__event', 'contracts').order_by('id')
    if is_event_filtered:
        if clean_event_id.isdigit():
            vendors_qs = vendors_qs.filter(assignments__event_id=int(clean_event_id))
        else:
            vendors_qs = vendors_qs.filter(assignments__event__name__icontains=clean_event_id)
        vendors_qs = vendors_qs.distinct()

    if category and str(category).strip().lower() not in ['all', '', 'none']:
        vendors_qs = vendors_qs.filter(
            Q(service_category__iexact=str(category).strip()) | Q(service_type__iexact=str(category).strip())
        )

    if status and str(status).strip().lower() not in ['all', '', 'none']:
        st_clean = str(status).strip()
        vendors_qs = vendors_qs.filter(
            Q(status__iexact=st_clean) | Q(approval_status__iexact=st_clean)
        )

    if search:
        vendors_qs = vendors_qs.filter(
            Q(vendor_name__icontains=search) |
            Q(name__icontains=search) |
            Q(company_name__icontains=search) |
            Q(service_category__icontains=search) |
            Q(email__icontains=search) |
            Q(phone__icontains=search)
        )

    vendor_records = []
    tot_assignments_count = 0
    active_vendors_count = 0
    vendor_cats_set = set()

    for v in vendors_qs:
        v_name = v.vendor_name or v.name or 'Vendor'
        c_name = v.company_name or v_name
        s_cat = v.service_category or v.service_type or 'General Services'
        vendor_cats_set.add(s_cat)

        # Assignments
        assignments = v.assignments.all()
        a_count = assignments.count()
        tot_assignments_count += a_count
        assigned_events = list(dict.fromkeys([a.event.name for a in assignments if a.event]))

        # Contracts
        contracts = v.contracts.all()
        c_count = contracts.count()
        tot_contract_val = float(contracts.aggregate(s=Sum('contract_amount'))['s'] or 0.0)
        latest_contract = contracts.order_by('-contract_start_date').first()
        latest_c_status = latest_contract.contract_status if latest_contract else 'No Contract'

        is_act = (v.status == 'Active' or v.approval_status == 'Approved')
        if is_act:
            active_vendors_count += 1

        vendor_records.append({
            'vendor_id': v.id,
            'vendor_name': v_name,
            'company_name': c_name,
            'service_category': s_cat,
            'email': v.email or 'N/A',
            'phone': v.phone or 'N/A',
            'vendor_status': v.status or 'Active',
            'approval_status': v.approval_status or 'Approved',
            'assignments_count': a_count,
            'assigned_events': assigned_events,
            'total_contract_value': tot_contract_val,
            'contracts_count': c_count,
            'latest_contract_status': latest_c_status,
        })

    vendor_records.sort(key=lambda x: x['assignments_count'], reverse=True)

    vendor_summary_cards = {
        'total_vendors': len(vendor_records),
        'active_vendors': active_vendors_count,
        'total_assignments': tot_assignments_count,
        'service_categories': len(vendor_cats_set),
    }

    # Visualizations for Vendor Report
    v_cat_counts = {}
    for vr in vendor_records:
        vc = vr['service_category']
        v_cat_counts[vc] = v_cat_counts.get(vc, 0) + 1

    vendor_by_category_chart = [
        {'category': vc, 'count': cnt, 'percentage': round(cnt / len(vendor_records) * 100, 1) if vendor_records else 0}
        for vc, cnt in sorted(v_cat_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    vendor_assignments_chart = [
        {'vendor_name': vr['vendor_name'], 'assignments_count': vr['assignments_count']}
        for vr in vendor_records[:8]
    ]

    # Available events dropdown
    all_events_list = [
        {'id': e.id, 'name': e.name, 'event_type': e.event_type}
        for e in Event.objects.all().order_by('name')
    ]

    return {
        'success': True,
        'timestamp': now.isoformat(),
        'date_error': date_error,
        'filters': {
            'report_type': report_type,
            'event_id': event_id,
            'start_date': start_date,
            'end_date': end_date,
            'status': status,
            'category': category,
            'search': search,
        },
        'events_list': all_events_list,
        'event_performance_report': {
            'summary_cards': event_summary_cards,
            'records': event_performance_records,
            'total_records': len(event_performance_records),
            'charts': {
                'events_by_status': events_by_status_chart,
                'attendee_distribution': event_attendee_chart,
            }
        },
        'attendee_registration_report': {
            'summary_cards': attendee_summary_cards,
            'records': attendee_records,
            'total_records': len(attendee_records),
            'charts': {
                'registration_trends': registration_trends_chart,
                'category_distribution': att_cat_dist_chart,
            }
        },
        'budget_report': {
            'summary_cards': budget_summary_cards,
            'records': budget_records,
            'total_records': len(budget_records),
            'charts': {
                'budget_comparison': budget_comparison_chart,
            }
        },
        'vendor_report': {
            'summary_cards': vendor_summary_cards,
            'records': vendor_records,
            'total_records': len(vendor_records),
            'charts': {
                'vendor_by_category': vendor_by_category_chart,
                'vendor_assignments': vendor_assignments_chart,
            }
        }
    }


# =============================================================================
# CSV EXPORT ENGINE
# =============================================================================

def export_report_csv(report_type, report_data):
    """
    Exports clean, UTF-8 with BOM formatted CSV files matching specifications.
    Ensures immediate Microsoft Excel compatibility without encoding glitches.
    """
    response = HttpResponse(content_type='text/csv; charset=utf-8-sig')
    writer = csv.writer(response)

    rt = str(report_type).lower().strip() if report_type else 'events'

    if rt in ['attendee', 'attendees', 'attendee_registration']:
        filename = "EventSphere_Attendee_Report.csv"
        records = report_data.get('attendee_registration_report', {}).get('records', [])
        writer.writerow([
            "Attendee ID", "Attendee Name", "Email", "Phone", "Event Name",
            "Registration Date", "Ticket Type / Category", "Ticket ID", "Ticket Status", "Attendance Status"
        ])
        for r in records:
            writer.writerow([
                r.get('attendee_id', ''),
                r.get('attendee_name', ''),
                r.get('email', ''),
                r.get('phone', ''),
                r.get('event_name', ''),
                r.get('registration_date', ''),
                r.get('ticket_type', ''),
                r.get('ticket_id', ''),
                r.get('ticket_status', ''),
                r.get('attendance_status', '')
            ])

    elif rt in ['budget', 'budgets', 'budget_report', 'event_budget']:
        filename = "EventSphere_Budget_Report.csv"
        records = report_data.get('budget_report', {}).get('records', [])
        writer.writerow([
            "Event ID", "Event Name", "Category", "Event Date",
            "Allocated Budget (INR)", "Total Expenses (INR)", "Approved Expenses (INR)",
            "Pending Expenses (INR)", "Rejected Expenses (INR)", "Remaining Budget (INR)",
            "Budget Utilization (%)", "High Utilization Warning", "Over Budget Status"
        ])
        for r in records:
            writer.writerow([
                r.get('event_id', ''),
                r.get('event_name', ''),
                r.get('event_category', ''),
                r.get('event_date', ''),
                f"{r.get('total_allocated_budget', 0):.2f}",
                f"{r.get('total_expenses', 0):.2f}",
                f"{r.get('approved_expenses', 0):.2f}",
                f"{r.get('pending_expenses', 0):.2f}",
                f"{r.get('rejected_expenses', 0):.2f}",
                f"{r.get('remaining_budget', 0):.2f}",
                f"{r.get('budget_utilization_percentage', 0):.1f}%",
                "YES" if r.get('is_high_utilization') else "NO",
                "YES" if r.get('is_over_budget') else "NO"
            ])

    elif rt in ['vendor', 'vendors', 'vendor_performance']:
        filename = "EventSphere_Vendor_Report.csv"
        records = report_data.get('vendor_report', {}).get('records', [])
        writer.writerow([
            "Vendor ID", "Vendor Name", "Company Name", "Service Category",
            "Email", "Phone", "Status", "Approval Status", "Assigned Events Count",
            "Assigned Events List", "Contract Value (INR)", "Latest Contract Status"
        ])
        for r in records:
            ev_list = "; ".join(r.get('assigned_events', []))
            writer.writerow([
                r.get('vendor_id', ''),
                r.get('vendor_name', ''),
                r.get('company_name', ''),
                r.get('service_category', ''),
                r.get('email', ''),
                r.get('phone', ''),
                r.get('vendor_status', ''),
                r.get('approval_status', ''),
                r.get('assignments_count', 0),
                ev_list,
                f"{r.get('total_contract_value', 0):.2f}",
                r.get('latest_contract_status', '')
            ])

    else:
        # Default: Event Performance Report
        filename = "EventSphere_Event_Report.csv"
        records = report_data.get('event_performance_report', {}).get('records', [])
        writer.writerow([
            "Event ID", "Event Name", "Category", "Event Date", "Venue",
            "Status", "Registered Attendees", "Active Attendees", "Checked-In Attendees",
            "Allocated Budget (INR)", "Approved Expenses (INR)", "Remaining Budget (INR)", "Utilization (%)"
        ])
        for r in records:
            writer.writerow([
                r.get('event_id', ''),
                r.get('event_name', ''),
                r.get('event_category', ''),
                r.get('event_date', ''),
                r.get('venue_name', ''),
                r.get('event_status', ''),
                r.get('total_registered_attendees', 0),
                r.get('active_attendees', 0),
                r.get('checked_in_attendees', 0),
                f"{r.get('total_budget', 0):.2f}",
                f"{r.get('total_expenses', 0):.2f}",
                f"{r.get('remaining_budget', 0):.2f}",
                f"{r.get('budget_utilization', 0):.1f}%"
            ])

    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response


# =============================================================================
# PDF GENERATION ENGINE
# =============================================================================

def export_report_pdf(report_type, report_data):
    """
    Builds a pixel-perfect, executive PDF document using ReportLab.
    Includes branded header, active filter audit, summary tiles, and formatted data table.
    """
    buffer = io.BytesIO()
    # Use landscape A4 for wide reporting tables
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=45
    )

    styles = getSampleStyleSheet()
    
    # Custom Typography Styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor('#0F172A')
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor('#64748B')
    )
    meta_style = ParagraphStyle(
        'MetaStyle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#475569')
    )
    table_header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#FFFFFF'),
        alignment=1 # Center
    )
    table_cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor('#1E293B')
    )
    table_cell_center = ParagraphStyle(
        'TableCellCenter',
        parent=table_cell_style,
        alignment=1
    )
    table_cell_bold = ParagraphStyle(
        'TableCellBold',
        parent=table_cell_style,
        fontName='Helvetica-Bold'
    )

    story = []

    # 1. Header & Branding Banner
    header_data = [
        [
            Paragraph("<b>EVENTSPHERE</b> &mdash; Executive Operational Intelligence", ParagraphStyle('Brd', fontName='Helvetica-Bold', fontSize=10, textColor=colors.HexColor('#1677F2'))),
            Paragraph(f"Generated: {timezone.now().strftime('%d %b %Y, %I:%M %p')}", ParagraphStyle('Gen', fontName='Helvetica', fontSize=8, alignment=2, textColor=colors.HexColor('#64748B')))
        ]
    ]
    header_table = Table(header_data, colWidths=[400, 370])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#E2E8F0"), spaceAfter=10))

    # 2. Report Specific Title & Filename
    filters = report_data.get('filters', {})
    event_filter_desc = f"Event ID: {filters.get('event_id')}" if filters.get('event_id') else "All Events (Consolidated)"
    date_filter_desc = f"Date Range: {filters.get('start_date') or 'Earliest'} to {filters.get('end_date') or 'Latest'}"
    status_desc = f"Status: {filters.get('status')}" if filters.get('status') else "Status: All"

    rt = str(report_type).lower().strip() if report_type else 'events'

    if rt in ['attendee', 'attendees', 'attendee_registration']:
        report_title = "Attendee Registration & Verification Audit Report"
        filename = "EventSphere_Attendee_Registration_Report.pdf"
        sub_cards = report_data.get('attendee_registration_report', {}).get('summary_cards', {})
        records = report_data.get('attendee_registration_report', {}).get('records', [])
        
        # Summary tiles
        summary_tiles = [
            ("TOTAL REGISTRATIONS", str(sub_cards.get('total_registrations', 0))),
            ("CHECKED-IN ATTENDEES", str(sub_cards.get('checked_in_attendees', 0))),
            ("PENDING CHECK-INS", str(sub_cards.get('pending_checkins', 0))),
            ("CHECK-IN RATE", f"{sub_cards.get('check_in_rate', 0)}%"),
        ]

        # Table columns
        headers = ["ID", "Attendee Name", "Email Address", "Phone", "Event Name", "Reg Date", "Category", "Ticket ID", "Status"]
        col_widths = [35, 105, 125, 75, 135, 65, 75, 75, 80]
        
        rows = [headers]
        for r in records:
            rows.append([
                Paragraph(str(r.get('attendee_id', '')), table_cell_center),
                Paragraph(r.get('attendee_name', ''), table_cell_bold),
                Paragraph(r.get('email', ''), table_cell_style),
                Paragraph(r.get('phone', ''), table_cell_style),
                Paragraph(r.get('event_name', ''), table_cell_style),
                Paragraph(r.get('registration_date', ''), table_cell_center),
                Paragraph(r.get('ticket_type', ''), table_cell_style),
                Paragraph(r.get('ticket_id', ''), table_cell_center),
                Paragraph(r.get('attendance_status', ''), table_cell_center),
            ])

    elif rt in ['budget', 'budgets', 'budget_report', 'event_budget']:
        report_title = "Event-Wise Budget Allocation & Expenditure Report"
        filename = "EventSphere_Budget_Report.pdf"
        sub_cards = report_data.get('budget_report', {}).get('summary_cards', {})
        records = report_data.get('budget_report', {}).get('records', [])

        summary_tiles = [
            ("TOTAL ALLOCATED BUDGET", f"INR {sub_cards.get('total_budget', 0):,.2f}"),
            ("APPROVED SPENT", f"INR {sub_cards.get('total_approved_expenses', 0):,.2f}"),
            ("REMAINING BUDGET", f"INR {sub_cards.get('remaining_budget', 0):,.2f}"),
            ("BUDGET UTILIZATION", f"{sub_cards.get('budget_utilization', 0)}%"),
        ]

        headers = ["ID", "Event Name", "Category", "Date", "Allocated (INR)", "Approved Spent (INR)", "Pending (INR)", "Remaining (INR)", "Utilization", "Health"]
        col_widths = [30, 130, 75, 60, 90, 95, 75, 95, 60, 60]

        rows = [headers]
        for r in records:
            health_str = "OVER" if r.get('is_over_budget') else ("HIGH" if r.get('is_high_utilization') else "OPTIMAL")
            rows.append([
                Paragraph(str(r.get('event_id', '')), table_cell_center),
                Paragraph(r.get('event_name', ''), table_cell_bold),
                Paragraph(r.get('event_category', ''), table_cell_style),
                Paragraph(r.get('event_date', ''), table_cell_center),
                Paragraph(f"{r.get('total_allocated_budget', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('approved_expenses', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('pending_expenses', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('remaining_budget', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('budget_utilization_percentage', 0):.1f}%", table_cell_center),
                Paragraph(health_str, table_cell_center),
            ])

    elif rt in ['vendor', 'vendors', 'vendor_performance']:
        report_title = "Vendor Directory & Performance Statistics Report"
        filename = "EventSphere_Vendor_Report.pdf"
        sub_cards = report_data.get('vendor_report', {}).get('summary_cards', {})
        records = report_data.get('vendor_report', {}).get('records', [])

        summary_tiles = [
            ("TOTAL VENDORS", str(sub_cards.get('total_vendors', 0))),
            ("ACTIVE VENDORS", str(sub_cards.get('active_vendors', 0))),
            ("TOTAL ASSIGNMENTS", str(sub_cards.get('total_assignments', 0))),
            ("SERVICE CATEGORIES", str(sub_cards.get('service_categories', 0))),
        ]

        headers = ["ID", "Vendor Name", "Company Name", "Category", "Contact Email", "Phone", "Status", "Assignments", "Assigned Events List"]
        col_widths = [30, 110, 120, 85, 125, 75, 55, 65, 105]

        rows = [headers]
        for r in records:
            ev_str = ", ".join(r.get('assigned_events', [])) or 'None'
            rows.append([
                Paragraph(str(r.get('vendor_id', '')), table_cell_center),
                Paragraph(r.get('vendor_name', ''), table_cell_bold),
                Paragraph(r.get('company_name', ''), table_cell_style),
                Paragraph(r.get('service_category', ''), table_cell_style),
                Paragraph(r.get('email', ''), table_cell_style),
                Paragraph(r.get('phone', ''), table_cell_style),
                Paragraph(r.get('vendor_status', ''), table_cell_center),
                Paragraph(str(r.get('assignments_count', 0)), table_cell_center),
                Paragraph(ev_str, table_cell_style),
            ])

    else:
        # Default: Event Performance Report
        report_title = "Event Performance & Operational Lifecycle Report"
        filename = "EventSphere_Event_Performance_Report.pdf"
        sub_cards = report_data.get('event_performance_report', {}).get('summary_cards', {})
        records = report_data.get('event_performance_report', {}).get('records', [])

        summary_tiles = [
            ("TOTAL EVENTS", str(sub_cards.get('total_events', 0))),
            ("COMPLETED EVENTS", str(sub_cards.get('completed_events', 0))),
            ("UPCOMING EVENTS", str(sub_cards.get('upcoming_events', 0))),
            ("TOTAL REGISTERED ATTENDEES", str(sub_cards.get('total_attendees', 0))),
        ]

        headers = ["ID", "Event Name", "Category", "Date", "Venue", "Status", "Attendees", "Budget (INR)", "Expenses (INR)", "Remaining (INR)", "Util (%)"]
        col_widths = [30, 130, 75, 60, 100, 60, 55, 80, 80, 80, 45]

        rows = [headers]
        for r in records:
            rows.append([
                Paragraph(str(r.get('event_id', '')), table_cell_center),
                Paragraph(r.get('event_name', ''), table_cell_bold),
                Paragraph(r.get('event_category', ''), table_cell_style),
                Paragraph(r.get('event_date', ''), table_cell_center),
                Paragraph(r.get('venue_name', ''), table_cell_style),
                Paragraph(r.get('event_status', ''), table_cell_center),
                Paragraph(f"{r.get('total_registered_attendees', 0)} ({r.get('checked_in_attendees', 0)})", table_cell_center),
                Paragraph(f"{r.get('total_budget', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('total_expenses', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('remaining_budget', 0):,.2f}", table_cell_style),
                Paragraph(f"{r.get('budget_utilization', 0):.1f}%", table_cell_center),
            ])

    # 3. Add Report Title and Meta Description
    story.append(Paragraph(report_title, title_style))
    story.append(Spacer(1, 2))
    story.append(Paragraph(f"Filter Context: {event_filter_desc} &bull; {date_filter_desc} &bull; {status_desc}", subtitle_style))
    story.append(Spacer(1, 8))

    # 4. Summary Tiles Box
    summary_data = []
    tile_labels = [Paragraph(f"<b>{t[0]}</b>", ParagraphStyle('TL', fontName='Helvetica-Bold', fontSize=7.5, textColor=colors.HexColor('#64748B'), alignment=1)) for t in summary_tiles]
    tile_vals = [Paragraph(f"<b>{t[1]}</b>", ParagraphStyle('TV', fontName='Helvetica-Bold', fontSize=12, textColor=colors.HexColor('#0F172A'), alignment=1)) for t in summary_tiles]
    summary_data.append(tile_labels)
    summary_data.append(tile_vals)

    tile_col_width = (770) / len(summary_tiles)
    sum_table = Table(summary_data, colWidths=[tile_col_width] * len(summary_tiles))
    sum_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F8FAFC')),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#E2E8F0')),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    story.append(sum_table)
    story.append(Spacer(1, 10))

    # 5. Data Table
    table_rows_data = []
    # Header row
    table_rows_data.append([Paragraph(h, table_header_style) for h in rows[0]])
    # Data rows
    for r in rows[1:]:
        table_rows_data.append(r)

    main_table = Table(table_rows_data, colWidths=col_widths, repeatRows=1)
    
    t_style = [
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E293B')),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]
    # Alternating row colors
    for i in range(1, len(rows)):
        bg = colors.HexColor('#FFFFFF') if i % 2 == 1 else colors.HexColor('#F8FAFC')
        t_style.append(('BACKGROUND', (0, i), (-1, i), bg))

    main_table.setStyle(TableStyle(t_style))
    story.append(main_table)

    # Build PDF with dynamic NumberedCanvas
    doc.build(story, canvasmaker=NumberedCanvas)
    
    pdf_bytes = buffer.getvalue()
    buffer.close()

    response = HttpResponse(pdf_bytes, content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response
