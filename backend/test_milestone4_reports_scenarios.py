import os
import sys
import json
import csv
import io
from decimal import Decimal

# Set up paths and Django settings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
import django
django.setup()

from django.test import RequestFactory
from django.utils import timezone
from planner.models import Event, Attendee, Budget, Expense, Vendor, VendorAssignment, VendorContract
from planner.reports import generate_report_data, export_report_csv, export_report_pdf
from planner.views import (
    ReportsView,
    EventReportView,
    AttendeeReportView,
    BudgetReportView,
    VendorReportView,
    ReportExportCsvView,
    ReportExportPdfView,
)

def run_tests():
    print("=" * 85)
    print("EVENTSPHERE - MILESTONE 4 DAY 2: REPORTING & DATA VISUALIZATION TEST SUITE")
    print("=" * 85)

    factory = RequestFactory()

    # -------------------------------------------------------------------------
    # TEST 1: Event Performance Report
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Testing Event Performance Report...")
    data = generate_report_data(report_type='events')
    ev_rep = data['event_performance_report']
    records = ev_rep['records']
    cards = ev_rep['summary_cards']
    
    assert len(records) > 0, "Event performance records should not be empty"
    first = records[0]
    required_fields = [
        'event_id', 'event_name', 'event_category', 'event_date', 'venue_name',
        'event_status', 'total_registered_attendees', 'total_budget',
        'total_expenses', 'remaining_budget', 'budget_utilization'
    ]
    for rf in required_fields:
        assert rf in first, f"Missing field {rf} in Event Performance Report"
    
    # Financial check
    for r in records:
        assert r['remaining_budget'] == round(r['total_budget'] - r['total_expenses'], 2)
        if r['total_budget'] > 0:
            assert r['budget_utilization'] == round((r['total_expenses'] / r['total_budget']) * 100, 1)

    print(f"  ✓ Validated {len(records)} Event Performance records with all required fields & calculations.")
    print(f"  ✓ Summary Cards: Total={cards['total_events']}, Completed={cards['completed_events']}, Upcoming={cards['upcoming_events']}, Attendees={cards['total_attendees']}")
    print(f"  ✓ Visualizations: {len(ev_rep['charts']['events_by_status'])} status slices, {len(ev_rep['charts']['attendee_distribution'])} attendee distribution entries.")

    # -------------------------------------------------------------------------
    # TEST 2: Attendee Registration Report
    # -------------------------------------------------------------------------
    print("\n[TEST 2] Testing Attendee Registration Report...")
    att_data = generate_report_data(report_type='attendees')
    att_rep = att_data['attendee_registration_report']
    att_records = att_rep['records']
    att_cards = att_rep['summary_cards']

    assert len(att_records) > 0, "Attendee records should not be empty"
    att_first = att_records[0]
    att_req_fields = [
        'attendee_id', 'attendee_name', 'email', 'phone', 'event_name',
        'registration_date', 'ticket_type', 'ticket_id', 'ticket_status', 'attendance_status'
    ]
    for arf in att_req_fields:
        assert arf in att_first, f"Missing field {arf} in Attendee Report"

    # Verify no duplicate attendee IDs
    att_ids = [r['attendee_id'] for r in att_records]
    assert len(att_ids) == len(set(att_ids)), "Duplicate attendee IDs detected in attendee report"

    print(f"  ✓ Validated {len(att_records)} Attendee Registration records (Unique: 100%, No duplicates).")
    print(f"  ✓ Summary Cards: Total={att_cards['total_registrations']}, Checked-In={att_cards['checked_in_attendees']}, Pending={att_cards['pending_checkins']}, Categories={att_cards['registration_categories']}")
    print(f"  ✓ Visualizations: {len(att_rep['charts']['registration_trends'])} trend points, {len(att_rep['charts']['category_distribution'])} category slices.")

    # -------------------------------------------------------------------------
    # TEST 3: Event-Wise Budget Report
    # -------------------------------------------------------------------------
    print("\n[TEST 3] Testing Event-Wise Budget Report...")
    b_data = generate_report_data(report_type='budgets')
    b_rep = b_data['budget_report']
    b_records = b_rep['records']
    b_cards = b_rep['summary_cards']

    assert len(b_records) > 0, "Budget records should not be empty"
    b_first = b_records[0]
    b_req_fields = [
        'event_name', 'total_allocated_budget', 'total_expenses', 'approved_expenses',
        'pending_expenses', 'rejected_expenses', 'remaining_budget', 'budget_utilization_percentage'
    ]
    for brf in b_req_fields:
        assert brf in b_first, f"Missing field {brf} in Budget Report"

    for r in b_records:
        # Check calculation: Remaining = Allocated - Approved
        assert r['remaining_budget'] == round(r['total_allocated_budget'] - r['approved_expenses'], 2)
        if r['total_allocated_budget'] > 0:
            assert r['budget_utilization_percentage'] == round((r['approved_expenses'] / r['total_allocated_budget']) * 100, 1)

    print(f"  ✓ Validated {len(b_records)} Event-Wise Budget records.")
    print(f"  ✓ Summary Cards: Total Budget=₹{b_cards['total_budget']:,.2f}, Approved Spent=₹{b_cards['total_approved_expenses']:,.2f}, Remaining=₹{b_cards['remaining_budget']:,.2f}, Util={b_cards['budget_utilization']}%")
    print(f"  ✓ Visualizations: {len(b_rep['charts']['budget_comparison'])} event budget comparison bars.")

    # -------------------------------------------------------------------------
    # TEST 4: Vendor Performance Statistics Report
    # -------------------------------------------------------------------------
    print("\n[TEST 4] Testing Vendor Performance Report...")
    v_data = generate_report_data(report_type='vendors')
    v_rep = v_data['vendor_report']
    v_records = v_rep['records']
    v_cards = v_rep['summary_cards']

    assert len(v_records) > 0, "Vendor records should not be empty"
    v_first = v_records[0]
    v_req_fields = [
        'vendor_name', 'company_name', 'service_category', 'email', 'phone',
        'assignments_count', 'assigned_events', 'vendor_status', 'total_contract_value'
    ]
    for vrf in v_req_fields:
        assert vrf in v_first, f"Missing field {vrf} in Vendor Report"

    print(f"  ✓ Validated {len(v_records)} Vendor records.")
    print(f"  ✓ Summary Cards: Total Vendors={v_cards['total_vendors']}, Active={v_cards['active_vendors']}, Assignments={v_cards['total_assignments']}, Categories={v_cards['service_categories']}")
    print(f"  ✓ Visualizations: {len(v_rep['charts']['vendor_by_category'])} category bars, {len(v_rep['charts']['vendor_assignments'])} vendor assignment bars.")

    # -------------------------------------------------------------------------
    # TEST 5: Date-Wise and Event-Wise Filters Validation
    # -------------------------------------------------------------------------
    print("\n[TEST 5] Validating Date-Wise and Event-Wise Filters...")
    
    # Event filter
    first_ev = Event.objects.first()
    filtered_by_event = generate_report_data(report_type='events', event_id=first_ev.id)
    ev_records_filtered = filtered_by_event['event_performance_report']['records']
    assert len(ev_records_filtered) == 1
    assert ev_records_filtered[0]['event_id'] == first_ev.id
    print(f"  ✓ Event-wise filtering correctly isolates Event #{first_ev.id} '{first_ev.name}'.")

    # Date Range validation: end < start
    invalid_date_data = generate_report_data(report_type='events', start_date='2026-12-31', end_date='2026-01-01')
    assert invalid_date_data['date_error'] is not None, "Date range error should be detected when end_date < start_date"
    print(f"  ✓ Invalid date range handled gracefully: '{invalid_date_data['date_error']}'")

    # Valid Date Range filtering
    valid_date_data = generate_report_data(report_type='events', start_date='2026-01-01', end_date='2028-12-31')
    assert len(valid_date_data['event_performance_report']['records']) > 0
    print("  ✓ Valid date range filtering operates correctly on database timestamps.")

    # -------------------------------------------------------------------------
    # TEST 6: CSV Export for All 4 Report Types
    # -------------------------------------------------------------------------
    print("\n[TEST 6] Validating CSV Export Functionality for All 4 Report Types...")
    csv_tests = [
        ('events', 'EventSphere_Event_Report.csv', 'Registered Attendees'),
        ('attendees', 'EventSphere_Attendee_Report.csv', 'Attendee Name'),
        ('budgets', 'EventSphere_Budget_Report.csv', 'Allocated Budget (INR)'),
        ('vendors', 'EventSphere_Vendor_Report.csv', 'Service Category'),
    ]

    for r_type, expected_filename, expected_col in csv_tests:
        r_data = generate_report_data(report_type=r_type)
        csv_resp = export_report_csv(r_type, r_data)
        assert csv_resp.status_code == 200
        assert 'text/csv; charset=utf-8-sig' in csv_resp['Content-Type']
        assert f'filename="{expected_filename}"' in csv_resp['Content-Disposition']

        # Parse CSV body
        content = csv_resp.content.decode('utf-8-sig')
        reader = csv.reader(io.StringIO(content))
        header_row = next(reader)
        assert expected_col in header_row, f"Header {expected_col} missing in {expected_filename}"
        row_count = sum(1 for _ in reader)
        assert row_count > 0, f"CSV {expected_filename} has no data rows"
        print(f"  ✓ {expected_filename}: HTTP 200, UTF-8 with BOM, {len(header_row)} columns, {row_count} data rows.")

    # -------------------------------------------------------------------------
    # TEST 7: PDF Report Generation for All 4 Report Types
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Validating PDF Report Generation for All 4 Report Types...")
    pdf_tests = [
        ('events', 'EventSphere_Event_Performance_Report.pdf'),
        ('attendees', 'EventSphere_Attendee_Registration_Report.pdf'),
        ('budgets', 'EventSphere_Budget_Report.pdf'),
        ('vendors', 'EventSphere_Vendor_Report.pdf'),
    ]

    for r_type, expected_filename in pdf_tests:
        r_data = generate_report_data(report_type=r_type)
        pdf_resp = export_report_pdf(r_type, r_data)
        assert pdf_resp.status_code == 200
        assert pdf_resp['Content-Type'] == 'application/pdf'
        assert f'filename="{expected_filename}"' in pdf_resp['Content-Disposition']
        
        pdf_bytes = pdf_resp.content
        assert len(pdf_bytes) > 1000, f"PDF file size too small: {len(pdf_bytes)} bytes"
        assert pdf_bytes.startswith(b'%PDF'), f"PDF does not begin with standard %PDF signature"
        print(f"  ✓ {expected_filename}: HTTP 200, Valid PDF ({len(pdf_bytes):,} bytes), Header b'%PDF'.")

    # -------------------------------------------------------------------------
    # TEST 8: REST API View Endpoints
    # -------------------------------------------------------------------------
    print("\n[TEST 8] Validating REST API View Endpoints...")
    endpoints = [
        (ReportsView.as_view(), '/api/reports/'),
        (EventReportView.as_view(), '/api/reports/events/'),
        (AttendeeReportView.as_view(), '/api/reports/attendees/'),
        (BudgetReportView.as_view(), '/api/reports/budgets/'),
        (VendorReportView.as_view(), '/api/reports/vendors/'),
        (ReportExportCsvView.as_view(), '/api/reports/export/csv/?report_type=events'),
        (ReportExportPdfView.as_view(), '/api/reports/export/pdf/?report_type=events'),
    ]

    for view_func, path in endpoints:
        req = factory.get(path)
        resp = view_func(req)
        assert resp.status_code == 200, f"Endpoint {path} failed with HTTP {resp.status_code}"
        print(f"  ✓ GET {path} returned HTTP 200.")

    print("\n" + "=" * 85)
    print("ALL MILESTONE 4 DAY 2 REPORTING & DATA VISUALIZATION TESTS PASSED! (100%)")
    print("=" * 85)

if __name__ == '__main__':
    run_tests()
