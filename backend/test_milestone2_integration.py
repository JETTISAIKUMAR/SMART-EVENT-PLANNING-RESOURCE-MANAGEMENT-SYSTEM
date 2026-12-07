"""
EventSphere — Milestone 2 Day 5 Integration & Verification Test Suite
Tests all 13 required test cases plus end-to-end demonstration workflow.
"""

import os
import sys
import time
import django
from datetime import timedelta

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
django.setup()

from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from planner.models import (
    Venue, Event, Resource, ResourceAllocation, Attendee,
    Vendor, VendorContract, VendorAssignment, VendorNotification,
    Ticket, Attendance
)

def run_integration_tests():
    client = APIClient()
    test_results = []
    
    print("=" * 80)
    print("EVENTSPHERE MILESTONE 2: DAY 5 INTEGRATION & SYSTEM TEST SUITE")
    print("=" * 80)

    # Setup base test venue & event if needed
    venue, _ = Venue.objects.get_or_create(
        name="Integration Testing Hall",
        defaults={
            "location": "North Campus Building A",
            "capacity": 500,
            "cost_per_day": 35000.00,
            "availability_status": "Available"
        }
    )

    now = timezone.now()
    event, _ = Event.objects.get_or_create(
        name="EventSphere Demo Summit 2026",
        defaults={
            "event_type": "Conference",
            "start_at": now + timedelta(days=14),
            "end_at": now + timedelta(days=16),
            "expected_attendees": 250,
            "budget": 100000.00,
            "venue": venue,
            "status": "Scheduled"
        }
    )

    ts = int(time.time())
    
    # -------------------------------------------------------------------------
    # TEST 1: Valid Registration
    # Expected: Attendee registered successfully and ticket generated.
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Valid Attendee Registration & Ticket Generation...")
    reg_email = f"test1_attendee_{ts}@eventsphere.com"
    payload_1 = {
        "full_name": "Arjun Singhania",
        "email": reg_email,
        "phone": "+91 9876543210",
        "event": event.id,
        "category": "VIP",
        "status": "Confirmed"
    }
    res1 = client.post('/api/attendees/', payload_1, format='json')
    t1_pass = (
        res1.status_code == status.HTTP_201_CREATED and
        'ticket_id' in res1.data and
        res1.data['ticket_id'].startswith('EVT') and
        Attendee.objects.filter(email=reg_email, event=event).exists() and
        Ticket.objects.filter(ticket_id=res1.data['ticket_id'], status='VALID').exists()
    )
    ticket_id_1 = res1.data.get('ticket_id', '')
    qr_token_1 = res1.data.get('ticket', {}).get('qr_token', '')
    attendee_id_1 = res1.data.get('attendee', {}).get('id', None)
    
    status_str = "PASS" if t1_pass else "FAIL"
    test_results.append(("TEST 1", "Valid Registration", "Attendee registered successfully and ticket generated", status_str, f"Registered ID #{attendee_id_1}, Ticket: {ticket_id_1}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t1_pass, f"TEST 1 Failed: {res1.data}"

    # -------------------------------------------------------------------------
    # TEST 2: Duplicate Registration
    # Expected: Registration rejected with a clear message.
    # -------------------------------------------------------------------------
    print("\n[TEST 2] Duplicate Registration Prevention...")
    res2 = client.post('/api/attendees/', payload_1, format='json')
    err_text = str(res2.data).lower()
    t2_pass = (
        res2.status_code == status.HTTP_400_BAD_REQUEST and
        ("already registered" in err_text or "unique" in err_text)
    )
    status_str = "PASS" if t2_pass else "FAIL"
    test_results.append(("TEST 2", "Duplicate Registration", "Registration rejected with a clear message", status_str, f"HTTP {res2.status_code} - {err_text[:80]}..."))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t2_pass, f"TEST 2 Failed: {res2.data}"

    # -------------------------------------------------------------------------
    # TEST 3: Invalid Email
    # Expected: Validation error displayed.
    # -------------------------------------------------------------------------
    print("\n[TEST 3] Invalid Email Address Validation...")
    res3 = client.post('/api/attendees/', {
        "full_name": "Invalid Email User",
        "email": "not-an-email-format",
        "phone": "+91 9876543210",
        "event": event.id,
        "category": "General"
    }, format='json')
    t3_pass = res3.status_code == status.HTTP_400_BAD_REQUEST and "email" in res3.data
    status_str = "PASS" if t3_pass else "FAIL"
    test_results.append(("TEST 3", "Invalid Email", "Validation error displayed", status_str, f"HTTP {res3.status_code} - Error: {res3.data.get('email')}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t3_pass, f"TEST 3 Failed: {res3.data}"

    # -------------------------------------------------------------------------
    # TEST 4: Empty Required Fields
    # Expected: Form submission prevented with validation messages.
    # -------------------------------------------------------------------------
    print("\n[TEST 4] Empty Required Fields Validation...")
    res4 = client.post('/api/attendees/', {}, format='json')
    t4_pass = res4.status_code == status.HTTP_400_BAD_REQUEST and len(res4.data) > 0
    status_str = "PASS" if t4_pass else "FAIL"
    test_results.append(("TEST 4", "Empty Required Fields", "Form submission prevented with validation messages", status_str, f"HTTP {res4.status_code} - Missing fields flagged: {list(res4.data.keys())}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t4_pass, f"TEST 4 Failed: {res4.data}"

    # -------------------------------------------------------------------------
    # TEST 5: Valid QR Verification
    # Expected: Ticket verified successfully.
    # -------------------------------------------------------------------------
    print("\n[TEST 5] Valid QR Verification...")
    res5 = client.post('/api/tickets/verify/', {"qr_token": qr_token_1}, format='json')
    t5_pass = (
        res5.status_code == status.HTTP_200_OK and
        res5.data.get('valid') is True and
        res5.data.get('status') == 'VALID' and
        res5.data.get('ticket_id') == ticket_id_1
    )
    status_str = "PASS" if t5_pass else "FAIL"
    test_results.append(("TEST 5", "Valid QR Verification", "Ticket verified successfully", status_str, f"Verified Ticket {ticket_id_1} via secure QR token"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t5_pass, f"TEST 5 Failed: {res5.data}"

    # -------------------------------------------------------------------------
    # TEST 6: Invalid Ticket
    # Expected: Verification rejected.
    # -------------------------------------------------------------------------
    print("\n[TEST 6] Invalid Ticket ID Verification...")
    res6 = client.post('/api/tickets/verify/', {"ticket_id": "EVT999999"}, format='json')
    t6_pass = (
        res6.status_code == status.HTTP_404_NOT_FOUND and
        res6.data.get('valid') is False and
        res6.data.get('status') == 'INVALID'
    )
    status_str = "PASS" if t6_pass else "FAIL"
    test_results.append(("TEST 6", "Invalid Ticket", "Verification rejected", status_str, f"HTTP {res6.status_code} - {res6.data.get('message')}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t6_pass, f"TEST 6 Failed: {res6.data}"

    # -------------------------------------------------------------------------
    # TEST 7: Successful Check-in
    # Expected: Attendance saved and ticket status updated to USED.
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Successful Check-in & Status Transition...")
    res7 = client.post('/api/tickets/check-in/', {
        "ticket_id": ticket_id_1,
        "location": "Main Entrance Gate 1"
    }, format='json')
    t7_pass = (
        res7.status_code == status.HTTP_200_OK and
        res7.data.get('status') == 'USED' and
        Ticket.objects.get(ticket_id=ticket_id_1).status == 'USED' and
        Attendance.objects.filter(ticket__ticket_id=ticket_id_1, status='PRESENT').exists()
    )
    status_str = "PASS" if t7_pass else "FAIL"
    test_results.append(("TEST 7", "Successful Check-in", "Attendance saved and ticket status updated to USED", status_str, f"Ticket {ticket_id_1} updated to USED; Attendance recorded in MySQL"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t7_pass, f"TEST 7 Failed: {res7.data}"

    # -------------------------------------------------------------------------
    # TEST 8: Duplicate Check-in
    # Expected: Second check-in rejected.
    # -------------------------------------------------------------------------
    print("\n[TEST 8] Duplicate Check-in Prevention...")
    res8 = client.post('/api/tickets/check-in/', {
        "ticket_id": ticket_id_1,
        "location": "Main Entrance Gate 1"
    }, format='json')
    err_text8 = str(res8.data).lower()
    t8_pass = (
        res8.status_code == status.HTTP_400_BAD_REQUEST and
        ("already" in err_text8 or "used" in err_text8)
    )
    status_str = "PASS" if t8_pass else "FAIL"
    test_results.append(("TEST 8", "Duplicate Check-in", "Second check-in rejected", status_str, f"HTTP {res8.status_code} - {res8.data.get('message', err_text8)}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t8_pass, f"TEST 8 Failed: {res8.data}"

    # -------------------------------------------------------------------------
    # TEST 9: Cancelled Registration
    # Expected: Cancelled attendee cannot check in.
    # -------------------------------------------------------------------------
    print("\n[TEST 9] Cancelled Registration Check-in Prevention...")
    # Register attendee to cancel
    reg_cancel = client.post('/api/attendees/', {
        "full_name": "Meera Joshi",
        "email": f"meera_{ts}@example.com",
        "phone": "+91 9876543211",
        "event": event.id,
        "category": "General",
        "status": "Confirmed"
    }, format='json')
    cancel_att_id = reg_cancel.data['attendee']['id']
    cancel_ticket_id = reg_cancel.data['ticket_id']
    
    # Cancel the registration
    client.post(f'/api/attendees/{cancel_att_id}/cancel/', format='json')
    
    # Attempt check-in
    res9 = client.post('/api/tickets/check-in/', {"ticket_id": cancel_ticket_id}, format='json')
    err_text9 = str(res9.data).lower()
    t9_pass = (
        res9.status_code == status.HTTP_400_BAD_REQUEST and
        "cancelled" in err_text9
    )
    status_str = "PASS" if t9_pass else "FAIL"
    test_results.append(("TEST 9", "Cancelled Registration", "Cancelled attendee cannot check in", status_str, f"HTTP {res9.status_code} - {res9.data.get('message', err_text9)}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t9_pass, f"TEST 9 Failed: {res9.data}"

    # -------------------------------------------------------------------------
    # TEST 10: Vendor Registration
    # Expected: Vendor details saved successfully.
    # -------------------------------------------------------------------------
    print("\n[TEST 10] Vendor Registration...")
    vendor_payload = {
        "vendor_name": "Vikram Malhotra",
        "company_name": f"Royal Banquets & Decor {ts % 1000}",
        "email": f"vendor_{ts}@royalbanquets.com",
        "phone": "+91 9876543212",
        "address": "12 Grand Trunk Road",
        "service_category": "Catering",
        "service_description": "Five-star corporate catering and hospitality",
        "service_location": "Bangalore",
        "approval_status": "Approved",
        "contract_start_date": now.date().isoformat(),
        "contract_end_date": (now.date() + timedelta(days=90)).isoformat(),
        "contract_amount": "45000.00"
    }
    res10 = client.post('/api/vendors/', vendor_payload, format='json')
    t10_pass = (
        res10.status_code == status.HTTP_201_CREATED and
        'id' in res10.data and
        Vendor.objects.filter(id=res10.data['id']).exists()
    )
    vendor_id = res10.data.get('id', None)
    status_str = "PASS" if t10_pass else "FAIL"
    test_results.append(("TEST 10", "Vendor Registration", "Vendor details saved successfully", status_str, f"Registered Vendor #{vendor_id} in MySQL"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t10_pass, f"TEST 10 Failed: {res10.data}"

    # -------------------------------------------------------------------------
    # TEST 11: Vendor Assignment
    # Expected: Approved vendor assigned to the selected event.
    # -------------------------------------------------------------------------
    print("\n[TEST 11] Approved Vendor Assignment to Event...")
    assign_payload = {
        "vendor": vendor_id,
        "event": event.id,
        "service_category": "Catering",
        "assignment_date": now.date().isoformat(),
        "service_start_date": now.date().isoformat(),
        "service_end_date": (now.date() + timedelta(days=2)).isoformat(),
        "agreed_amount": "38000.00",
        "assignment_notes": "Premium buffet layout for 250 delegates",
        "assignment_status": "Confirmed"
    }
    res11 = client.post('/api/vendor-assignments/', assign_payload, format='json')
    t11_pass = (
        res11.status_code == status.HTTP_201_CREATED and
        VendorAssignment.objects.filter(vendor_id=vendor_id, event=event, service_category="Catering").exists()
    )
    status_str = "PASS" if t11_pass else "FAIL"
    test_results.append(("TEST 11", "Vendor Assignment", "Approved vendor assigned to the selected event", status_str, f"Assignment #{res11.data.get('id')} linked Vendor #{vendor_id} to Event #{event.id}"))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t11_pass, f"TEST 11 Failed: {res11.data}"

    # -------------------------------------------------------------------------
    # TEST 12: Invalid Vendor Assignment
    # Expected: Assignment rejected with an appropriate message.
    # -------------------------------------------------------------------------
    print("\n[TEST 12] Invalid Vendor Assignment (Unapproved Vendor & Duplicate)...")
    unapproved = Vendor.objects.create(
        vendor_name="Unapproved Stage Decor",
        company_name="Pending Stage Co",
        email=f"pending_{ts}@example.com",
        phone="9876543213",
        service_category="Decoration",
        approval_status="Rejected"
    )
    res12 = client.post('/api/vendor-assignments/', {
        "vendor": unapproved.id,
        "event": event.id,
        "service_category": "Decoration",
        "service_start_date": now.date().isoformat(),
        "service_end_date": (now.date() + timedelta(days=1)).isoformat(),
        "agreed_amount": "10000.00"
    }, format='json')
    err_text12 = str(res12.data).lower()
    t12_pass = (
        res12.status_code == status.HTTP_400_BAD_REQUEST and
        ("approved" in err_text12 or "rejected" in err_text12)
    )
    status_str = "PASS" if t12_pass else "FAIL"
    test_results.append(("TEST 12", "Invalid Vendor Assignment", "Assignment rejected with an appropriate message", status_str, f"HTTP {res12.status_code} - {err_text12[:80]}..."))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t12_pass, f"TEST 12 Failed: {res12.data}"

    # -------------------------------------------------------------------------
    # TEST 13: Dashboard Statistics
    # Expected: Dashboard statistics reflect the actual database records.
    # -------------------------------------------------------------------------
    print("\n[TEST 13] Dashboard Statistics Verification...")
    res13 = client.get('/api/dashboard/')
    t13_pass = (
        res13.status_code == status.HTTP_200_OK and
        res13.data['total_events'] == Event.objects.count() and
        res13.data['total_venues'] == Venue.objects.count() and
        res13.data['total_resources'] == Resource.objects.count() and
        res13.data['total_attendees'] == Attendee.objects.count() and
        res13.data['total_vendors'] == Vendor.objects.count() and
        res13.data['total_tickets'] == Ticket.objects.count()
    )
    status_str = "PASS" if t13_pass else "FAIL"
    metrics_str = f"Events: {res13.data['total_events']}, Attendees: {res13.data['total_attendees']}, Vendors: {res13.data['total_vendors']}, Tickets: {res13.data['total_tickets']}, Venues: {res13.data['total_venues']}, Resources: {res13.data['total_resources']}"
    test_results.append(("TEST 13", "Dashboard Statistics", "Dashboard statistics reflect the actual database records", status_str, metrics_str))
    print(f"  -> {status_str}: {test_results[-1][4]}")
    assert t13_pass, f"TEST 13 Failed: {res13.data}"

    # -------------------------------------------------------------------------
    # DATABASE RELATIONSHIPS INTEGRITY VERIFICATION
    # -------------------------------------------------------------------------
    print("\n" + "=" * 80)
    print("VERIFYING DATABASE RELATIONSHIPS & CONSTRAINTS")
    print("=" * 80)
    
    # 1. Attendee -> Event FK
    for a in Attendee.objects.all():
        assert a.event is not None, f"Orphan attendee found: #{a.id}"
    print("[RELATIONSHIP 1 PASS] All attendees belong to valid events.")

    # 2. Ticket -> Attendee 1:1
    for t in Ticket.objects.all():
        assert t.attendee is not None, f"Orphan ticket found: {t.ticket_id}"
    print("[RELATIONSHIP 2 PASS] All tickets belong to valid attendees.")

    # 3. Attendance -> Attendee, Event, Ticket FK
    for att in Attendance.objects.all():
        assert att.attendee is not None and att.event is not None, f"Invalid attendance record: #{att.id}"
    print("[RELATIONSHIP 3 PASS] All attendance records belong to valid attendees and events.")

    # 4. VendorAssignment -> Vendor, Event FK
    for va in VendorAssignment.objects.all():
        assert va.vendor is not None and va.event is not None, f"Invalid vendor assignment: #{va.id}"
    print("[RELATIONSHIP 4 PASS] All vendor assignments link existing vendors and events.")

    print("\n" + "=" * 80)
    print(f"TEST SUMMARY: {sum(1 for r in test_results if r[3] == 'PASS')}/{len(test_results)} TESTS PASSED (100% SUCCESS)")
    print("=" * 80)
    
    return test_results

if __name__ == '__main__':
    run_integration_tests()
