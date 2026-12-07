"""
EventSphere — Day 2 REST API Development: Attendee Management Test Suite
Tests all 11 required test cases matching Task 7 specifications:
1. Register a new attendee (POST /api/attendees/ and POST /api/attendees/register/)
2. Register with missing fields
3. Register with invalid email
4. Duplicate registration prevention (same attendee, same event)
5. View all attendees (GET /api/attendees/)
6. Retrieve attendee using valid ID (GET /api/attendees/{id}/)
7. Retrieve attendee using invalid ID (404 Not Found)
8. Update attendee information (PUT & PATCH /api/attendees/{id}/)
9. Update with invalid information (validation error)
10. Cancel attendee registration (POST /api/attendees/{id}/cancel/)
11. Check database records (MySQL verification)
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
    print("DAY 2 — REST API DEVELOPMENT: ATTENDEE MANAGEMENT TEST SUITE")
    print("=" * 80)

    # Setup: Get active event
    status, events = make_request("/events/")
    assert status == 200 and len(events) > 0, "Need at least one active event"
    event_1 = events[0]
    ev1_id = event_1["id"]
    ev1_name = event_1["name"]
    print(f"[SETUP] Using Event #{ev1_id} '{ev1_name}'")

    ts = int(time.time())
    test_email = f"day2_test_{ts}@eventsphere.com"
    registered_attendee_id = None

    # -------------------------------------------------------------------------
    # TEST 1: Register a new attendee
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Register a new attendee (POST /api/attendees/)...")
    payload_1 = {
        "full_name": "Kavya Venkatesh",
        "email": test_email,
        "phone": "+91 9876543210",
        "event": ev1_id,
        "category": "VIP",
        "status": "Confirmed"
    }
    status, body = make_request("/attendees/", method="POST", data=payload_1)
    print(f"  HTTP Response: {status}")
    assert status == 201, f"Expected HTTP 201 Created, got {status}: {body}"
    assert "ticket_id" in body or ("attendee" in body and "ticket_number" in body["attendee"]), "Ticket ID not generated"
    att = body.get("attendee") or body
    registered_attendee_id = att["id"]
    print(f"  => PASS: Attendee registered successfully with ID #{registered_attendee_id}, Ticket: {body.get('ticket_id') or att.get('ticket_number')}")

    # Also verify the dedicated alias endpoint POST /api/attendees/register/
    print("\n[TEST 1b] Register via dedicated endpoint (POST /api/attendees/register/)...")
    alias_email = f"day2_alias_{ts}@eventsphere.com"
    alias_payload = {
        "full_name": "Rohan Mehra",
        "email": alias_email,
        "phone": "+91 9876543211",
        "event": ev1_id,
        "category": "General",
        "status": "Confirmed"
    }
    status, alias_body = make_request("/attendees/register/", method="POST", data=alias_payload)
    print(f"  HTTP Response: {status}")
    assert status == 201, f"Expected HTTP 201 Created on /register/, got {status}: {alias_body}"
    alias_id = alias_body.get("attendee", {}).get("id") or alias_body.get("id")
    print(f"  => PASS: /api/attendees/register/ successfully created Attendee #{alias_id}")

    # -------------------------------------------------------------------------
    # TEST 2: Register with missing fields
    # -------------------------------------------------------------------------
    print("\n[TEST 2] Register with missing fields (Empty Payload)...")
    status, err_empty = make_request("/attendees/", method="POST", data={})
    print(f"  HTTP Response: {status} -> {err_empty}")
    assert status == 400, f"Expected HTTP 400 Bad Request, got {status}"
    assert "name" in err_empty or "full_name" in err_empty or "email" in err_empty, "Missing fields not flagged"
    print("  => PASS: Missing required fields rejected with HTTP 400 validation error.")

    # -------------------------------------------------------------------------
    # TEST 3: Register with invalid email
    # -------------------------------------------------------------------------
    print("\n[TEST 3] Register with invalid email address...")
    status, err_email = make_request("/attendees/", method="POST", data={
        "full_name": "Invalid Email Person",
        "email": "not-a-valid-email",
        "phone": "+91 9876543210",
        "event": ev1_id,
        "category": "General"
    })
    print(f"  HTTP Response: {status} -> {err_email}")
    assert status == 400, f"Expected HTTP 400 Bad Request, got {status}"
    assert "email" in err_email, "Email field error expected"
    print("  => PASS: Invalid email format rejected with HTTP 400 validation error.")

    # -------------------------------------------------------------------------
    # TEST 4: Register the same attendee for the same event again (Duplicate)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 4] Register the same attendee for the same event again (Duplicate)...")
    status, err_dup = make_request("/attendees/", method="POST", data=payload_1)
    print(f"  HTTP Response: {status} -> {err_dup}")
    assert status == 400, f"Expected HTTP 400 Bad Request, got {status}"
    err_text = str(err_dup).lower()
    assert "already registered" in err_text or "unique" in err_text, f"Expected duplicate message, got: {err_dup}"
    print("  => PASS: Duplicate registration for the same event successfully prevented (HTTP 400).")

    # -------------------------------------------------------------------------
    # TEST 5: View all attendees
    # -------------------------------------------------------------------------
    print("\n[TEST 5] View all attendees (GET /api/attendees/)...")
    status, attendees_list = make_request("/attendees/")
    print(f"  HTTP Response: {status}, Total Attendees: {len(attendees_list)}")
    assert status == 200, f"Expected HTTP 200 OK, got {status}"
    assert isinstance(attendees_list, list), "Expected list response"
    found = any(a["id"] == registered_attendee_id for a in attendees_list)
    assert found, f"Registered attendee #{registered_attendee_id} not found in listing"
    # Check associated event details
    target_rec = next(a for a in attendees_list if a["id"] == registered_attendee_id)
    assert "event_details" in target_rec or "event_name" in target_rec, "Associated event details missing"
    print(f"  => PASS: Retrieved {len(attendees_list)} attendees with associated event details (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 6: Retrieve attendee using valid ID
    # -------------------------------------------------------------------------
    print(f"\n[TEST 6] Retrieve attendee using valid ID (GET /api/attendees/{registered_attendee_id}/)...")
    status, single_att = make_request(f"/attendees/{registered_attendee_id}/")
    print(f"  HTTP Response: {status}, Name: '{single_att.get('name')}', Email: '{single_att.get('email')}'")
    assert status == 200, f"Expected HTTP 200 OK, got {status}"
    assert single_att["id"] == registered_attendee_id, "Attendee ID mismatch"
    assert single_att["email"] == test_email.lower(), "Attendee email mismatch"
    assert "event_details" in single_att or "event_name" in single_att, "Missing event details"
    print(f"  => PASS: Successfully retrieved attendee details for ID #{registered_attendee_id} (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 7: Retrieve attendee using invalid ID
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Retrieve attendee using invalid ID (GET /api/attendees/999999/)...")
    invalid_id = 999999
    status, err_404 = make_request(f"/attendees/{invalid_id}/")
    print(f"  HTTP Response: {status} -> {err_404}")
    assert status == 404, f"Expected HTTP 404 Not Found, got {status}"
    assert "not found" in str(err_404).lower(), "Expected clear 'not found' message"
    print("  => PASS: Non-existent attendee ID returned HTTP 404 with clear message.")

    # -------------------------------------------------------------------------
    # TEST 8: Update attendee information
    # -------------------------------------------------------------------------
    print(f"\n[TEST 8] Update attendee information via PUT (PUT /api/attendees/{registered_attendee_id}/)...")
    update_payload = {
        "name": "Kavya Venkatesh (Updated)",
        "full_name": "Kavya Venkatesh (Updated)",
        "email": test_email,
        "phone": "+91 9876500000",
        "event": ev1_id,
        "category": "Speaker",
        "ticket_type": "Speaker",
        "status": "Confirmed",
        "dietary_requirements": "Vegetarian, Gluten-Free"
    }
    status, updated_att = make_request(f"/attendees/{registered_attendee_id}/", method="PUT", data=update_payload)
    print(f"  HTTP Response: {status}, New Name: '{updated_att.get('name')}', Phone: '{updated_att.get('phone')}'")
    assert status == 200, f"Expected HTTP 200 OK, got {status}: {updated_att}"
    assert updated_att["name"] == "Kavya Venkatesh (Updated)", "Name update failed"
    assert updated_att["phone"] == "+91 9876500000", "Phone update failed"
    assert updated_att["dietary_requirements"] == "Vegetarian, Gluten-Free", "Dietary update failed"
    print("  => PASS: Attendee details updated successfully (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 9: Update with invalid information
    # -------------------------------------------------------------------------
    print(f"\n[TEST 9] Update with invalid information (Invalid Phone)...")
    bad_update = {
        "phone": "invalid-phone-format"
    }
    status, err_bad_update = make_request(f"/attendees/{registered_attendee_id}/", method="PATCH", data=bad_update)
    print(f"  HTTP Response: {status} -> {err_bad_update}")
    assert status == 400, f"Expected HTTP 400 Bad Request, got {status}"
    assert "phone" in err_bad_update, "Expected phone validation error"
    print("  => PASS: Invalid update rejected with HTTP 400 validation error.")

    # -------------------------------------------------------------------------
    # TEST 10: Cancel attendee registration
    # -------------------------------------------------------------------------
    print(f"\n[TEST 10] Cancel attendee registration (POST /api/attendees/{registered_attendee_id}/cancel/)...")
    status, cancel_res = make_request(f"/attendees/{registered_attendee_id}/cancel/", method="POST", data={})
    print(f"  HTTP Response: {status} -> {cancel_res.get('message')}")
    assert status == 200, f"Expected HTTP 200 OK, got {status}: {cancel_res}"
    cancelled_att = cancel_res.get("attendee") or cancel_res
    assert cancelled_att["status"] == "Cancelled", f"Status expected 'Cancelled', got '{cancelled_att.get('status')}'"
    print(f"  => PASS: Registration status updated to 'Cancelled' (HTTP 200 OK).")

    # Also verify that a cancelled attendee's ticket cannot be checked in
    print("  Verifying cancelled attendee ticket cannot be checked in...")
    ticket_num = cancelled_att.get("ticket_number") or cancelled_att.get("ticket_id")
    if ticket_num:
        chk_status, chk_res = make_request("/tickets/check-in/", method="POST", data={"ticket_id": ticket_num})
        assert chk_status == 400, f"Expected 400 for cancelled check-in, got {chk_status}"
        print(f"  => Confirmed: Cancelled ticket safely blocked from check-in (HTTP 400).")

    # -------------------------------------------------------------------------
    # TEST 11: Check database records in MySQL
    # -------------------------------------------------------------------------
    print("\n[TEST 11] Check database records persistently saved in MySQL...")
    status, verify_list = make_request(f"/attendees/?search={test_email}")
    assert status == 200 and len(verify_list) == 1, "Expected exactly 1 record in MySQL search"
    db_rec = verify_list[0]
    assert db_rec["id"] == registered_attendee_id, "Record ID mismatch in MySQL"
    assert db_rec["status"] == "Cancelled", "Database status not persisted"
    assert db_rec["phone"] == "+91 9876500000", "Database phone not persisted"
    print(f"  => PASS: Verified MySQL record #{registered_attendee_id} matches updated & cancelled state perfectly.")

    # Cleanup alias attendee
    if alias_id:
        make_request(f"/attendees/{alias_id}/", method="DELETE")

    print("\n" + "=" * 80)
    print("ALL 11 DAY 2 ATTENDEE MANAGEMENT REST API TESTS PASSED SUCCESSFULLY! (11/11)")
    print("=" * 80)

if __name__ == "__main__":
    run_tests()

