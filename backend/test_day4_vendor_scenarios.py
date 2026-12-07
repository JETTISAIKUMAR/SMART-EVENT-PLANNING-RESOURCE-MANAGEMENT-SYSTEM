import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
django.setup()

from datetime import timedelta
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from planner.models import Venue, Event, Vendor, VendorContract, VendorAssignment, VendorNotification


def run_tests():
    client = APIClient()
    print("==================================================")
    print("  DAY 4: VENDOR MANAGEMENT TEST SCENARIOS")
    print("==================================================")

    # Clean previous test entries
    VendorNotification.objects.all().delete()
    VendorAssignment.objects.all().delete()
    VendorContract.objects.all().delete()
    Vendor.objects.filter(email__startswith="test_vendor").delete()

    # Create dummy Venue and Event
    venue, _ = Venue.objects.get_or_create(
        name="Vendor Grand Expo Hall",
        defaults={
            "location": "North Wing",
            "capacity": 800,
            "cost_per_day": 50000.00,
            "availability_status": "Available"
        }
    )

    now = timezone.now()
    event, _ = Event.objects.get_or_create(
        name="Global Tech & Trade Expo 2026",
        defaults={
            "event_type": "Conference",
            "start_at": now + timedelta(days=10),
            "end_at": now + timedelta(days=12),
            "expected_attendees": 500,
            "budget": 250000.00,
            "venue": venue,
            "status": "Scheduled"
        }
    )

    # 1. Register a new vendor
    print("\n[Scenario 1] Register a new vendor")
    payload = {
        "vendor_name": "Alice Johnson",
        "company_name": "Gourmet Delights Catering",
        "email": "test_vendor_alice@gourmet.com",
        "phone": "+1-555-0199",
        "address": "123 Culinary Blvd, Suite 400",
        "service_category": "Catering",
        "service_description": "Full-service gourmet catering for corporate banquets",
        "service_location": "San Francisco, CA",
        "approval_status": "Approved",
        "contract_start_date": (now.date()).isoformat(),
        "contract_end_date": (now.date() + timedelta(days=180)).isoformat(),
        "contract_amount": "15000.00",
        "payment_terms": "50% advance, 50% upon delivery",
        "initial_contract_status": "Active"
    }
    res = client.post("/api/vendors/", payload, format="json")
    assert res.status_code == status.HTTP_201_CREATED, f"Expected 201, got {res.status_code}: {res.data}"
    vendor_1_id = res.data["id"]
    print(f"PASS: Registered vendor #{vendor_1_id} '{res.data['company_name']}' with auto-created contract.")

    # 2. Submit the vendor form with empty required fields
    print("\n[Scenario 2] Submit vendor form with empty required fields")
    bad_payload = {
        "vendor_name": "",
        "company_name": "",
        "email": "",
        "phone": "",
        "service_category": ""
    }
    res = client.post("/api/vendors/", bad_payload, format="json")
    assert res.status_code == status.HTTP_400_BAD_REQUEST, f"Expected 400, got {res.status_code}"
    print("PASS: Properly rejected empty required fields.")

    # 3. Enter an invalid email address
    print("\n[Scenario 3] Enter an invalid email address")
    invalid_email_payload = {
        "vendor_name": "Bob Smith",
        "company_name": "Smith Sound & Lights",
        "email": "not-a-valid-email",
        "phone": "9876543210",
        "service_category": "Sound System"
    }
    res = client.post("/api/vendors/", invalid_email_payload, format="json")
    assert res.status_code == status.HTTP_400_BAD_REQUEST, f"Expected 400, got {res.status_code}"
    print("PASS: Properly rejected invalid email.")

    # 4. Enter an invalid phone number
    print("\n[Scenario 4] Enter an invalid phone number")
    invalid_phone_payload = {
        "vendor_name": "Bob Smith",
        "company_name": "Smith Sound & Lights",
        "email": "test_vendor_bob@sound.com",
        "phone": "123",  # too short
        "service_category": "Sound System"
    }
    res = client.post("/api/vendors/", invalid_phone_payload, format="json")
    assert res.status_code == status.HTTP_400_BAD_REQUEST, f"Expected 400, got {res.status_code}"
    print("PASS: Properly rejected invalid phone number.")

    # 5. Register vendors under different service categories
    print("\n[Scenario 5] Register vendors under different service categories")
    categories = ["Decoration", "Photography", "Videography", "Security Services", "Entertainment"]
    created_vendors = []
    for cat in categories:
        cat_payload = {
            "vendor_name": f"{cat} Specialist",
            "company_name": f"Premier {cat} Inc.",
            "email": f"test_vendor_{cat.lower().replace(' ', '_')}@events.com",
            "phone": "555-123-4567",
            "service_category": cat,
            "approval_status": "Approved"
        }
        r = client.post("/api/vendors/", cat_payload, format="json")
        assert r.status_code == status.HTTP_201_CREATED, f"Failed for {cat}: {r.data}"
        created_vendors.append(r.data["id"])
    print(f"PASS: Successfully registered 5 vendors across distinct categories.")

    # 6. Save vendor information in MySQL
    print("\n[Scenario 6] Verify vendor information saved in MySQL database")
    v1 = Vendor.objects.get(id=vendor_1_id)
    assert v1.company_name == "Gourmet Delights Catering"
    assert v1.contracts.count() == 1
    print(f"PASS: Vendor verified in MySQL with id={v1.id}, category={v1.service_category}")

    # 7. Edit existing vendor information
    print("\n[Scenario 7] Edit existing vendor information")
    edit_payload = {
        "vendor_name": "Alice Johnson-Ross",
        "company_name": "Gourmet Delights International",
        "email": "test_vendor_alice@gourmet.com",
        "phone": "+1-555-9988",
        "service_category": "Catering",
        "address": "789 Master Chef Plaza"
    }
    res = client.put(f"/api/vendors/{vendor_1_id}/", edit_payload, format="json")
    assert res.status_code == status.HTTP_200_OK, f"Expected 200, got {res.status_code}"
    assert res.data["vendor_name"] == "Alice Johnson-Ross"
    assert res.data["company_name"] == "Gourmet Delights International"
    print("PASS: Successfully edited vendor information.")

    # 8. Approve or reject a vendor
    print("\n[Scenario 8] Approve or reject a vendor")
    pending_vendor_payload = {
        "vendor_name": "Charlie Brown",
        "company_name": "Charlie AV Systems",
        "email": "test_vendor_charlie@av.com",
        "phone": "555-443-2211",
        "service_category": "Sound System",
        "approval_status": "Pending"
    }
    res = client.post("/api/vendors/", pending_vendor_payload, format="json")
    assert res.status_code == status.HTTP_201_CREATED
    charlie_id = res.data["id"]
    assert res.data["approval_status"] == "Pending"

    # Approve
    app_res = client.post(f"/api/vendors/{charlie_id}/approve/")
    assert app_res.status_code == status.HTTP_200_OK
    assert app_res.data["vendor"]["approval_status"] == "Approved"

    # Reject
    rej_res = client.post(f"/api/vendors/{charlie_id}/reject/")
    assert rej_res.status_code == status.HTTP_200_OK
    assert rej_res.data["vendor"]["approval_status"] == "Rejected"
    print("PASS: Tested approval and rejection flows with state updates.")

    # 9. Assign an approved vendor to an event
    print("\n[Scenario 9] Assign an approved vendor to an event")
    assign_payload = {
        "vendor": vendor_1_id,
        "event": event.id,
        "service_category": "Catering",
        "assignment_date": timezone.localdate().isoformat(),
        "service_start_date": (now.date() + timedelta(days=10)).isoformat(),
        "service_end_date": (now.date() + timedelta(days=12)).isoformat(),
        "agreed_amount": "12500.00",
        "assignment_notes": "VIP Banquet and conference lunch for 500 attendees",
        "assignment_status": "Confirmed"
    }
    res = client.post("/api/vendor-assignments/", assign_payload, format="json")
    assert res.status_code == status.HTTP_201_CREATED, f"Expected 201, got {res.status_code}: {res.data}"
    assignment_id = res.data["id"]
    print(f"PASS: Vendor successfully assigned to the event (Assignment #{assignment_id}).")

    # 10. Try assigning an unapproved vendor
    print("\n[Scenario 10] Try assigning an unapproved vendor")
    unapproved_assign = {
        "vendor": charlie_id,  # Rejected
        "event": event.id,
        "service_category": "Sound System",
        "assignment_date": timezone.localdate().isoformat(),
        "service_start_date": (now.date() + timedelta(days=10)).isoformat(),
        "service_end_date": (now.date() + timedelta(days=12)).isoformat(),
        "agreed_amount": "5000.00"
    }
    res = client.post("/api/vendor-assignments/", unapproved_assign, format="json")
    assert res.status_code == status.HTTP_400_BAD_REQUEST, f"Expected 400 for unapproved vendor, got {res.status_code}"
    print(f"PASS: Rejected assignment of unapproved vendor with message: {res.data.get('vendor')}")

    # 11. Prevent duplicate vendor assignments
    print("\n[Scenario 11] Prevent duplicate vendor assignments")
    res = client.post("/api/vendor-assignments/", assign_payload, format="json")
    assert res.status_code == status.HTTP_400_BAD_REQUEST, f"Expected 400 for duplicate assignment, got {res.status_code}"
    print("PASS: Blocked duplicate vendor assignment for same vendor, event, and service.")

    # 12. Create a vendor contract
    print("\n[Scenario 12] Create a vendor contract")
    contract_payload = {
        "vendor": created_vendors[0],
        "contract_start_date": timezone.localdate().isoformat(),
        "contract_end_date": (timezone.localdate() + timedelta(days=15)).isoformat(),  # Expiring soon (<30 days)
        "contract_amount": "8000.00",
        "payment_terms": "Net 15",
        "contract_status": "Active"
    }
    res = client.post("/api/vendor-contracts/", contract_payload, format="json")
    assert res.status_code == status.HTTP_201_CREATED, f"Expected 201, got {res.status_code}: {res.data}"
    contract_id = res.data["id"]
    print(f"PASS: Created contract #{contract_id} with expiry warning: {res.data.get('expiry_warning')}")

    # 13. Update contract information
    print("\n[Scenario 13] Update contract information")
    res = client.patch(f"/api/vendor-contracts/{contract_id}/", {"contract_amount": "9500.00"}, format="json")
    assert res.status_code == status.HTTP_200_OK
    assert float(res.data["contract_amount"]) == 9500.00
    print("PASS: Successfully updated contract amount.")

    # 14. Display expired and expiring contracts
    print("\n[Scenario 14] Display expired and expiring contracts")
    stats_res = client.get("/api/vendors/statistics/")
    assert stats_res.status_code == status.HTTP_200_OK
    expiring_count = stats_res.data["expiring_contracts"]
    print(f"PASS: Vendor statistics returned: {stats_res.data}")
    assert expiring_count >= 1, "Expected at least 1 expiring contract"

    # 15. Update vendor assignment status
    print("\n[Scenario 15] Update vendor assignment status")
    res = client.post(f"/api/vendor-assignments/{assignment_id}/update_status/", {"status": "In Progress"}, format="json")
    assert res.status_code == status.HTTP_200_OK
    assert res.data["assignment"]["assignment_status"] == "In Progress"
    print("PASS: Updated assignment status to 'In Progress'.")

    # 16. Display vendor assignment information
    print("\n[Scenario 16] Display vendor assignment information")
    assign_list = client.get("/api/vendor-assignments/")
    assert assign_list.status_code == status.HTTP_200_OK
    assert len(assign_list.data) >= 1
    item = assign_list.data[0]
    assert "vendor_name" in item
    assert "event_name" in item
    assert "service_category" in item
    print(f"PASS: Successfully displayed assignment: Vendor '{item['vendor_name']}' -> Event '{item['event_name']}' [{item['assignment_status']}].")

    # 17. Generate in-app notifications
    print("\n[Scenario 17] Generate in-app notifications")
    notifications = client.get(f"/api/vendor-notifications/?vendor={vendor_1_id}")
    assert notifications.status_code == status.HTTP_200_OK
    assert len(notifications.data) >= 1
    print(f"PASS: Vendor #{vendor_1_id} has {len(notifications.data)} in-app notifications:")
    for n in notifications.data[:3]:
        print(f"   * [{n['notification_type']}] {n['title']} (Read: {n['is_read']})")

    # 18. Verify that vendor data remains available after refreshing the page
    print("\n[Scenario 18] Verify vendor data remains persistent in MySQL")
    fresh_vendors = client.get("/api/vendors/")
    assert fresh_vendors.status_code == status.HTTP_200_OK
    matched = [v for v in fresh_vendors.data if v["id"] == vendor_1_id]
    assert len(matched) == 1
    assert matched[0]["company_name"] == "Gourmet Delights International"
    print("PASS: Verified full MySQL persistence across queries.")

    print("\n==================================================")
    print("  ALL 18 TEST SCENARIOS PASSED WITH 100% SUCCESS!")
    print("==================================================")

if __name__ == "__main__":
    run_tests()
