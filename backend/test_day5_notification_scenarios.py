"""
Day 5 — Workflow Automation: Notifications & Reminders REST API Automated Test Suite
Verifies all 15 automated notification, reminder scheduling, template generation,
and delivery tracking test cases specified in the project requirements.
"""

import urllib.request
import urllib.error
import json
import base64
import time

BASE_URL = "http://127.0.0.1:8000/api"

# Auth credentials for testing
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
    print("  DAY 5 — WORKFLOW AUTOMATION & NOTIFICATIONS REST API TEST SUITE")
    print("=" * 80)

    passed = 0
    failed = 0

    def assert_test(name, condition, details=""):
        nonlocal passed, failed
        if condition:
            passed += 1
            print(f"  [PASS] {name}")
        else:
            failed += 1
            print(f"  [FAIL] {name} - {details}")

    # Fetch existing active event for testing
    status_code, events = make_request("/events/", "GET")
    events_list = events if isinstance(events, list) else events.get('results', [])
    assert len(events_list) > 0, "No events found in database for testing"
    test_event = events_list[0]
    test_event_id = test_event['id']
    test_event_name = test_event['name']
    print(f"-> Using Test Event: '{test_event_name}' (ID: {test_event_id})")

    # -------------------------------------------------------------------------
    # TC 1: Attendee Registration Confirmation Email Dispatch
    # -------------------------------------------------------------------------
    unique_ts = int(time.time() * 1000)
    attendee_email = f"autonotif_{unique_ts}@eventsphere.test"
    reg_data = {
        "event": test_event_id,
        "name": f"Notification Test Attendee {unique_ts}",
        "email": attendee_email,
        "phone": "+91-9876543210",
        "category": "VIP",
        "ticket_type": "VIP",
    }
    status_code, reg_res = make_request("/attendees/register/", "POST", reg_data)
    assert_test(
        "TC 1.1: Attendee Registration Succeeds",
        status_code in [200, 201],
        f"Status: {status_code}, Body: {reg_res}"
    )

    # Check notification record was automatically created and dispatched
    status_code, notifs_res = make_request(f"/notifications/?recipient_email={attendee_email}", "GET")
    notifs = notifs_res if isinstance(notifs_res, list) else notifs_res.get('results', [])
    reg_notif = next((n for n in notifs if n.get('recipient_email') == attendee_email), None)

    assert_test(
        "TC 1.2: Registration Confirmation Notification Created & Sent",
        reg_notif is not None and reg_notif.get('delivery_status') == 'Sent',
        f"Notif found: {reg_notif}"
    )
    if reg_notif:
        assert_test(
            "TC 1.3: Notification Subject & Type Correct",
            reg_notif.get('notification_type') == 'Attendee Registration' and test_event_name in reg_notif.get('subject', ''),
            f"Type: {reg_notif.get('notification_type')}, Subject: {reg_notif.get('subject')}"
        )
        assert_test(
            "TC 1.4: HTML & Plain-Text Templates Rendered",
            bool(reg_notif.get('html_message')) and bool(reg_notif.get('message')),
            f"HTML length: {len(reg_notif.get('html_message', ''))}"
        )

    # -------------------------------------------------------------------------
    # TC 2: Duplicate Registration Handling
    # -------------------------------------------------------------------------
    status_code, dup_res = make_request("/attendees/register/", "POST", reg_data)
    assert_test(
        "TC 2: Duplicate Registration Blocked (Email per Event)",
        status_code == 400,
        f"Status: {status_code}"
    )

    # -------------------------------------------------------------------------
    # TC 3: Upcoming Event Reminder Trigger API
    # -------------------------------------------------------------------------
    rem_payload = {
        "days": [7, 3, 1],
        "dry_run": False,
        "force": False
    }
    status_code, rem_res = make_request("/notifications/trigger-reminders/", "POST", rem_payload, ADMIN_AUTH)
    assert_test(
        "TC 3: Trigger Reminders API Dispatches Reminders",
        status_code == 200 and rem_res.get('success') is True,
        f"Status: {status_code}, Res: {rem_res}"
    )
    results = rem_res.get('results', {})
    print(f"   -> Reminders Run: Sent={results.get('reminders_sent')}, Skipped={results.get('reminders_skipped')}, Failed={results.get('reminders_failed')}")

    # -------------------------------------------------------------------------
    # TC 4: Duplicate Reminder Prevention on Same Day
    # -------------------------------------------------------------------------
    status_code, rem_res_dup = make_request("/notifications/trigger-reminders/", "POST", rem_payload, ADMIN_AUTH)
    results_dup = rem_res_dup.get('results', {})
    assert_test(
        "TC 4: Duplicate Reminder Prevention (Skips Already Sent)",
        status_code == 200 and (results_dup.get('reminders_sent') == 0 or results_dup.get('reminders_skipped') > 0),
        f"Sent: {results_dup.get('reminders_sent')}, Skipped: {results_dup.get('reminders_skipped')}"
    )

    # -------------------------------------------------------------------------
    # TC 5: Force Send Reminders
    # -------------------------------------------------------------------------
    force_payload = {
        "days": [7, 3, 1],
        "dry_run": False,
        "force": True
    }
    status_code, force_res = make_request("/notifications/trigger-reminders/", "POST", force_payload, ADMIN_AUTH)
    force_results = force_res.get('results', {})
    assert_test(
        "TC 5: Force Send Overrides Duplicate Check",
        status_code == 200 and force_res.get('success') is True,
        f"Status: {status_code}, Results: {force_results}"
    )

    # -------------------------------------------------------------------------
    # TC 6: Dry Run Reminder Simulation
    # -------------------------------------------------------------------------
    dry_payload = {
        "days": [7, 3, 1],
        "dry_run": True,
        "force": False
    }
    status_code, dry_res = make_request("/notifications/trigger-reminders/", "POST", dry_payload, ADMIN_AUTH)
    assert_test(
        "TC 6: Dry Run Simulation Succeeds without Error",
        status_code == 200 and dry_res.get('results', {}).get('dry_run') is True,
        f"Dry run flag: {dry_res.get('results', {}).get('dry_run')}"
    )

    # -------------------------------------------------------------------------
    # TC 7: Expense Approval Automated Notification
    # -------------------------------------------------------------------------
    expense_data = {
        "event": test_event_id,
        "title": f"Catering Refreshments TC7 {unique_ts}",
        "category": "Catering",
        "amount": "15000.00",
        "description": "Lunch packets for speakers and attendees"
    }
    status_code, exp_res = make_request("/expenses/", "POST", expense_data, ADMIN_AUTH)
    assert_test(
        "TC 7.1: Expense Creation for Approval Test",
        status_code in [200, 201],
        f"Status: {status_code}, Res: {exp_res}"
    )
    exp_id = exp_res.get('id')

    # Approve expense
    approve_data = {"remarks": "Approved with priority for summit lunch."}
    status_code, app_res = make_request(f"/expenses/{exp_id}/approve/", "POST", approve_data, ADMIN_AUTH)
    assert_test(
        "TC 7.2: Expense Approved by Organizer",
        status_code == 200 and app_res.get('expense', {}).get('approval_status') == 'Approved',
        f"Status: {status_code}, Body: {app_res}"
    )

    # Check notification record was created for Expense Approved
    status_code, app_notifs = make_request(f"/notifications/?type=Expense+Approved&event={test_event_id}", "GET")
    app_notifs_list = app_notifs if isinstance(app_notifs, list) else app_notifs.get('results', [])
    matched_app_notif = next((n for n in app_notifs_list if n.get('expense') == exp_id or f"TC7 {unique_ts}" in n.get('subject', '')), None)
    assert_test(
        "TC 7.3: Expense Approved Notification Recorded & Sent",
        matched_app_notif is not None and matched_app_notif.get('delivery_status') == 'Sent',
        f"Matched: {matched_app_notif}"
    )
    if matched_app_notif:
        assert_test(
            "TC 7.4: Reviewer Remarks Included in Email Message",
            "Approved with priority" in matched_app_notif.get('message', ''),
            f"Message: {matched_app_notif.get('message', '')[:100]}"
        )

    # -------------------------------------------------------------------------
    # TC 8: Expense Rejection Automated Notification
    # -------------------------------------------------------------------------
    expense_data_rej = {
        "event": test_event_id,
        "title": f"Unapproved Luxury Transport TC8 {unique_ts}",
        "category": "Logistics",
        "amount": "85000.00",
        "description": "Limousine hire"
    }
    status_code, exp_rej_res = make_request("/expenses/", "POST", expense_data_rej, ADMIN_AUTH)
    exp_rej_id = exp_rej_res.get('id')

    reject_data = {"remarks": "Exceeds transportation allowance guidelines."}
    status_code, rej_res = make_request(f"/expenses/{exp_rej_id}/reject/", "POST", reject_data, ADMIN_AUTH)
    assert_test(
        "TC 8.1: Expense Rejected by Organizer",
        status_code == 200 and rej_res.get('expense', {}).get('approval_status') == 'Rejected',
        f"Status: {status_code}, Body: {rej_res}"
    )

    status_code, rej_notifs = make_request(f"/notifications/?type=Expense+Rejected&event={test_event_id}", "GET")
    rej_notifs_list = rej_notifs if isinstance(rej_notifs, list) else rej_notifs.get('results', [])
    matched_rej_notif = next((n for n in rej_notifs_list if n.get('expense') == exp_rej_id or f"TC8 {unique_ts}" in n.get('subject', '')), None)
    assert_test(
        "TC 8.2: Expense Rejected Notification Recorded & Sent",
        matched_rej_notif is not None and matched_rej_notif.get('delivery_status') == 'Sent',
        f"Matched: {matched_rej_notif}"
    )
    if matched_rej_notif:
        assert_test(
            "TC 8.3: Rejection Remarks Present in Notification",
            "Exceeds transportation allowance" in matched_rej_notif.get('message', ''),
            f"Message: {matched_rej_notif.get('message', '')[:100]}"
        )

    # -------------------------------------------------------------------------
    # TC 9: Notification Delivery Summary API (`GET /api/notifications/status/`)
    # -------------------------------------------------------------------------
    status_code, stats_res = make_request("/notifications/status/", "GET")
    assert_test(
        "TC 9.1: Status Summary Endpoint Responds HTTP 200",
        status_code == 200,
        f"Status: {status_code}"
    )
    assert_test(
        "TC 9.2: Summary Contains Required KPI Fields",
        all(k in stats_res for k in ["total_notifications", "sent_notifications", "pending_notifications", "failed_notifications", "delivery_rate_percent", "by_type"]),
        f"Keys: {list(stats_res.keys())}"
    )
    assert_test(
        "TC 9.3: Sent Count is Greater than Zero",
        stats_res.get('sent_notifications', 0) > 0,
        f"Sent: {stats_res.get('sent_notifications')}"
    )

    # -------------------------------------------------------------------------
    # TC 10: Notification Listing & Query Filters
    # -------------------------------------------------------------------------
    status_code, filtered_type = make_request("/notifications/?type=Attendee+Registration", "GET")
    list_type = filtered_type if isinstance(filtered_type, list) else filtered_type.get('results', [])
    assert_test(
        "TC 10.1: Type Filter Query Works",
        status_code == 200 and all(n.get('notification_type') == 'Attendee Registration' for n in list_type),
        f"Count: {len(list_type)}"
    )

    status_code, filtered_sent = make_request("/notifications/?status=Sent", "GET")
    list_sent = filtered_sent if isinstance(filtered_sent, list) else filtered_sent.get('results', [])
    assert_test(
        "TC 10.2: Status Filter Query Works",
        status_code == 200 and all(n.get('delivery_status') == 'Sent' for n in list_sent),
        f"Count: {len(list_sent)}"
    )

    status_code, search_res = make_request(f"/notifications/?search={unique_ts}", "GET")
    list_search = search_res if isinstance(search_res, list) else search_res.get('results', [])
    assert_test(
        "TC 10.3: Text Search Query Works",
        status_code == 200 and len(list_search) > 0,
        f"Count: {len(list_search)}"
    )

    # -------------------------------------------------------------------------
    # TC 11: Notification Detail API
    # -------------------------------------------------------------------------
    target_notif_id = reg_notif['id'] if reg_notif else list_sent[0]['id']
    status_code, detail_res = make_request(f"/notifications/{target_notif_id}/", "GET")
    assert_test(
        "TC 11.1: Detail Endpoint Returns Full Record",
        status_code == 200 and detail_res.get('id') == target_notif_id,
        f"Status: {status_code}, Res: {detail_res}"
    )
    assert_test(
        "TC 11.2: Detail Contains HTML and Sent Timestamp",
        bool(detail_res.get('html_message')) and bool(detail_res.get('sent_date')),
        f"sent_date: {detail_res.get('sent_date')}"
    )

    # -------------------------------------------------------------------------
    # TC 12: Notification Retry API
    # -------------------------------------------------------------------------
    status_code, retry_res = make_request(f"/notifications/{target_notif_id}/retry/", "POST")
    assert_test(
        "TC 12: Retry API Re-dispatches and Returns Status",
        status_code == 200 and retry_res.get('success') is True,
        f"Status: {status_code}, Body: {retry_res}"
    )

    # -------------------------------------------------------------------------
    # TC 13: Manual Custom Notification Creation
    # -------------------------------------------------------------------------
    custom_notif_data = {
        "recipient_email": f"custom_{unique_ts}@eventsphere.test",
        "recipient_name": "Custom Test Recipient",
        "subject": f"Custom Emergency Update {unique_ts}",
        "notification_type": "General Event Notification",
        "message": "Please note a room reassignment for tomorrow's keynote session.",
        "event": test_event_id
    }
    status_code, custom_res = make_request("/notifications/", "POST", custom_notif_data)
    assert_test(
        "TC 13: Custom Notification Creation Dispatches Email",
        status_code in [200, 201] and custom_res.get('delivery_status') == 'Sent',
        f"Status: {status_code}, Res: {custom_res}"
    )

    # -------------------------------------------------------------------------
    # TC 14: Input Validation (Missing Email)
    # -------------------------------------------------------------------------
    invalid_data = {
        "recipient_email": "",
        "subject": "Missing Email",
        "message": "Testing validation error"
    }
    status_code, inv_res = make_request("/notifications/", "POST", invalid_data)
    assert_test(
        "TC 14: Missing Email Returns HTTP 400 Bad Request",
        status_code == 400,
        f"Status: {status_code}, Res: {inv_res}"
    )

    # -------------------------------------------------------------------------
    # TC 15: Non-existent Notification ID returns HTTP 404
    # -------------------------------------------------------------------------
    status_code, nf_res = make_request("/notifications/999999/", "GET")
    assert_test(
        "TC 15: Non-Existent Notification Returns HTTP 404",
        status_code == 404,
        f"Status: {status_code}"
    )

    print("=" * 80)
    print(f"  DAY 5 TEST SUITE FINISHED: {passed} PASSED, {failed} FAILED (TOTAL: {passed + failed})")
    print("=" * 80)

    return failed == 0


if __name__ == "__main__":
    success = run_tests()
    exit(0 if success else 1)

