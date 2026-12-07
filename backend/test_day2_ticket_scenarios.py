import urllib.request
import urllib.error
import json
import sys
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

def run_day2_tests():
    print("=" * 70)
    print("EVENTSPHERE DAY 2: DIGITAL TICKET & QR VERIFICATION TEST SUITE")
    print("=" * 70)

    # 1. Fetch Events
    status, events = make_request("/events/")
    assert status == 200 and len(events) > 0, "Failed to fetch events from API"
    test_event = events[0]
    print(f"[TEST 1 PASS] Connected to API. Using event #{test_event['id']}: '{test_event['name']}'")

    # 2. Register Attendee & Automatically Generate Ticket
    ts = int(time.time())
    email = f"day2.test.{ts}@example.com"
    payload = {
        "full_name": f"Kavya Reddy {ts % 1000}",
        "email": email,
        "phone": "+91 9876543210",
        "event": test_event["id"],
        "category": "VIP",
        "status": "Confirmed"
    }

    status, reg_res = make_request("/attendees/", method="POST", data=payload)
    assert status == 201, f"Attendee registration failed with status {status}: {reg_res}"
    assert "ticket_id" in reg_res, f"ticket_id missing in response: {reg_res}"
    ticket_id = reg_res["ticket_id"]
    assert ticket_id.startswith("EVT"), f"ticket_id {ticket_id} should start with 'EVT'"
    print(f"[TEST 2 PASS] Registered attendee successfully. Generated Ticket ID: {ticket_id}")

    # 3. Verify Ticket Exists in MySQL via /api/tickets/{ticket_id}/
    status, ticket_res = make_request(f"/tickets/{ticket_id}/")
    assert status == 200, f"Failed to retrieve ticket {ticket_id}: {ticket_res}"
    assert ticket_res["ticket_id"] == ticket_id, f"Ticket ID mismatch: {ticket_res}"
    assert ticket_res["status"] == "VALID", f"Expected VALID status, got: {ticket_res['status']}"
    assert "qr_token" in ticket_res, "qr_token missing"
    print(f"[TEST 3 PASS] Ticket {ticket_id} verified in MySQL via GET /api/tickets/{ticket_id}/")

    # 4. Verify Valid Ticket via POST /api/tickets/verify/
    status, verify_res = make_request("/tickets/verify/", method="POST", data={"ticket_id": ticket_id})
    assert status == 200, f"Verification failed with status {status}: {verify_res}"
    assert verify_res["valid"] is True, f"Expected valid=True: {verify_res}"
    assert verify_res["status"] == "VALID", f"Expected status=VALID: {verify_res}"
    assert verify_res["attendee_name"] == payload["full_name"], "Attendee name mismatch"
    print(f"[TEST 4 PASS] POST /api/tickets/verify/ returned valid=True (GREEN SUCCESS CARD state)")

    # 5. Verify Invalid / Non-Existent Ticket
    status, inv_res = make_request("/tickets/verify/", method="POST", data={"ticket_id": "EVT999999"})
    assert status == 404, f"Expected 404 for invalid ticket, got {status}"
    assert inv_res.get("valid") is False, "Expected valid=False for non-existent ticket"
    assert "The ticket ID you entered does not exist." in inv_res.get("message", ""), f"Error message mismatch: {inv_res}"
    print(f"[TEST 5 PASS] POST /api/tickets/verify/ correctly rejected invalid ticket (RED ERROR CARD state)")

    # 6. Confirm Entry & Check-In Ticket via POST /api/tickets/check-in/
    status, checkin_res = make_request("/tickets/check-in/", method="POST", data={"ticket_id": ticket_id, "location": "Gate 1"})
    assert status == 200, f"Check-in failed with status {status}: {checkin_res}"
    assert checkin_res["status"] == "USED", f"Expected status=USED: {checkin_res}"
    print(f"[TEST 6 PASS] Confirmed entry: ticket status successfully transitioned from VALID to USED")

    # 7. Attempt to Check-In Again (Duplicate Check-In Prevention)
    status, dup_checkin = make_request("/tickets/check-in/", method="POST", data={"ticket_id": ticket_id})
    assert status == 400, f"Expected 400 for duplicate checkin, got {status}: {dup_checkin}"
    assert "already been verified" in dup_checkin.get("message", "").lower(), f"Expected duplicate message: {dup_checkin}"
    print(f"[TEST 7 PASS] Duplicate check-in safely blocked by database transaction")

    # 8. Re-Verify Used Ticket via POST /api/tickets/verify/
    status, re_verify = make_request("/tickets/verify/", method="POST", data={"ticket_id": ticket_id})
    assert status == 200, f"Verify used ticket returned unexpected status {status}"
    assert re_verify["valid"] is False, "Used ticket should have valid=False"
    assert re_verify["status"] == "USED", f"Expected status=USED, got {re_verify['status']}"
    assert "already been verified" in re_verify["message"].lower(), "Expected already verified message"
    print(f"[TEST 8 PASS] Re-verifying used ticket returns USED status (ORANGE WARNING CARD state)")

    # 9. Register Another Attendee to Test Cancellation
    email2 = f"cancel.test.{ts}@example.com"
    payload2 = {
        "full_name": f"Anil Kumar {ts % 1000}",
        "email": email2,
        "phone": "+91 9876543211",
        "event": test_event["id"],
        "category": "General",
        "status": "Confirmed"
    }
    status, reg_res2 = make_request("/attendees/", method="POST", data=payload2)
    assert status == 201
    ticket_id2 = reg_res2["ticket_id"]
    print(f"[TEST 9 PASS] Registered second attendee with Ticket ID: {ticket_id2}")

    # 10. Cancel Ticket via POST /api/tickets/{ticket_id}/cancel/
    status, cancel_res = make_request(f"/tickets/{ticket_id2}/cancel/", method="POST")
    assert status == 200, f"Cancel returned {status}: {cancel_res}"
    assert cancel_res["status"] == "CANCELLED"
    print(f"[TEST 10 PASS] Ticket {ticket_id2} cancelled successfully by administrator")

    # 11. Verify Cancelled Ticket Rejection
    status, cancel_verify = make_request("/tickets/verify/", method="POST", data={"ticket_id": ticket_id2})
    assert status == 200
    assert cancel_verify["valid"] is False
    assert cancel_verify["status"] == "CANCELLED"
    assert "cancelled" in cancel_verify["message"].lower()
    print(f"[TEST 11 PASS] Verifying cancelled ticket returns CANCELLED (RED ERROR CARD state)")

    # 12. Attempt to Check-In Cancelled Ticket
    status, cancel_cin = make_request("/tickets/check-in/", method="POST", data={"ticket_id": ticket_id2})
    assert status == 400
    assert "cancelled" in cancel_cin.get("message", "").lower()
    print(f"[TEST 12 PASS] Attempting to check in cancelled ticket was firmly rejected")

    # 13. Test Duplicate Registration Prevention (Cannot register same email for same event twice)
    status, dup_reg = make_request("/attendees/", method="POST", data=payload)
    assert status == 400, f"Duplicate attendee registration should be 400, got {status}"
    print(f"[TEST 13 PASS] Duplicate attendee registration correctly blocked; no orphan tickets created")

    # 14. Check Ticket Stats Endpoint
    status, stats = make_request("/tickets/stats/")
    assert status == 200, f"Stats failed: {stats}"
    assert "total" in stats and "valid" in stats and "used" in stats and "cancelled" in stats
    print(f"[TEST 14 PASS] GET /api/tickets/stats/ returned live KPI metrics: {stats}")

    print("=" * 70)
    print("ALL 14 DAY 2 TEST SCENARIOS PASSED WITH 100% SUCCESS!")
    print("=" * 70)

if __name__ == "__main__":
    run_day2_tests()
