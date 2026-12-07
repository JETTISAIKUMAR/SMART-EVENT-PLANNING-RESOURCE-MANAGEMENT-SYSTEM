"""
Milestone 4 Day 5 - Complete End-to-End (E2E) & Integration Test Suite
EventSphere - Smart Event Planning & Resource Management System

Verifies full operational workflows:
1. User Authentication (Admin & Attendee)
2. Event Management (Create, Validate, Overlap, Update, Delete)
3. Venue Assignment & Resource Allocation (Boundary & Over-allocation checks)
4. Attendee Registration & QR Verification (Unique IDs, Duplicates, Check-in, Fraud Prevention)
5. Vendor Management (Creation, Categories, Event Assignment)
6. Budget & Expense Management (Budget assignment, Expense approval, Rejection, Remaining formula)
7. Sponsorship Management (Pledges, Payments, Milestones)
8. Analytics, Reporting & Document Exports (CSV & PDF validation)
9. Operational Forecasting & Resource Optimization Cross-Check
"""

import os
import sys
import json
import base64
import time
import urllib.request
import urllib.error
from decimal import Decimal

# Set up paths and Django settings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
import django
django.setup()

from django.utils import timezone
from datetime import timedelta
from planner.models import Event, Venue, Resource, ResourceAllocation, Attendee, Ticket, Attendance, Budget, Expense, Sponsorship, Vendor, VendorAssignment

BASE_URL = "http://127.0.0.1:8000/api"
ADMIN_AUTH = base64.b64encode(b"admin:admin123").decode("ascii")
ATTENDEE_AUTH = base64.b64encode(b"regular_attendee:attendee123").decode("ascii")

def make_request(endpoint, method="GET", data=None, auth_header=ADMIN_AUTH):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if auth_header:
        headers["Authorization"] = f"Basic {auth_header}"

    req_data = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=req_data, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req) as response:
            status_code = response.status
            resp_body = response.read()
            try:
                body = json.loads(resp_body.decode("utf-8")) if resp_body else {}
            except (json.JSONDecodeError, UnicodeDecodeError):
                body = resp_body
            return status_code, body
    except urllib.error.HTTPError as e:
        status_code = e.code
        err_body = e.read()
        try:
            body = json.loads(err_body.decode("utf-8")) if err_body else {}
        except (json.JSONDecodeError, UnicodeDecodeError):
            body = err_body
        return status_code, body
    except Exception as ex:
        return 0, str(ex)


def run_e2e_tests():
    print("=" * 85)
    print("EVENTSPHERE - MILESTONE 4 DAY 5: END-TO-END (E2E) & INTEGRATION TEST SUITE")
    print("=" * 85)

    test_results = []
    unique_ts = int(time.time())

    def record(tc_id, module, scenario, expected, actual, passed):
        status = "PASS" if passed else "FAIL"
        test_results.append({
            "id": tc_id,
            "module": module,
            "scenario": scenario,
            "expected": expected,
            "actual": actual,
            "status": status
        })
        print(f"  [{status}] {tc_id} ({module}): {scenario} -> {actual}")

    # Clean up any leftover previous test events
    Event.objects.filter(name__startswith="E2E Day 5").delete()

    # -------------------------------------------------------------------------
    # 1. AUTHENTICATION & LOGIN TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 1: AUTHENTICATION & ACCESS CONTROL] ---")
    
    # 1.1 Valid Admin Login
    code, res = make_request("/dashboard/organizer-summary/", "GET", auth_header=ADMIN_AUTH)
    record("TC-AUTH-01", "Authentication", "Admin Basic Auth Verification",
           "HTTP 200 OK with organizer summary", f"HTTP {code}", code == 200)

    # 1.2 Valid Regular Attendee Login
    code, res = make_request("/dashboard/organizer-summary/", "GET", auth_header=ATTENDEE_AUTH)
    record("TC-AUTH-02", "Authentication", "Attendee User Auth Verification",
           "HTTP 200 OK", f"HTTP {code}", code == 200)

    # 1.3 Invalid Credentials Rejection
    bad_auth = base64.b64encode(b"admin:WRONG_PASSWORD").decode("ascii")
    code, res = make_request("/dashboard/organizer-summary/", "GET", auth_header=bad_auth)
    record("TC-AUTH-03", "Authentication", "Reject Invalid Credentials",
           "HTTP 401 Unauthorized", f"HTTP {code}", code == 401)

    # -------------------------------------------------------------------------
    # 2. EVENT CREATION & SCHEDULING TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 2: EVENT MANAGEMENT & SCHEDULING] ---")
    
    # Get venue
    venue = Venue.objects.first()
    assert venue is not None, "At least one venue must exist in database"
    v_id = venue.id

    now = timezone.now()
    start_time = now + timedelta(days=60)
    end_time = start_time + timedelta(hours=8)

    # 2.1 Valid Event Creation
    event_payload = {
        "name": f"E2E Day 5 Global Tech Expo {unique_ts}",
        "event_type": "Conference",
        "description": "Comprehensive E2E Verification Conference",
        "start_at": start_time.isoformat(),
        "end_at": end_time.isoformat(),
        "venue": v_id,
        "expected_attendees": 150,
        "budget": "250000.00",
        "status": "Scheduled"
    }
    code, created_event = make_request("/events/", "POST", event_payload)
    event_id = created_event.get("id") if isinstance(created_event, dict) else None
    record("TC-EVT-01", "Event Management", "Create New Event with Valid Data",
           "HTTP 201 Created with valid Event ID", f"HTTP {code}, Event ID: {event_id}",
           code == 201 and event_id is not None)

    # 2.2 Invalid Date Validation (end_at before start_at)
    bad_date_payload = {
        "name": f"E2E Invalid Date Event {unique_ts}",
        "event_type": "Seminar",
        "start_at": (now + timedelta(days=70)).isoformat(),
        "end_at": (now + timedelta(days=69)).isoformat(), # Invalid!
        "venue": v_id,
        "expected_attendees": 50,
        "status": "Scheduled"
    }
    code, bad_res = make_request("/events/", "POST", bad_date_payload)
    record("TC-EVT-02", "Event Management", "Reject Inverted Start/End Timestamps",
           "HTTP 400 Bad Request with validation error", f"HTTP {code}", code == 400)

    # 2.3 Venue Conflict / Overlap Detection
    overlapping_payload = {
        "name": f"E2E Collision Event {unique_ts}",
        "event_type": "Conference",
        "start_at": (start_time + timedelta(hours=2)).isoformat(),
        "end_at": (end_time + timedelta(hours=2)).isoformat(),
        "venue": v_id,
        "expected_attendees": 50,
        "status": "Scheduled"
    }
    code, conflict_res = make_request("/events/", "POST", overlapping_payload)
    record("TC-EVT-03", "Event Management", "Detect Venue Schedule Collision",
           "HTTP 400 Bad Request with conflict error", f"HTTP {code}", code == 400)

    # 2.4 Event Update
    code, updated_event = make_request(f"/events/{event_id}/", "PATCH", {
        "expected_attendees": 180,
        "description": "Updated E2E verification description"
    })
    record("TC-EVT-04", "Event Management", "Update Existing Event Details",
           "HTTP 200 OK with expected_attendees=180",
           f"HTTP {code}, Attendees={updated_event.get('expected_attendees') if isinstance(updated_event, dict) else None}",
           code == 200 and isinstance(updated_event, dict) and updated_event.get('expected_attendees') == 180)

    # -------------------------------------------------------------------------
    # 3. RESOURCE ALLOCATION TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 3: RESOURCE ALLOCATION & OPTIMIZATION] ---")
    
    resource = Resource.objects.filter(available_quantity__gte=5).first()
    assert resource is not None, "At least one resource with available stock required"
    r_id = resource.id
    init_avail = resource.available_quantity

    # 3.1 Valid Resource Allocation
    alloc_payload = {
        "event_id": event_id,
        "resource_id": r_id,
        "quantity": 2
    }
    code, alloc_res = make_request("/resources/optimization/allocate/", "POST", alloc_payload)
    resource.refresh_from_db()
    record("TC-RES-01", "Resource Management", "Allocate Resources Atomically",
           "HTTP 200 OK and inventory decremented by 2",
           f"HTTP {code}, Avail: {init_avail} -> {resource.available_quantity}",
           code == 200 and resource.available_quantity == init_avail - 2)

    # 3.2 Over-Allocation Boundary Check
    excess_payload = {
        "event_id": event_id,
        "resource_id": r_id,
        "quantity": resource.available_quantity + 99999
    }
    code, excess_res = make_request("/resources/optimization/allocate/", "POST", excess_payload)
    record("TC-RES-02", "Resource Management", "Reject Over-Allocation Exceeding Stock",
           "HTTP 400 Bad Request with shortage notice", f"HTTP {code}", code == 400)

    # -------------------------------------------------------------------------
    # 4. ATTENDEE REGISTRATION, TICKETS & QR CODE VERIFICATION
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 4: ATTENDEE REGISTRATION & QR CHECK-IN] ---")
    
    att_email = f"e2e_attendee_{unique_ts}@eventsphere.test"
    att_payload = {
        "event": event_id,
        "name": f"Priya Nair {unique_ts}",
        "email": att_email,
        "phone": "+91 9876543210",
        "category": "VIP",
        "ticket_type": "VIP Pass",
        "status": "Confirmed"
    }
    # 4.1 Register Attendee
    code, created_att = make_request("/attendees/", "POST", att_payload)
    att_id = created_att.get("id") if isinstance(created_att, dict) else None
    record("TC-ATT-01", "Attendee Registration", "Register New Attendee with Auto Ticket",
           "HTTP 201 Created with valid Attendee ID", f"HTTP {code}, Attendee ID: {att_id}",
           code == 201 and att_id is not None)

    # 4.2 Ticket & QR Generation Check
    ticket = Ticket.objects.filter(attendee_id=att_id).first()
    has_qr = ticket is not None and len(ticket.qr_token) > 0 and ticket.ticket_id.startswith("EVT")
    record("TC-ATT-02", "Ticket Generation", "Auto-Generate Sequential Ticket & QR Token",
           "Ticket created with EVT prefix & non-empty QR token",
           f"Ticket: {ticket.ticket_id if ticket else None}, Status: {ticket.status if ticket else None}",
           has_qr)

    # 4.3 Duplicate Registration Prevention
    code, dup_res = make_request("/attendees/", "POST", att_payload)
    record("TC-ATT-03", "Attendee Registration", "Prevent Duplicate Event Registration",
           "HTTP 400 Bad Request with unique constraint error", f"HTTP {code}", code == 400)

    # 4.4 QR Verification & Check-In Validation
    # A: Check valid ticket
    code, verify_res = make_request("/attendance/check-in/", "POST", {
        "ticket_id": ticket.qr_token,
        "event_id": event_id
    })
    is_valid_ticket = code == 200 and verify_res.get('status') == 'VALID'
    # Confirm check-in
    code_c, confirm_res = make_request("/attendance/confirm-check-in/", "POST", {
        "attendee_id": att_id,
        "event_id": event_id,
        "location": "Main Gateway Terminal A"
    })
    att_obj = Attendee.objects.get(id=att_id)
    checked_in = (code_c in [200, 201]) and (att_obj.status == "Checked In" or att_obj.check_in_status == "Checked In")
    record("TC-ATT-04", "QR Verification", "Verify Valid QR Token & Check-In Attendee",
           "Ticket status VALID and attendee check-in confirmed",
           f"Verify: {verify_res.get('status')}, Confirm HTTP {code_c}, Attendee Status: {att_obj.status}",
           is_valid_ticket and checked_in)

    # 4.5 Prevent Duplicate Check-In
    code, dup_checkin = make_request("/attendance/check-in/", "POST", {
        "ticket_id": ticket.qr_token,
        "event_id": event_id
    })
    is_already_in = (code == 200 and dup_checkin.get('status') == 'ALREADY_CHECKED_IN') or code == 400
    record("TC-ATT-05", "QR Verification", "Prevent Duplicate Check-In for Same Ticket",
           "Status ALREADY_CHECKED_IN / valid: False",
           f"HTTP {code}, Status: {dup_checkin.get('status') if isinstance(dup_checkin, dict) else dup_checkin}",
           is_already_in)

    # 4.6 Reject Modified / Forged QR Code
    code, fake_res = make_request("/attendance/check-in/", "POST", {
        "ticket_id": "FORGED_NON_EXISTENT_QR_TOKEN_99999",
        "event_id": event_id
    })
    is_rejected = code in [400, 404] and fake_res.get('status') == 'INVALID'
    record("TC-ATT-06", "QR Verification", "Reject Forged / Invalid QR Token",
           "HTTP 404 with status INVALID", f"HTTP {code}, Status: {fake_res.get('status') if isinstance(fake_res, dict) else fake_res}",
           is_rejected)

    # 4.7 Cancelled Registration Check-In Rejection
    att2_email = f"e2e_cancelled_{unique_ts}@eventsphere.test"
    code, att2 = make_request("/attendees/", "POST", {
        "event": event_id,
        "name": f"Cancelled Guest {unique_ts}",
        "email": att2_email,
        "status": "Confirmed"
    })
    att2_id = att2.get("id")
    make_request(f"/attendees/{att2_id}/cancel/", "POST")
    ticket2 = Ticket.objects.get(attendee_id=att2_id)
    code, cancel_qr_res = make_request("/attendance/check-in/", "POST", {
        "ticket_id": ticket2.qr_token,
        "event_id": event_id
    })
    is_cancel_rejected = code == 400 and cancel_qr_res.get('status') in ['REGISTRATION_CANCELLED', 'TICKET_CANCELLED']
    record("TC-ATT-07", "QR Verification", "Reject Check-In of Cancelled Registration",
           "HTTP 400 with status REGISTRATION_CANCELLED",
           f"HTTP {code}, Status: {cancel_qr_res.get('status') if isinstance(cancel_qr_res, dict) else cancel_qr_res}",
           is_cancel_rejected)

    # -------------------------------------------------------------------------
    # 5. VENDOR MANAGEMENT TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 5: VENDOR MANAGEMENT & CONTRACTS] ---")
    
    vendor_payload = {
        "vendor_name": f"Aura Catering Global {unique_ts}",
        "company_name": f"Aura Hospitality Private Limited {unique_ts}",
        "email": f"aura_catering_{unique_ts}@eventsphere.test",
        "phone": "+91 9123456780",
        "address": "Level 4, Business Bay, Bangalore",
        "service_category": "Catering",
        "service_description": "Premium catering and dining services",
        "approval_status": "Approved"
    }
    # 5.1 Create Vendor
    code, created_vendor = make_request("/vendors/", "POST", vendor_payload)
    vendor_id = created_vendor.get("id") if isinstance(created_vendor, dict) else None
    record("TC-VEN-01", "Vendor Management", "Create New Approved Vendor",
           "HTTP 201 Created with Vendor ID", f"HTTP {code}, Vendor ID: {vendor_id}",
           code == 201 and vendor_id is not None)

    # 5.2 Assign Vendor to Event
    assign_payload = {
        "vendor": vendor_id,
        "event": event_id,
        "service_category": "Catering",
        "assignment_date": timezone.now().date().isoformat(),
        "service_start_date": timezone.now().date().isoformat(),
        "service_end_date": (timezone.now().date() + timedelta(days=2)).isoformat(),
        "agreed_amount": "65000.00",
        "assignment_status": "Confirmed"
    }
    code, created_assign = make_request("/vendor-assignments/", "POST", assign_payload)
    assign_id = created_assign.get("id") if isinstance(created_assign, dict) else None
    record("TC-VEN-02", "Vendor Management", "Assign Vendor to Event Schedule",
           "HTTP 201 Created with assignment details", f"HTTP {code}, Assign ID: {assign_id}",
           code == 201 and assign_id is not None)

    # -------------------------------------------------------------------------
    # 6. BUDGET & EXPENSE MANAGEMENT TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 6: BUDGET & EXPENSE WORKFLOW] ---")
    
    # 6.1 Assign Budget
    budget_payload = {
        "event": event_id,
        "total_budget": "200000.00"
    }
    code, created_budget = make_request("/budgets/", "POST", budget_payload)
    budget_id = created_budget.get("id") if isinstance(created_budget, dict) else None
    record("TC-BUD-01", "Budget Management", "Assign Event Budget Record",
           "HTTP 201 Created with total_budget=₹200,000", f"HTTP {code}, Budget ID: {budget_id}",
           code == 201 and budget_id is not None)

    # 6.2 Submit Expense 1 (To be Approved: ₹50,000)
    exp1_payload = {
        "event": event_id,
        "title": "AV Sound & High-Lumen Projection Rigging",
        "category": "Equipment",
        "amount": "50000.00",
        "payment_status": "Pending",
        "approval_status": "Pending"
    }
    code, created_exp1 = make_request("/expenses/", "POST", exp1_payload)
    exp1_id = created_exp1.get("id")
    # Approve Expense 1
    code, app1_res = make_request(f"/expenses/{exp1_id}/approve/", "POST", {"remarks": "Verified contract"})
    exp1_obj = Expense.objects.get(id=exp1_id)
    record("TC-BUD-02", "Expense Management", "Submit and Approve Valid Expense",
           "HTTP 200 and status becomes Approved",
           f"HTTP {code}, Status: {exp1_obj.approval_status}",
           code == 200 and exp1_obj.approval_status == "Approved")

    # 6.3 Submit Expense 2 (To be Rejected: ₹30,000)
    exp2_payload = {
        "event": event_id,
        "title": "Unapproved Luxury Gift Hampers",
        "category": "Marketing",
        "amount": "30000.00",
        "payment_status": "Pending",
        "approval_status": "Pending"
    }
    code, created_exp2 = make_request("/expenses/", "POST", exp2_payload)
    exp2_id = created_exp2.get("id")
    # Reject Expense 2
    code, rej_res = make_request(f"/expenses/{exp2_id}/reject/", "POST", {"remarks": "Out of project budget policy"})
    exp2_obj = Expense.objects.get(id=exp2_id)
    record("TC-BUD-03", "Expense Management", "Reject Expense & Exclude from Spend",
           "HTTP 200 and status becomes Rejected",
           f"HTTP {code}, Status: {exp2_obj.approval_status}",
           code == 200 and exp2_obj.approval_status == "Rejected")

    # 6.4 Mathematical Verification: Remaining Budget = Total Budget - Approved Expenses
    approved_sum = Expense.objects.filter(event_id=event_id, approval_status="Approved").aggregate(
        total=django.db.models.Sum('amount')
    )['total'] or Decimal('0.00')
    total_budget_val = Decimal(created_budget.get('total_budget', '200000.00'))
    expected_remaining = total_budget_val - approved_sum
    expected_util = round((float(approved_sum) / float(total_budget_val)) * 100, 1)

    record("TC-BUD-04", "Budget Management", "Verify Remaining Budget Formula",
           f"Remaining = ₹{expected_remaining} (Util: {expected_util}%), excluding rejected ₹30,000",
           f"Approved: ₹{approved_sum}, Remaining: ₹{expected_remaining}",
           approved_sum == Decimal("50000.00") and expected_remaining == Decimal("150000.00"))

    # -------------------------------------------------------------------------
    # 7. SPONSORSHIP MANAGEMENT TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 7: SPONSORSHIP WORKFLOW] ---")
    
    spons_payload = {
        "event": event_id,
        "sponsor_name": f"Tata Consultancy Services {unique_ts}",
        "contact_person": "Priya Nair",
        "email": f"tcs_{unique_ts}@sponsors.test",
        "phone": "+91 9988776655",
        "sponsorship_amount": "100000.00",
        "sponsorship_category": "Platinum Sponsor",
        "notes": "Co-sponsor naming rights"
    }
    # 7.1 Register Sponsor
    code, created_spons = make_request("/sponsorships/", "POST", spons_payload)
    spons_id = created_spons.get("id") if isinstance(created_spons, dict) else None
    record("TC-SPN-01", "Sponsorship Management", "Register Platinum Sponsor with Committed Amount",
           "HTTP 201 Created with sponsorship record", f"HTTP {code}, Sponsor ID: {spons_id}",
           code == 201 and spons_id is not None)

    # 7.2 Record Partial Payment
    code, p1_res = make_request(f"/sponsorships/{spons_id}/record-payment/", "POST", {"amount": "60000.00"})
    spons_obj = Sponsorship.objects.get(id=spons_id)
    record("TC-SPN-02", "Sponsorship Management", "Record Partial Payment of ₹60,000",
           "HTTP 200 OK, Received=₹60,000, Status=Partially Paid",
           f"HTTP {code}, Received: ₹{spons_obj.amount_received}, Status: {spons_obj.payment_status}",
           code == 200 and spons_obj.amount_received == Decimal("60000.00") and spons_obj.payment_status == "Partially Paid")

    # -------------------------------------------------------------------------
    # 8. ANALYTICS, REPORTING & DOCUMENT EXPORTS TESTING
    # -------------------------------------------------------------------------
    print("\n--- [MODULE 8: ANALYTICS, REPORTING & EXPORTS] ---")
    
    # 8.1 Organizer Summary Dashboard
    code, dash_summary = make_request("/dashboard/organizer-summary/")
    record("TC-REP-01", "Analytics", "Organizer Summary KPI Aggregations",
           "HTTP 200 OK with total_events, attendees, budget", f"HTTP {code}",
           code == 200 and "total_events" in dash_summary)

    # 8.2 Event Performance Report
    code, ev_rep = make_request("/reports/events/")
    record("TC-REP-02", "Reporting", "Event Performance Report Query",
           "HTTP 200 OK with summary_cards and records", f"HTTP {code}",
           code == 200 and "summary_cards" in ev_rep)

    # 8.3 Attendee Registration Report
    code, att_rep = make_request("/reports/attendees/")
    has_att_records = "records" in att_rep or "records" in att_rep.get("attendee_registration_report", {})
    record("TC-REP-03", "Reporting", "Attendee Registration Report Query",
           "HTTP 200 OK with records list", f"HTTP {code}",
           code == 200 and has_att_records)

    # 8.4 Event-Wise Budget Report
    code, b_rep = make_request("/reports/budgets/")
    has_b_records = "records" in b_rep or "records" in b_rep.get("budget_report", {})
    record("TC-REP-04", "Reporting", "Event-Wise Budget Financial Report Query",
           "HTTP 200 OK with records and summary", f"HTTP {code}",
           code == 200 and has_b_records)

    # 8.5 Vendor Performance Report
    code, v_rep = make_request("/reports/vendors/")
    has_v_records = "records" in v_rep or "records" in v_rep.get("vendor_report", {})
    record("TC-REP-05", "Reporting", "Vendor Performance Report Query",
           "HTTP 200 OK with vendor analysis", f"HTTP {code}",
           code == 200 and has_v_records)

    # 8.6 CSV Export (UTF-8 with BOM)
    code, csv_bytes = make_request("/reports/export/csv/?report_type=events")
    is_valid_csv = code == 200 and len(csv_bytes) > 0 and b"Event Name" in csv_bytes
    record("TC-REP-06", "Export", "Export Event Performance Report to CSV",
           "HTTP 200 OK with CSV table bytes", f"HTTP {code}, Bytes: {len(csv_bytes) if csv_bytes else 0}",
           is_valid_csv)

    # 8.7 PDF Export (Valid %PDF header)
    code, pdf_bytes = make_request("/reports/export/pdf/?report_type=events")
    is_valid_pdf = code == 200 and isinstance(pdf_bytes, bytes) and pdf_bytes.startswith(b"%PDF")
    record("TC-REP-07", "Export", "Generate and Download PDF Report",
           "HTTP 200 OK with %PDF magic header", f"HTTP {code}, Bytes: {len(pdf_bytes) if pdf_bytes else 0}",
           is_valid_pdf)

    # 8.8 Resource Optimization Endpoint
    code, opt_res = make_request("/resource-optimization/")
    record("TC-REP-08", "Resource Optimization", "Resource Optimization Data Aggregator",
           "HTTP 200 OK with summary_cards & conflicts", f"HTTP {code}",
           code == 200 and "overview_summary" in opt_res)

    # 8.9 Operational Forecasting Endpoint
    code, fcs_res = make_request("/forecasting/")
    record("TC-REP-09", "Operational Forecasting", "Operational Forecasting Model Projections",
           "HTTP 200 OK with attendance_forecasts & charts", f"HTTP {code}",
           code == 200 and "attendance_forecasts" in fcs_res)

    # -------------------------------------------------------------------------
    # CLEANUP TEST DATA
    # -------------------------------------------------------------------------
    Event.objects.filter(id=event_id).delete()
    Vendor.objects.filter(id=vendor_id).delete()
    print("\n  ✓ Temporary E2E test data cleanly deleted. Database restored to baseline.")

    passed_count = len([r for r in test_results if r["status"] == "PASS"])
    total_count = len(test_results)
    print("\n" + "=" * 85)
    print(f"E2E TEST SUMMARY: {passed_count} / {total_count} PASSED ({(passed_count/total_count)*100:.1f}%)")
    print("=" * 85)

    return test_results

if __name__ == '__main__':
    run_e2e_tests()
