"""
Day 4 — Sponsorship Management & Approval Workflow REST API Automated Test Suite
Verifies all 17 test cases specified in the project requirements.
"""

import urllib.request
import urllib.error
import json
import base64
import time

BASE_URL = "http://127.0.0.1:8000/api"

# Basic auth credentials for testing authorization
ADMIN_AUTH = base64.b64encode(b"admin:admin123").decode("ascii")
ATTENDEE_AUTH = base64.b64encode(b"regular_attendee:attendee123").decode("ascii")


def make_request(endpoint, method="GET", data=None, auth_header=None):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if auth_header:
        headers["Authorization"] = f"Basic {auth_header}"

    req_data = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=req_data, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req) as response:
            status_code = response.status
            resp_body = response.read().decode("utf-8")
            try:
                body = json.loads(resp_body) if resp_body else {}
            except json.JSONDecodeError:
                body = resp_body
            return status_code, body
    except urllib.error.HTTPError as e:
        status_code = e.code
        err_body = e.read().decode("utf-8")
        try:
            body = json.loads(err_body) if err_body else {}
        except json.JSONDecodeError:
            body = err_body
        return status_code, body
    except Exception as ex:
        return 0, str(ex)


def run_tests():
    print("=" * 80)
    print("DAY 4 — SPONSORSHIP MANAGEMENT & APPROVAL WORKFLOW TEST SUITE")
    print("=" * 80)

    # -------------------------------------------------------------------------
    # SETUP: Create test venue & event
    # -------------------------------------------------------------------------
    status, venues = make_request("/venues/")
    assert status == 200 and len(venues) > 0, "No venues found"
    venue_id = venues[0]["id"]

    ts = int(time.time())
    event_payload = {
        "name": f"Day 4 Sponsorship Summit {ts}",
        "event_type": "Conference",
        "description": "Flagship tech event with high-tier corporate sponsorships",
        "start_at": f"2027-09-{(ts % 20) + 1:02d}T09:00:00Z",
        "end_at": f"2027-09-{(ts % 20) + 1:02d}T18:00:00Z",
        "expected_attendees": 500,
        "budget": 100000.00,
        "venue": venue_id,
        "status": "Confirmed"
    }
    status, ev_body = make_request("/events/", method="POST", data=event_payload)
    assert status == 201, f"Failed to create setup event: {ev_body}"
    event_id = ev_body["id"]
    print(f"[SETUP] Created Event #{event_id} '{event_payload['name']}' with planned budget ₹1,00,000")

    # Also assign budget record
    make_request("/budgets/", method="POST", data={"event": event_id, "total_budget": 100000.00})

    # =========================================================================
    # TEST 1: Register a new sponsor (POST /api/sponsorships/)
    # =========================================================================
    print("\n[TEST 1] Register a new sponsor (POST /api/sponsorships/)...")
    sponsor1_payload = {
        "event": event_id,
        "sponsor_name": "Google Cloud Global",
        "contact_person": "Sundar Narayanan",
        "email": f"sundar_{ts}@google.com",
        "phone": "+91 9876543210",
        "sponsorship_amount": 50000.00,
        "sponsorship_category": "Title Sponsor",
        "amount_received": 0.00,
        "notes": "Keynote naming rights and booth space"
    }
    status, sp1 = make_request("/sponsorships/", method="POST", data=sponsor1_payload)
    print(f"  HTTP Response: {status} -> {sp1}")
    assert status == 201, f"Expected 201 Created, got {status}: {sp1}"
    assert sp1["sponsor_name"] == "Google Cloud Global", "Sponsor name mismatch"
    assert float(sp1["sponsorship_amount"]) == 50000.00, "Sponsorship amount mismatch"
    assert sp1["payment_status"] == "Pending", "Payment status should default to Pending"
    sp1_id = sp1["id"]
    print(f"  => PASS: Sponsor #{sp1_id} registered successfully (HTTP 201 Created).")

    # =========================================================================
    # TEST 2: Register sponsor with missing fields
    # =========================================================================
    print("\n[TEST 2] Register sponsor with missing fields...")
    status, err_missing = make_request("/sponsorships/", method="POST", data={
        "event": event_id
        # Missing sponsor_name and sponsorship_amount
    })
    print(f"  HTTP Response: {status} -> {err_missing}")
    assert status == 400, f"Expected 400 Bad Request, got {status}"
    assert "sponsor_name" in err_missing or "sponsorship_amount" in err_missing, "Expected missing field errors"
    print(f"  => PASS: Missing required fields rejected with HTTP 400 validation error.")

    # =========================================================================
    # TEST 3: Register sponsor with invalid event ID
    # =========================================================================
    print("\n[TEST 3] Register sponsor with invalid event ID (event=999999)...")
    status, err_event = make_request("/sponsorships/", method="POST", data={
        "event": 999999,
        "sponsor_name": "Ghost Sponsor",
        "sponsorship_amount": 25000.00,
        "sponsorship_category": "Platinum Sponsor"
    })
    print(f"  HTTP Response: {status} -> {err_event}")
    assert status in [400, 404], f"Expected 400 or 404, got {status}"
    print(f"  => PASS: Invalid event ID correctly rejected with HTTP {status}.")

    # =========================================================================
    # TEST 4: Add invalid sponsorship amount (Zero or negative)
    # =========================================================================
    print("\n[TEST 4] Add invalid sponsorship amount (zero & negative)...")
    status, err_zero = make_request("/sponsorships/", method="POST", data={
        "event": event_id,
        "sponsor_name": "Zero Sponsor",
        "sponsorship_amount": 0.00,
        "sponsorship_category": "Gold Sponsor"
    })
    print(f"  Zero amount: HTTP {status} -> {err_zero}")
    assert status == 400, f"Expected 400, got {status}"

    status, err_neg = make_request("/sponsorships/", method="POST", data={
        "event": event_id,
        "sponsor_name": "Negative Sponsor",
        "sponsorship_amount": -10000.00,
        "sponsorship_category": "Silver Sponsor"
    })
    print(f"  Negative amount: HTTP {status} -> {err_neg}")
    assert status == 400, f"Expected 400, got {status}"
    print(f"  => PASS: Zero and negative amounts rejected with HTTP 400 validation error.")

    # Add second sponsor: Infosys Technologies (₹30,000 Gold Sponsor)
    sponsor2_payload = {
        "event": event_id,
        "sponsor_name": "Infosys Technologies",
        "contact_person": "Priya Sharma",
        "email": f"priya_{ts}@infosys.com",
        "phone": "+91 9876500000",
        "sponsorship_amount": 30000.00,
        "sponsorship_category": "Gold Sponsor",
        "amount_received": 15000.00,  # Partially paid upfront
        "notes": "Workshop track sponsor"
    }
    status, sp2 = make_request("/sponsorships/", method="POST", data=sponsor2_payload)
    assert status == 201, f"Failed to create sponsor 2: {sp2}"
    sp2_id = sp2["id"]
    assert sp2["payment_status"] == "Partially Paid", f"Expected Partially Paid, got {sp2['payment_status']}"

    # =========================================================================
    # TEST 5: View all sponsors (GET /api/sponsorships/)
    # =========================================================================
    print("\n[TEST 5] View all sponsors (GET /api/sponsorships/)...")
    status, sp_list = make_request(f"/sponsorships/?event={event_id}")
    print(f"  HTTP Response: {status}, Total Sponsors found: {len(sp_list)}")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert len(sp_list) >= 2, "Expected at least 2 sponsors"
    print(f"  => PASS: Sponsorship list displayed successfully (HTTP 200 OK).")

    # =========================================================================
    # TEST 6: Retrieve individual sponsor (GET /api/sponsorships/{id}/)
    # =========================================================================
    print(f"\n[TEST 6] Retrieve individual sponsor (GET /api/sponsorships/{sp1_id}/)...")
    status, sp_detail = make_request(f"/sponsorships/{sp1_id}/")
    print(f"  HTTP Response: {status}, Name: '{sp_detail.get('sponsor_name')}'")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert sp_detail["id"] == sp1_id, "ID mismatch"
    assert sp_detail["sponsorship_category"] == "Title Sponsor", "Category mismatch"
    print(f"  => PASS: Individual sponsor details retrieved successfully (HTTP 200 OK).")

    # =========================================================================
    # TEST 7: Update sponsorship details (PUT / PATCH)
    # =========================================================================
    print(f"\n[TEST 7] Update sponsorship details (PATCH /api/sponsorships/{sp1_id}/)...")
    status, sp_patched = make_request(f"/sponsorships/{sp1_id}/", method="PATCH", data={
        "contact_person": "Sundar Narayanan (VP)",
        "phone": "+91 9123456789"
    })
    print(f"  HTTP Response: {status}, Updated Contact: '{sp_patched.get('contact_person')}'")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert sp_patched["contact_person"] == "Sundar Narayanan (VP)", "Contact person not updated"
    print(f"  => PASS: Sponsorship details updated successfully (HTTP 200 OK).")

    # =========================================================================
    # TEST 8: Record sponsor payment
    # =========================================================================
    print(f"\n[TEST 8] Record sponsor payment (POST /api/sponsorships/{sp1_id}/record-payment/)...")
    # Pay full ₹50,000 for Google Cloud
    status, pay_res = make_request(f"/sponsorships/{sp1_id}/record-payment/", method="POST", data={
        "amount": 50000.00
    })
    print(f"  HTTP Response: {status} -> {pay_res}")
    assert status == 200, f"Expected 200 OK, got {status}: {pay_res}"
    assert float(pay_res["sponsorship"]["amount_received"]) == 50000.00, "Amount received mismatch"
    assert pay_res["sponsorship"]["payment_status"] == "Received", "Expected Received status"

    # Also test exceeding promised amount (should be rejected)
    status, err_exceed = make_request(f"/sponsorships/{sp1_id}/record-payment/", method="POST", data={
        "amount": 10000.00,
        "mode": "add"
    })
    print(f"  Exceed payment check: HTTP {status} -> {err_exceed}")
    assert status == 400, f"Expected 400 for exceeding amount, got {status}"
    print(f"  => PASS: Sponsor payment recorded; overpayment correctly blocked (HTTP 200 / 400).")

    # =========================================================================
    # TEST 9: Check sponsorship revenue calculations
    # =========================================================================
    print(f"\n[TEST 9] Check sponsorship revenue (GET /api/events/{event_id}/sponsorship-summary/)...")
    # Current state:
    # Sponsor 1: Pledged 50,000, Received 50,000
    # Sponsor 2: Pledged 30,000, Received 15,000
    # Total Value = 80,000
    # Total Revenue = 65,000
    # Pending Amount = 80,000 - 65,000 = 15,000
    status, sp_summary = make_request(f"/events/{event_id}/sponsorship-summary/")
    print(f"  HTTP Response: {status}")
    print(f"  Summary: {json.dumps(sp_summary, indent=2)}")
    assert status == 200, f"Expected 200 OK, got {status}: {sp_summary}"
    assert sp_summary["total_sponsorship_value"] == 80000.0, f"Expected 80000.0, got {sp_summary['total_sponsorship_value']}"
    assert sp_summary["total_sponsorship_revenue"] == 65000.0, f"Expected 65000.0, got {sp_summary['total_sponsorship_revenue']}"
    assert sp_summary["pending_sponsorship_amount"] == 15000.0, f"Expected 15000.0, got {sp_summary['pending_sponsorship_amount']}"
    assert sp_summary["sponsor_count"] == 2, f"Expected 2 sponsors, got {sp_summary['sponsor_count']}"
    print(f"  => PASS: Total Value (₹80k), Revenue (₹65k), and Pending (₹15k) calculated with 100% precision.")

    # =========================================================================
    # SETUP FOR EXPENSE APPROVAL TESTS
    # =========================================================================
    print("\n[SETUP] Creating 2 pending expense requests for approval testing...")
    # Expense A: Venue Audio/Visual Rigging (₹25,000)
    exp_a_payload = {
        "event": event_id,
        "title": "Audio/Visual Line Array & 4K LED Rigging",
        "category": "Equipment",
        "amount": 25000.00,
        "description": "Main keynote AV setup",
        "expense_date": "2027-09-15"
    }
    status, exp_a = make_request("/expenses/", method="POST", data=exp_a_payload)
    assert status == 201, f"Failed to create Expense A: {exp_a}"
    exp_a_id = exp_a["id"]
    assert exp_a["approval_status"] == "Pending", "Newly created expense should be Pending"

    # Expense B: Staff Catering & VIP Refreshments (₹10,000)
    exp_b_payload = {
        "event": event_id,
        "title": "VIP Speaker Hospitality",
        "category": "Catering",
        "amount": 10000.00,
        "description": "Hospitality suite food service",
        "expense_date": "2027-09-15"
    }
    status, exp_b = make_request("/expenses/", method="POST", data=exp_b_payload)
    assert status == 201, f"Failed to create Expense B: {exp_b}"
    exp_b_id = exp_b["id"]
    assert exp_b["approval_status"] == "Pending"

    # =========================================================================
    # TEST 10: View pending expense requests (GET /api/expenses/pending-approvals/)
    # =========================================================================
    print("\n[TEST 10] View pending expense requests (GET /api/expenses/pending-approvals/)...")
    status, pending_list = make_request(f"/expenses/pending-approvals/?event={event_id}")
    print(f"  HTTP Response: {status}, Total Pending found: {len(pending_list)}")
    assert status == 200, f"Expected 200 OK, got {status}"
    pending_ids = [e["id"] for e in pending_list]
    assert exp_a_id in pending_ids and exp_b_id in pending_ids, "Pending expenses not found in list"
    print(f"  => PASS: Pending expense requests displayed successfully (HTTP 200 OK).")

    # =========================================================================
    # TEST 11: Approve a pending expense (POST /api/expenses/{id}/approve/)
    # =========================================================================
    print(f"\n[TEST 11] Approve a pending expense #{exp_a_id} as authorized organizer...")
    status, app_res = make_request(
        f"/expenses/{exp_a_id}/approve/",
        method="POST",
        data={"remarks": "Approved. AV budget cleared by head organizer."},
        auth_header=ADMIN_AUTH
    )
    print(f"  HTTP Response: {status} -> {app_res.get('message')}")
    assert status == 200, f"Expected 200 OK, got {status}: {app_res}"
    assert app_res["expense"]["approval_status"] == "Approved", "Status was not changed to Approved"
    assert app_res["expense"]["reviewed_by_username"] == "admin", "Reviewer mismatch"
    print(f"  => PASS: Expense #{exp_a_id} successfully Approved with remarks (HTTP 200 OK).")

    # =========================================================================
    # TEST 12: Reject a pending expense (POST /api/expenses/{id}/reject/)
    # =========================================================================
    print(f"\n[TEST 12] Reject a pending expense #{exp_b_id} as authorized organizer...")
    status, rej_res = make_request(
        f"/expenses/{exp_b_id}/reject/",
        method="POST",
        data={"remarks": "Rejected: Quote exceeds catering hospitality allowance. Re-negotiate."},
        auth_header=ADMIN_AUTH
    )
    print(f"  HTTP Response: {status} -> {rej_res.get('message')}")
    assert status == 200, f"Expected 200 OK, got {status}: {rej_res}"
    assert rej_res["expense"]["approval_status"] == "Rejected", "Status was not changed to Rejected"
    print(f"  => PASS: Expense #{exp_b_id} successfully Rejected with remarks (HTTP 200 OK).")

    # =========================================================================
    # TEST 13: Approve an already approved expense
    # =========================================================================
    print(f"\n[TEST 13] Approve an already approved expense #{exp_a_id}...")
    status, err_reapprove = make_request(
        f"/expenses/{exp_a_id}/approve/",
        method="POST",
        data={"remarks": "Trying to approve again"},
        auth_header=ADMIN_AUTH
    )
    print(f"  HTTP Response: {status} -> {err_reapprove}")
    assert status == 400, f"Expected 400 Bad Request, got {status}"
    assert "already approved" in str(err_reapprove).lower(), "Expected already approved message"
    print(f"  => PASS: Re-approval correctly prevented with HTTP 400.")

    # =========================================================================
    # TEST 14: Reject an already rejected expense
    # =========================================================================
    print(f"\n[TEST 14] Reject an already rejected expense #{exp_b_id}...")
    status, err_rereject = make_request(
        f"/expenses/{exp_b_id}/reject/",
        method="POST",
        data={"remarks": "Trying to reject again"},
        auth_header=ADMIN_AUTH
    )
    print(f"  HTTP Response: {status} -> {err_rereject}")
    assert status == 400, f"Expected 400 Bad Request, got {status}"
    assert "already rejected" in str(err_rereject).lower(), "Expected already rejected message"
    print(f"  => PASS: Re-rejection correctly prevented with HTTP 400.")

    # =========================================================================
    # TEST 15: Approve expense as unauthorized user
    # =========================================================================
    print(f"\n[TEST 15] Approve expense as unauthorized user (regular_attendee)...")
    # Create temporary expense C for testing unauthorized call
    status, exp_c = make_request("/expenses/", method="POST", data={
        "event": event_id,
        "title": "Unauthorized Test Expense",
        "category": "Marketing",
        "amount": 5000.00,
        "expense_date": "2027-09-15"
    })
    exp_c_id = exp_c["id"]

    # 15a: Test unauthenticated (no credentials) -> 401
    status, err_unauth = make_request(f"/expenses/{exp_c_id}/approve/", method="POST", data={})
    print(f"  Unauthenticated attempt: HTTP {status}")
    assert status in [401, 403], f"Expected 401 or 403, got {status}"

    # 15b: Test authenticated as non-staff regular attendee -> 403 Forbidden
    status, err_forbidden = make_request(
        f"/expenses/{exp_c_id}/approve/",
        method="POST",
        data={},
        auth_header=ATTENDEE_AUTH
    )
    print(f"  Ordinary Attendee attempt: HTTP {status} -> {err_forbidden}")
    assert status == 403, f"Expected 403 Forbidden, got {status}"
    print(f"  => PASS: Unauthorized approval request blocked with HTTP 403 Access Denied.")

    # =========================================================================
    # TEST 16: Check budget after approval
    # =========================================================================
    print(f"\n[TEST 16] Check budget after approval (GET /api/events/{event_id}/budget-summary/)...")
    # For Event #{event_id}:
    # Budget: ₹1,00,000
    # Expense A (Approved): ₹25,000
    # Expense B (Rejected): ₹10,000 -> NOT counted in spending!
    # Expense C (Pending): ₹5,000 -> NOT counted in official approved spending!
    # Official Spent (approved_expenses): ₹25,000
    # Remaining Budget: 1,00,000 - 25,000 = 75,000
    # Budget Utilization: (25,000 / 1,00,000) * 100 = 25.0%
    status, b_summary = make_request(f"/events/{event_id}/budget-summary/")
    print(f"  HTTP Response: {status}")
    print(f"  Budget Summary: {json.dumps(b_summary, indent=2)}")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert b_summary["approved_expenses"] == 25000.0, f"Expected approved 25000.0, got {b_summary['approved_expenses']}"
    assert b_summary["total_expenses"] == 25000.0, f"Expected total_expenses 25000.0, got {b_summary['total_expenses']}"
    assert b_summary["remaining_budget"] == 75000.0, f"Expected remaining 75000.0, got {b_summary['remaining_budget']}"
    assert b_summary["budget_utilization"] == 25.0, f"Expected utilization 25.0%, got {b_summary['budget_utilization']}"
    assert b_summary["pending_expenses"] == 5000.0, f"Expected pending 5000.0, got {b_summary['pending_expenses']}"
    assert b_summary["rejected_expenses"] == 10000.0, f"Expected rejected 10000.0, got {b_summary['rejected_expenses']}"
    print(f"  => PASS: Approved spending (₹25k) and Remaining Budget (₹75k) recalculated accurately.")

    # =========================================================================
    # TEST 17: Check dashboard summaries (GET /api/sponsorships/summary/?event_id=)
    # =========================================================================
    print(f"\n[TEST 17] Check dashboard summaries (GET /api/sponsorships/summary/?event_id={event_id})...")
    status, dash_summary = make_request(f"/sponsorships/summary/?event_id={event_id}")
    print(f"  HTTP Response: {status}")
    print(f"  Dashboard Sponsorship Summary: {json.dumps(dash_summary, indent=2)}")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert dash_summary["event_id"] == event_id, "Event ID mismatch"
    assert dash_summary["total_sponsorship_value"] == 80000.0, "Total value mismatch"
    assert dash_summary["total_sponsorship_revenue"] == 65000.0, "Revenue mismatch"
    assert dash_summary["pending_sponsorship_amount"] == 15000.0, "Pending amount mismatch"
    assert dash_summary["sponsor_count"] == 2, "Sponsor count mismatch"
    print(f"  => PASS: Dashboard summaries match all metrics with 100% accuracy.")

    print("\n" + "=" * 80)
    print("ALL 17 DAY 4 SPONSORSHIP & APPROVAL REST API TESTS PASSED! (17/17 - 100%)")
    print("=" * 80)


if __name__ == "__main__":
    run_tests()

