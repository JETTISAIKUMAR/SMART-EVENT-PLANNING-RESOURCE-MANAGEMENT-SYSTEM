"""
EventSphere — Day 1 REST API Development: Event Management Test Suite
Validates all CRUD operations, data validations, relationships, status codes,
and error handling matching Task 5 and Task 6 requirements.
"""

import os
import sys
import json
import urllib.request
import urllib.error
from datetime import datetime, timedelta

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
    print("DAY 1 — REST API DEVELOPMENT: EVENT MANAGEMENT TEST SUITE")
    print("=" * 80)

    # 0. Fetch venues to get a valid venue
    status, venues = make_request("/venues/")
    assert status == 200 and len(venues) > 0, "At least one venue required for testing"
    venue = venues[0]
    venue_id = venue["id"]
    venue_capacity = venue["capacity"]
    venue_name = venue["name"]
    print(f"[SETUP] Using Venue #{venue_id} '{venue_name}' (Capacity: {venue_capacity})")

    now = datetime.now()
    start_dt = (now + timedelta(days=30, hours=10)).replace(microsecond=0)
    end_dt = (now + timedelta(days=30, hours=14)).replace(microsecond=0)

    # -------------------------------------------------------------------------
    # TEST 1: CREATE EVENT (POST /api/events/)
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Create Event (POST /api/events/)...")
    create_payload = {
        "name": "Global AI & Cloud Summit 2026",
        "event_type": "Conference",
        "description": "Premier summit on artificial intelligence and distributed computing.",
        "start_at": start_dt.isoformat() + "Z",
        "end_at": end_dt.isoformat() + "Z",
        "expected_attendees": min(200, venue_capacity),
        "budget": 75000.00,
        "venue": venue_id,
        "status": "Scheduled"
    }
    status, body = make_request("/events/", method="POST", data=create_payload)
    print(f"  HTTP Response: {status}")
    assert status == 201, f"Expected HTTP 201, got {status}: {body}"
    assert body["name"] == create_payload["name"], "Event name mismatch"
    assert body["status"] == "Scheduled", "Status mismatch"
    assert "id" in body, "Missing event ID in response"
    assert "event_date" in body, "Missing event_date in response"
    assert "start_time" in body, "Missing start_time in response"
    assert "end_time" in body, "Missing end_time in response"
    event_id = body["id"]
    print(f"  => PASS: Event created successfully with ID #{event_id} (HTTP 201 Created).")

    # -------------------------------------------------------------------------
    # TEST 2: VIEW ALL EVENTS (GET /api/events/)
    # -------------------------------------------------------------------------
    print("\n[TEST 2] View All Events (GET /api/events/)...")
    status, events_list = make_request("/events/")
    print(f"  HTTP Response: {status}, Total Events: {len(events_list)}")
    assert status == 200, f"Expected HTTP 200, got {status}"
    assert isinstance(events_list, list), "Expected list response"
    found = any(e["id"] == event_id for e in events_list)
    assert found, f"Newly created event #{event_id} not found in event list"
    print(f"  => PASS: Retrieved {len(events_list)} events in JSON format (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 3: VIEW SINGLE EVENT (GET /api/events/{id}/)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 3] View Single Event (GET /api/events/{event_id}/)...")
    status, single_event = make_request(f"/events/{event_id}/")
    print(f"  HTTP Response: {status}, Name: '{single_event.get('name')}'")
    assert status == 200, f"Expected HTTP 200, got {status}"
    assert single_event["id"] == event_id, "Event ID mismatch"
    assert single_event["name"] == create_payload["name"], "Event name mismatch"
    assert single_event["venue"] == venue_id, "Venue ID mismatch"
    print(f"  => PASS: Successfully fetched details for Event #{event_id} (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 4: UPDATE EVENT (PUT & PATCH /api/events/{id}/)
    # -------------------------------------------------------------------------
    print(f"\n[TEST 4] Update Event via PUT (PUT /api/events/{event_id}/)...")
    update_payload = {
        "name": "Global AI & Cloud Summit 2026 - Extended Edition",
        "event_type": "Conference",
        "description": "Expanded keynotes and developer workshops.",
        "start_at": start_dt.isoformat() + "Z",
        "end_at": (end_dt + timedelta(hours=2)).isoformat() + "Z",
        "expected_attendees": min(250, venue_capacity),
        "budget": 95000.00,
        "venue": venue_id,
        "status": "Confirmed"
    }
    status, put_res = make_request(f"/events/{event_id}/", method="PUT", data=update_payload)
    print(f"  PUT Response: HTTP {status}, Updated Name: '{put_res.get('name')}'")
    assert status == 200, f"Expected HTTP 200, got {status}: {put_res}"
    assert put_res["name"] == update_payload["name"], "Name was not updated"
    assert float(put_res["budget"]) == 95000.00, "Budget was not updated"
    assert put_res["status"] == "Confirmed", "Status was not updated"

    # Also test PATCH (partial update)
    print(f"\n[TEST 4b] Partial Update via PATCH (PATCH /api/events/{event_id}/)...")
    patch_payload = {"budget": 110000.00}
    status, patch_res = make_request(f"/events/{event_id}/", method="PATCH", data=patch_payload)
    print(f"  PATCH Response: HTTP {status}, New Budget: {patch_res.get('budget')}")
    assert status == 200, f"Expected HTTP 200, got {status}: {patch_res}"
    assert float(patch_res["budget"]) == 110000.00, "Partial update failed"
    print("  => PASS: Event updated successfully via PUT & PATCH (HTTP 200 OK).")

    # -------------------------------------------------------------------------
    # TEST 5: SAFE DELETION VALIDATION & ACCIDENTAL CASCADE PREVENTION
    # -------------------------------------------------------------------------
    print(f"\n[TEST 5a] Accidental Deletion Prevention with Linked Records...")
    # Register an attendee for this event to simulate foreign-key relationship
    att_payload = {
        "full_name": "Event Protection Attendee",
        "email": f"protection_test_{int(now.timestamp())}@eventsphere.com",
        "phone": "+91 9876543299",
        "event": event_id,
        "category": "VIP",
        "status": "Confirmed"
    }
    att_status, att_body = make_request("/attendees/", method="POST", data=att_payload)
    assert att_status == 201, f"Failed to register attendee: {att_body}"
    att_id = att_body["attendee"]["id"]

    # Attempt to delete the event while linked attendee exists
    status, del_err = make_request(f"/events/{event_id}/", method="DELETE")
    print(f"  Delete attempt with linked records: HTTP {status} -> {del_err}")
    assert status == 400, f"Expected HTTP 400 Bad Request, got {status}"
    assert "registered attendee" in str(del_err).lower(), "Expected blocked deletion message"
    print("  => PASS: Accidental deletion safely prevented when linked records exist (HTTP 400).")

    # Clean up attendee so event can be safely deleted
    del_att_status, _ = make_request(f"/attendees/{att_id}/", method="DELETE")
    assert del_att_status == 204, "Failed to clean up test attendee"

    print(f"\n[TEST 5b] Successful Event Deletion (DELETE /api/events/{event_id}/)...")
    status, del_success = make_request(f"/events/{event_id}/", method="DELETE")
    print(f"  DELETE Response: HTTP {status}")
    assert status == 204, f"Expected HTTP 204 No Content, got {status}"
    print(f"  => PASS: Event #{event_id} safely deleted with HTTP 204 No Content.")

    # Verify event no longer exists
    status, check_del = make_request(f"/events/{event_id}/")
    assert status == 404, f"Deleted event should return 404, got {status}"

    # -------------------------------------------------------------------------
    # TEST 6: INVALID EVENT DATA HANDLING
    # -------------------------------------------------------------------------
    print("\n[TEST 6] Invalid Event Data Validation Suite...")

    # 6a. Empty name
    status, err_empty_name = make_request("/events/", method="POST", data={
        "name": "   ",
        "start_at": start_dt.isoformat() + "Z",
        "end_at": end_dt.isoformat() + "Z"
    })
    print(f"  6a. Empty/whitespace name: HTTP {status} -> {err_empty_name}")
    assert status == 400, f"Expected 400, got {status}"
    assert "name" in err_empty_name, "Expected name error"

    # 6b. End time before start time
    status, err_time = make_request("/events/", method="POST", data={
        "name": "Time Paradox Event",
        "start_at": end_dt.isoformat() + "Z",
        "end_at": start_dt.isoformat() + "Z"
    })
    print(f"  6b. End time before start time: HTTP {status} -> {err_time}")
    assert status == 400, f"Expected 400, got {status}"
    assert "end_at" in err_time, "Expected end_at error"

    # 6c. Negative budget
    status, err_budget = make_request("/events/", method="POST", data={
        "name": "Negative Budget Event",
        "start_at": start_dt.isoformat() + "Z",
        "end_at": end_dt.isoformat() + "Z",
        "budget": -5000
    })
    print(f"  6c. Negative budget: HTTP {status} -> {err_budget}")
    assert status == 400, f"Expected 400, got {status}"
    assert "budget" in err_budget, "Expected budget error"

    # 6d. Capacity exceedance
    status, err_capacity = make_request("/events/", method="POST", data={
        "name": "Overcapacity Event",
        "start_at": start_dt.isoformat() + "Z",
        "end_at": end_dt.isoformat() + "Z",
        "venue": venue_id,
        "expected_attendees": venue_capacity + 500
    })
    print(f"  6d. Capacity exceedance: HTTP {status} -> {err_capacity}")
    assert status == 400, f"Expected 400, got {status}"
    assert "venue" in err_capacity or "capacity" in str(err_capacity).lower(), "Expected capacity error"

    print("  => PASS: All invalid event scenarios correctly rejected with HTTP 400.")

    # -------------------------------------------------------------------------
    # TEST 7: INVALID EVENT ID (HTTP 404 NOT FOUND)
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Invalid Event ID (HTTP 404 Not Found)...")
    invalid_id = 999999

    status, get_404 = make_request(f"/events/{invalid_id}/")
    print(f"  GET Nonexistent ID: HTTP {status} -> {get_404}")
    assert status == 404, f"Expected 404, got {status}"
    assert "not found" in str(get_404).lower(), "Expected clear not found message"

    status, put_404 = make_request(f"/events/{invalid_id}/", method="PUT", data={"name": "Ghost Event"})
    print(f"  PUT Nonexistent ID: HTTP {status} -> {put_404}")
    assert status == 404, f"Expected 404, got {status}"

    status, del_404 = make_request(f"/events/{invalid_id}/", method="DELETE")
    print(f"  DELETE Nonexistent ID: HTTP {status} -> {del_404}")
    assert status == 404, f"Expected 404, got {status}"

    print("  => PASS: Nonexistent IDs return HTTP 404 with clear error message.")

    print("\n" + "=" * 80)
    print("ALL DAY 1 EVENT MANAGEMENT REST API TESTS PASSED SUCCESSFULLY! (7/7)")
    print("=" * 80)

if __name__ == "__main__":
    run_tests()

