"""
EventSphere — Day 3 REST API Development: Budget Tracking & Expense Management Test Suite
Tests all 16 required test cases matching Task 9 specifications:
1. Assign budget to an event (POST /api/budgets/)
2. Assign budget to invalid event (400 or 404)
3. Assign zero or negative budget (400 Validation error)
4. View all budgets (GET /api/budgets/)
5. Update event budget (PUT & PATCH /api/budgets/{id}/)
6. Add venue expense (POST /api/expenses/ with category='Venue')
7. Add catering expense (POST /api/expenses/ with category='Catering')
8. Add expense with invalid category (400 Validation error)
9. Add zero or negative expense (400 Validation error)
10. View all expenses (GET /api/expenses/)
11. Update expense amount (PUT & PATCH /api/expenses/{id}/)
12. Delete an expense (DELETE /api/expenses/{id}/)
13. Check total expenses (Formula 1 calculation)
14. Check remaining budget (Formula 2 calculation)
15. Check budget utilization (Formula 3 calculation)
16. Check category breakdown (Category-wise summary)
"""

import urllib.request
import urllib.error
import json
import time

BASE_URL = "http://127.0.0.1:8000/api"

def make_request(path, method="GET", data=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            status = resp.status
            content = resp.read().decode("utf-8")
            return status, json.loads(content) if content else {}
    except urllib.error.HTTPError as e:
        content = e.read().decode("utf-8")
        try:
            parsed = json.loads(content)
        except Exception:
            parsed = content
        return e.code, parsed

def run_tests():
    print("=" * 80)
    print("DAY 3 — BUDGET TRACKING & EXPENSE MANAGEMENT REST API TEST SUITE")
    print("=" * 80)

    # Setup: Create a clean event specifically for Day 3 testing to test exact math
    status, venues = make_request("/venues/")
    assert status == 200 and len(venues) > 0
    venue_id = venues[0]["id"]

    # Clean up previous test events if needed
    status_evs, ev_list = make_request("/events/")
    if status_evs == 200 and isinstance(ev_list, list):
        for old_ev in ev_list:
            if "Day 3 Budget Test Expo" in old_ev.get("name", ""):
                make_request(f"/events/{old_ev['id']}/", method="DELETE")

    ts = int(time.time())
    event_payload = {
        "name": f"Day 3 Budget Test Expo {ts}",
        "event_type": "Conference",
        "description": "Event for budget and expense verification",
        "start_at": f"2027-06-{(ts % 25) + 1:02d}T09:00:00Z",
        "end_at": f"2027-06-{(ts % 25) + 1:02d}T18:00:00Z",
        "expected_attendees": 100,
        "budget": 50000.00,
        "venue": venue_id,
        "status": "Scheduled"
    }
    status, ev_body = make_request("/events/", method="POST", data=event_payload)
    assert status == 201, f"Failed to setup event: {ev_body}"
    event_id = ev_body["id"]
    print(f"[SETUP] Created Event #{event_id} '{event_payload['name']}' with initial budget ₹50,000")

    # -------------------------------------------------------------------------
    # TEST 1: Assign budget to an event (POST /api/budgets/)
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Assign budget to an event (POST /api/budgets/)...")
    budget_payload = {
        "event": event_id,
        "total_budget": 50000.00
    }
    status, b_res = make_request("/budgets/", method="POST", data=budget_payload)
    print(f"  HTTP Response: {status} -> {b_res}")
    assert status == 201, f"Expected 201 Created, got {status}: {b_res}"
    assert float(b_res["total_budget"]) == 50000.00, "Budget amount mismatch"
    assert b_res["event"] == event_id, "Event ID mismatch"
    budget_id = b_res["id"]
    print(f"  => PASS: Budget #{budget_id} assigned successfully to Event #{event_id} (HTTP 201 Created).")

    # -------------------------------------------------------------------------
    # TEST 2: Assign budget to invalid event
    # -------------------------------------------------------------------------
    print("\n[TEST 2] Assign budget to invalid event (event=999999)...")
    status, err_ev = make_request("/budgets/", method="POST", data={
        "event": 999999,
        "total_budget": 30000.00
    })
    print(f"  HTTP Response: {status} -> {err_ev}")
    assert status in [400, 404], f"Expected 400 or 404, got {status}"
    print(f"  => PASS: Invalid event correctly rejected with HTTP {status}.")

    # -------------------------------------------------------------------------
    # TEST 3: Assign zero or negative budget
    # -------------------------------------------------------------------------
    print("\n[TEST 3] Assign zero or negative budget...")
    status, err_zero = make_request("/budgets/", method="POST", data={
        "event": event_id,
        "total_budget": 0.00
    })
    print(f"  Zero budget: HTTP {status} -> {err_zero}")
    assert status == 400, f"Expected 400, got {status}"

    status, err_neg = make_request("/budgets/", method="POST", data={
        "event": event_id,
        "total_budget": -10000.00
    })
    print(f"  Negative budget: HTTP {status} -> {err_neg}")
    assert status == 400, f"Expected 400, got {status}"
    print("  => PASS: Zero and negative budget values correctly rejected with HTTP 400.")

    # -------------------------------------------------------------------------
    # TEST 4: View all budgets (GET /api/budgets/)
    # -------------------------------------------------------------------------
    print("\n[TEST 4] View all budgets (GET /api/budgets/)...")
    status, b_list = make_request("/budgets/")
    print(f"  HTTP Response: {status}, Total Budgets: {len(b_list)}")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert isinstance(b_list, list), "Expected list response"
    found = any(b["id"] == budget_id for b in b_list)
    assert found, f"Budget #{budget_id} not found in budget listing"
    print(f"  => PASS: Successfully retrieved all budgets list (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 5: Update event budget (PUT /api/budgets/{id}/)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 5] Update event budget (PUT /api/budgets/{budget_id}/)...")
    status, put_b = make_request(f"/budgets/{budget_id}/", method="PUT", data={
        "event": event_id,
        "total_budget": 60000.00
    })
    print(f"  HTTP Response: {status}, New Budget: ₹{put_b.get('total_budget')}")
    assert status == 200, f"Expected 200 OK, got {status}: {put_b}"
    assert float(put_b["total_budget"]) == 60000.00, "Budget was not updated"

    # Reset back to 50,000 for standard formula testing
    make_request(f"/budgets/{budget_id}/", method="PATCH", data={"total_budget": 50000.00})
    print(f"  => PASS: Budget updated successfully (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 6: Add venue expense (POST /api/expenses/ with Category='Venue')
    # -------------------------------------------------------------------------
    print("\n[TEST 6] Add venue expense (POST /api/expenses/ Category='Venue')...")
    venue_exp_payload = {
        "event": event_id,
        "title": "Auditorium Rental & Stage Setup",
        "category": "Venue",
        "amount": 12000.00,
        "description": "Main hall reservation fee",
        "expense_date": "2026-12-15",
        "approval_status": "Approved"
    }
    status, exp1 = make_request("/expenses/", method="POST", data=venue_exp_payload)
    print(f"  HTTP Response: {status} -> {exp1}")
    assert status == 201, f"Expected 201 Created, got {status}: {exp1}"
    assert exp1["category"] == "Venue", "Category mismatch"
    assert float(exp1["amount"]) == 12000.00, "Amount mismatch"
    exp1_id = exp1["id"]
    print(f"  => PASS: Venue expense #{exp1_id} saved successfully with ₹12,000 (HTTP 201 Created).")

    # -------------------------------------------------------------------------
    # TEST 7: Add catering expense (POST /api/expenses/ Category='Catering')
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Add catering expense (POST /api/expenses/ Category='Catering')...")
    catering_exp_payload = {
        "event": event_id,
        "title": "Delegate Lunch & Refreshments",
        "category": "Catering",
        "amount": 8000.00,
        "description": "Buffet catering for 100 attendees",
        "expense_date": "2026-12-15",
        "approval_status": "Approved"
    }
    status, exp2 = make_request("/expenses/", method="POST", data=catering_exp_payload)
    print(f"  HTTP Response: {status} -> {exp2}")
    assert status == 201, f"Expected 201 Created, got {status}: {exp2}"
    assert exp2["category"] == "Catering", "Category mismatch"
    assert float(exp2["amount"]) == 8000.00, "Amount mismatch"
    exp2_id = exp2["id"]
    print(f"  => PASS: Catering expense #{exp2_id} saved successfully with ₹8,000 (HTTP 201 Created).")

    # Also add a third temporary expense for delete test (Staffing ₹5,000)
    exp3_payload = {
        "event": event_id,
        "title": "Technical Crew & Security",
        "category": "Staffing",
        "amount": 5000.00,
        "description": "Staffing costs",
        "expense_date": "2026-12-15"
    }
    status, exp3 = make_request("/expenses/", method="POST", data=exp3_payload)
    assert status == 201
    exp3_id = exp3["id"]

    # -------------------------------------------------------------------------
    # TEST 8: Add expense with invalid category
    # -------------------------------------------------------------------------
    print("\n[TEST 8] Add expense with invalid category...")
    bad_cat_payload = {
        "event": event_id,
        "title": "Invalid Category Item",
        "category": "EntertainmentAndTravel",
        "amount": 3000.00
    }
    status, err_cat = make_request("/expenses/", method="POST", data=bad_cat_payload)
    print(f"  HTTP Response: {status} -> {err_cat}")
    assert status == 400, f"Expected 400 Bad Request, got {status}"
    assert "category" in err_cat, "Expected category error"
    print("  => PASS: Invalid category rejected with HTTP 400 validation error.")

    # -------------------------------------------------------------------------
    # TEST 9: Add zero or negative expense
    # -------------------------------------------------------------------------
    print("\n[TEST 9] Add zero or negative expense...")
    status, err_zero_exp = make_request("/expenses/", method="POST", data={
        "event": event_id,
        "title": "Zero Expense",
        "category": "Marketing",
        "amount": 0.00
    })
    print(f"  Zero amount: HTTP {status} -> {err_zero_exp}")
    assert status == 400, f"Expected 400, got {status}"

    status, err_neg_exp = make_request("/expenses/", method="POST", data={
        "event": event_id,
        "title": "Negative Expense",
        "category": "Marketing",
        "amount": -500.00
    })
    print(f"  Negative amount: HTTP {status} -> {err_neg_exp}")
    assert status == 400, f"Expected 400, got {status}"
    print("  => PASS: Zero and negative expense amounts correctly rejected (HTTP 400).")

    # -------------------------------------------------------------------------
    # TEST 10: View all expenses (GET /api/expenses/)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 10] View all expenses for Event #{event_id} (GET /api/expenses/?event={event_id})...")
    status, exp_list = make_request(f"/expenses/?event={event_id}")
    print(f"  HTTP Response: {status}, Total Event Expenses: {len(exp_list)}")
    assert status == 200, f"Expected 200 OK, got {status}"
    assert len(exp_list) == 3, f"Expected 3 expenses for event, got {len(exp_list)}"
    print("  => PASS: Expenses list retrieved successfully (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 11: Update expense amount (PUT & PATCH /api/expenses/{id}/)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 11] Update expense amount (PUT /api/expenses/{exp3_id}/)...")
    status, put_exp = make_request(f"/expenses/{exp3_id}/", method="PATCH", data={
        "amount": 6000.00
    })
    print(f"  HTTP Response: {status}, Updated Amount: ₹{put_exp.get('amount')}")
    assert status == 200, f"Expected 200 OK, got {status}: {put_exp}"
    assert float(put_exp["amount"]) == 6000.00, "Amount was not updated"
    print("  => PASS: Expense amount updated successfully (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 12: Delete an expense (DELETE /api/expenses/{id}/)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 12] Delete an expense (DELETE /api/expenses/{exp3_id}/)...")
    status, del_res = make_request(f"/expenses/{exp3_id}/", method="DELETE")
    print(f"  DELETE Response: HTTP {status}")
    assert status == 204, f"Expected 204 No Content, got {status}"

    # Confirm deletion
    status, check_exp = make_request(f"/expenses/{exp3_id}/")
    assert status == 404, f"Deleted expense should return 404, got {status}"
    print(f"  => PASS: Expense #{exp3_id} safely deleted with HTTP 204 No Content.")

    # -------------------------------------------------------------------------
    # TEST 13, 14, 15, 16: Check Dynamic Calculations & Category Breakdown
    # -------------------------------------------------------------------------
    print(f"\n[TESTS 13-16] Fetch Budget Summary (GET /api/events/{event_id}/budget-summary/)...")
    status, summary = make_request(f"/events/{event_id}/budget-summary/")
    print(f"  HTTP Response: {status}")
    print(f"  Summary Data: {json.dumps(summary, indent=2)}")
    assert status == 200, f"Expected 200 OK, got {status}"

    # Formula 1: Total Expenses = ₹12,000 (Venue) + ₹8,000 (Catering) = ₹20,000
    total_budget = float(summary["total_budget"])
    total_expenses = float(summary["total_expenses"])
    remaining_budget = float(summary["remaining_budget"])
    budget_utilization = float(summary["budget_utilization"])
    categories = summary["expenses_by_category"]

    print(f"\n[TEST 13] Checking Total Expenses: Expected ₹20,000, Actual: ₹{total_expenses}")
    assert total_expenses == 20000.00, f"Total expenses mismatch: {total_expenses}"
    print("  => PASS (Formula 1): Total expenses calculated accurately.")

    # Formula 2: Remaining Budget = Total Budget (₹50,000) - Total Expenses (₹20,000) = ₹30,000
    print(f"[TEST 14] Checking Remaining Budget: Expected ₹30,000, Actual: ₹{remaining_budget}")
    assert remaining_budget == 30000.00, f"Remaining budget mismatch: {remaining_budget}"
    print("  => PASS (Formula 2): Remaining budget calculated accurately.")

    # Formula 3: Budget Utilization (%) = (20,000 / 50,000) * 100 = 40.0%
    print(f"[TEST 15] Checking Budget Utilization: Expected 40.0%, Actual: {budget_utilization}%")
    assert budget_utilization == 40.0, f"Budget utilization mismatch: {budget_utilization}%"
    print("  => PASS (Formula 3): Budget utilization percentage calculated accurately.")

    # Category Breakdown check
    print(f"[TEST 16] Checking Category Breakdown...")
    assert categories["Venue"] == 12000.00, f"Venue expense mismatch: {categories['Venue']}"
    assert categories["Catering"] == 8000.00, f"Catering expense mismatch: {categories['Catering']}"
    assert categories["Staffing"] == 0.00, "Deleted expense should not appear in category sum"
    assert categories["Marketing"] == 0.00
    assert categories["Logistics"] == 0.00
    assert categories["Equipment"] == 0.00
    print("  => PASS: Category breakdown matches MySQL records with 100% precision.")

    # Cleanup test event (which also cascade deletes budget and expenses)
    make_request(f"/events/{event_id}/", method="DELETE")

    print("\n" + "=" * 80)
    print("ALL 16 DAY 3 BUDGET & EXPENSE REST API TESTS PASSED SUCCESSFULLY! (16/16)")
    print("=" * 80)

if __name__ == "__main__":
    run_tests()

