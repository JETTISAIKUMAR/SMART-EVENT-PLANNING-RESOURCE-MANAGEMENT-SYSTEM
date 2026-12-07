import urllib.request
import urllib.error
import json
import sys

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
    print("=" * 60)
    print("DAY 1 ATTENDEE REGISTRATION — API & VALIDATION TEST SUITE")
    print("=" * 60)

    # 1. Fetch events to use a real event ID
    status, events = make_request("/events/")
    assert status == 200 and len(events) >= 2, "Need at least 2 events for testing"
    ev1_id = events[0]["id"]
    ev2_id = events[1]["id"]
    print(f"[OK] Fetched events. Event 1 ID: {ev1_id} ('{events[0]['name']}'), Event 2 ID: {ev2_id} ('{events[1]['name']}')")

    # Scenario 1: Submit with all fields empty
    status, body = make_request("/attendees/", method="POST", data={})
    print(f"\nScenario 1 (All fields empty): HTTP {status} -> {body}")
    assert status == 400, f"Expected 400, got {status}"
    print("  => PASS: Rejected empty submission with 400 Bad Request.")

    # Scenario 2: Enter an invalid email address
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Test Attendee",
        "email": "invalid-email-address",
        "phone": "9876543210",
        "event": ev1_id,
        "category": "General"
    })
    print(f"\nScenario 2 (Invalid email): HTTP {status} -> {body}")
    assert status == 400, f"Expected 400, got {status}"
    assert "email" in body, "Expected email error"
    print("  => PASS: Rejected invalid email format.")

    # Scenario 3: Enter an invalid phone number (e.g. 5 digits or non-Indian prefix)
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Test Attendee",
        "email": "valid.test@example.com",
        "phone": "12345",
        "event": ev1_id,
        "category": "General"
    })
    print(f"\nScenario 3 (Invalid phone '12345'): HTTP {status} -> {body}")
    assert status == 400, f"Expected 400, got {status}"
    assert "phone" in body, "Expected phone error"
    print("  => PASS: Rejected invalid phone number.")

    # Scenario 4: Submit without selecting an event
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Test Attendee",
        "email": "valid.test@example.com",
        "phone": "9876543210",
        "category": "General"
    })
    print(f"\nScenario 4 (Missing event): HTTP {status} -> {body}")
    assert status == 400, f"Expected 400, got {status}"
    assert "event" in body, "Expected event error"
    print("  => PASS: Rejected missing event.")

    # Scenario 5: Submit without selecting an attendee category / invalid category
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Test Attendee",
        "email": "valid.test@example.com",
        "phone": "9876543210",
        "event": ev1_id,
        "category": "InvalidCategoryName"
    })
    print(f"\nScenario 5 (Invalid category): HTTP {status} -> {body}")
    assert status == 400, f"Expected 400, got {status}"
    assert "category" in body, "Expected category error"
    print("  => PASS: Rejected invalid category.")

    # Scenario 6: Register an attendee with valid details
    test_email = "day1.attendee.test@example.com"
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Sai Kumar Day1",
        "email": test_email,
        "phone": "+91 9876543210",
        "event": ev1_id,
        "category": "VIP"
    })
    print(f"\nScenario 6 (Valid registration): HTTP {status} -> {body}")
    assert status == 201, f"Expected 201 Created, got {status}: {body}"
    assert body.get("message") == "Attendee registered successfully.", "Unexpected message"
    att = body.get("attendee", {})
    assert att.get("email") == test_email.lower(), "Email not normalized"
    assert att.get("category") == "VIP", "Category not saved"
    reg_id = att.get("id")
    print(f"  => PASS: Registered successfully with ID {reg_id}.")

    # Scenario 7: Attempt to register the SAME email for the SAME event twice (Duplicate Prevention)
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Sai Kumar Duplicate Attempt",
        "email": "  DAY1.ATTENDEE.TEST@EXAMPLE.COM  ",  # Mixed case and spaces
        "phone": "9876543210",
        "event": ev1_id,
        "category": "General"
    })
    print(f"\nScenario 7 (Duplicate email for same event): HTTP {status} -> {body}")
    assert status == 400, f"Expected 400, got {status}"
    duplicate_msg = "You are already registered for this event with this email address."
    email_err = body.get("email") or body.get("error")
    if isinstance(email_err, list):
        email_err = email_err[0]
    assert duplicate_msg in str(email_err), f"Expected exact error message '{duplicate_msg}', got '{email_err}'"
    print(f"  => PASS: Duplicate blocked with exact required message: '{duplicate_msg}'.")

    # Scenario 8: Register the SAME email for a DIFFERENT event (Must succeed!)
    status, body = make_request("/attendees/", method="POST", data={
        "full_name": "Sai Kumar Different Event",
        "email": test_email,
        "phone": "9876543210",
        "event": ev2_id,
        "category": "Speaker"
    })
    print(f"\nScenario 8 (Same email for different event): HTTP {status} -> {body}")
    assert status == 201, f"Expected 201 Created, got {status}: {body}"
    print("  => PASS: Successfully registered same email for different event.")

    # Scenario 9: Verify registrations are stored in MySQL
    status, list_body = make_request(f"/attendees/?search=day1.attendee.test@example.com")
    print(f"\nScenario 9 (Fetch from MySQL): HTTP {status} -> Found {len(list_body)} records")
    assert status == 200, f"Expected 200, got {status}"
    assert len(list_body) == 2, f"Expected 2 registrations, got {len(list_body)}"
    print("  => PASS: Verified registrations persistently stored in MySQL.")

    # Scenario 10: Verify saved registration data persistence on re-query
    status, single_body = make_request(f"/attendees/{reg_id}/")
    print(f"\nScenario 10 (Direct ID query): HTTP {status} -> Attendee: {single_body.get('full_name')} ({single_body.get('email')})")
    assert status == 200, f"Expected 200, got {status}"
    assert single_body.get("category") == "VIP"
    print("  => PASS: Persistent data intact across requests.")

    # Clean up test records
    print("\nCleaning up test records from MySQL...")
    for item in list_body:
        make_request(f"/attendees/{item['id']}/", method="DELETE")
    print("[OK] Test records cleaned up successfully.")

    print("\n" + "=" * 60)
    print("ALL 10 API & DUPLICATE SCENARIOS PASSED WITH 100% SUCCESS!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
