from django.test import TestCase
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APIClient
from rest_framework import status
from planner.models import (
    Venue, Event, Resource, ResourceAllocation, Attendee,
    Vendor, VendorContract, VendorAssignment, VendorNotification,
    Ticket, Attendance
)


class EventSphereBackendTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.now = timezone.now().replace(microsecond=0)

        # Base Venue
        self.venue_auditorium = Venue.objects.create(
            name="Main Auditorium",
            location="Campus Quad",
            capacity=1000,
            cost_per_day=75000.00,
            availability_status="Available"
        )
        self.venue_hall = Venue.objects.create(
            name="Seminar Hall A",
            location="Building 2",
            capacity=150,
            cost_per_day=20000.00,
            availability_status="Available"
        )

        # Base Resources
        self.resource_projector = Resource.objects.create(
            name="Projector",
            resource_type="Equipment",
            quantity=10,
            available_quantity=10,
            status="Active"
        )
        self.resource_staff = Resource.objects.create(
            name="Security Staff",
            resource_type="Staff",
            quantity=20,
            available_quantity=20,
            status="Active"
        )

    def test_venue_creation_and_listing(self):
        """Test venue API creation and listing."""
        response = self.client.get('/api/venues/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)

        create_response = self.client.post('/api/venues/', {
            'name': 'Convention Center',
            'location': 'East Wing',
            'capacity': 500,
            'cost_per_day': 45000.00,
            'availability_status': 'Available'
        }, format='json')
        self.assertEqual(create_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Venue.objects.count(), 3)

    def test_event_creation_and_updates(self):
        """Test creating and updating events through the REST API."""
        start_time = self.now + timedelta(days=2, hours=10)
        end_time = self.now + timedelta(days=2, hours=14)

        payload = {
            'name': 'Annual Tech Symposium',
            'event_type': 'Conference',
            'description': 'Flagship student tech event',
            'start_at': start_time.isoformat(),
            'end_at': end_time.isoformat(),
            'expected_attendees': 500,
            'budget': 120000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }

        response = self.client.post('/api/events/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        event_id = response.data['id']

        # Update event
        update_payload = {
            'name': 'Annual Tech Symposium - Updated',
            'event_type': 'Conference',
            'start_at': start_time.isoformat(),
            'end_at': end_time.isoformat(),
            'expected_attendees': 600,
            'budget': 150000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }
        update_res = self.client.put(f'/api/events/{event_id}/', update_payload, format='json')
        self.assertEqual(update_res.status_code, status.HTTP_200_OK)
        self.assertEqual(update_res.data['name'], 'Annual Tech Symposium - Updated')
        self.assertEqual(float(update_res.data['budget']), 150000.00)

    def test_venue_capacity_validation(self):
        """
        If expected attendees exceed capacity, display:
        'Selected venue does not have sufficient capacity.' and do not save.
        """
        start_time = self.now + timedelta(days=3, hours=10)
        end_time = self.now + timedelta(days=3, hours=12)

        # venue_hall has capacity 150. We attempt 250 attendees.
        payload = {
            'name': 'Overcrowded Seminar',
            'event_type': 'Seminar',
            'start_at': start_time.isoformat(),
            'end_at': end_time.isoformat(),
            'expected_attendees': 250,
            'budget': 10000.00,
            'venue': self.venue_hall.id,
            'status': 'Scheduled'
        }

        response = self.client.post('/api/events/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        error_msg = str(response.data.get('venue', ''))
        self.assertIn("Selected venue does not have sufficient capacity", error_msg)

    def test_venue_booking_conflict_detection(self):
        """
        Event 1 and Event 2 at the same venue with overlapping time must trigger:
        'Venue Conflict: [Venue Name] is already booked during this time.'
        """
        # Event 1: Day 5 from 10:00 to 13:00
        start1 = self.now + timedelta(days=5, hours=10)
        end1 = self.now + timedelta(days=5, hours=13)

        res1 = self.client.post('/api/events/', {
            'name': 'TechFest',
            'event_type': 'Tech Symposium',
            'start_at': start1.isoformat(),
            'end_at': end1.isoformat(),
            'expected_attendees': 500,
            'budget': 50000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }, format='json')
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        # Event 2: Day 5 from 12:00 to 15:00 (Overlaps by 1 hour with Event 1)
        start2 = self.now + timedelta(days=5, hours=12)
        end2 = self.now + timedelta(days=5, hours=15)

        res2 = self.client.post('/api/events/', {
            'name': 'AI Conference',
            'event_type': 'Conference',
            'start_at': start2.isoformat(),
            'end_at': end2.isoformat(),
            'expected_attendees': 400,
            'budget': 60000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }, format='json')

        self.assertEqual(res2.status_code, status.HTTP_400_BAD_REQUEST)
        error_text = str(res2.data.get('venue', ''))
        self.assertIn("Venue Conflict: Main Auditorium is already booked during this time", error_text)

    def test_non_overlapping_bookings_permitted(self):
        """
        Events scheduled at different non-overlapping times or different dates
        at the same venue should be successfully permitted.
        """
        # Event 1: Day 6 from 09:00 to 12:00
        start1 = self.now + timedelta(days=6, hours=9)
        end1 = self.now + timedelta(days=6, hours=12)
        res1 = self.client.post('/api/events/', {
            'name': 'Morning Keynote',
            'event_type': 'Conference',
            'start_at': start1.isoformat(),
            'end_at': end1.isoformat(),
            'expected_attendees': 300,
            'budget': 30000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }, format='json')
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        # Event 2: Same Day 6 from 13:00 to 17:00 (Non-overlapping)
        start2 = self.now + timedelta(days=6, hours=13)
        end2 = self.now + timedelta(days=6, hours=17)
        res2 = self.client.post('/api/events/', {
            'name': 'Afternoon Hackathon',
            'event_type': 'Hackathon',
            'start_at': start2.isoformat(),
            'end_at': end2.isoformat(),
            'expected_attendees': 400,
            'budget': 40000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }, format='json')
        self.assertEqual(res2.status_code, status.HTTP_201_CREATED)

        # Event 3: Next Day 7 at same venue
        start3 = self.now + timedelta(days=7, hours=10)
        end3 = self.now + timedelta(days=7, hours=13)
        res3 = self.client.post('/api/events/', {
            'name': 'Next Day Workshop',
            'event_type': 'Workshop',
            'start_at': start3.isoformat(),
            'end_at': end3.isoformat(),
            'expected_attendees': 200,
            'budget': 20000.00,
            'venue': self.venue_auditorium.id,
            'status': 'Scheduled'
        }, format='json')
        self.assertEqual(res3.status_code, status.HTTP_201_CREATED)

    def test_resource_allocation_quantity_checks_and_updates(self):
        """
        Verify that allocations check available quantity, deduct inventory atomically,
        prevent negative/excess allocations, and restore quantity upon cancellation/deletion.
        """
        # Create an event
        event = Event.objects.create(
            name="Robotics Workshop",
            event_type="Workshop",
            start_at=self.now + timedelta(days=8, hours=10),
            end_at=self.now + timedelta(days=8, hours=15),
            expected_attendees=100,
            budget=25000.00,
            venue=self.venue_hall
        )

        initial_available = self.resource_projector.available_quantity # 10

        # Attempt to allocate 15 projectors (exceeds available 10)
        bad_res = self.client.post('/api/allocations/', {
            'event': event.id,
            'resource': self.resource_projector.id,
            'quantity': 15
        }, format='json')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Allocate 6 projectors (valid)
        good_res = self.client.post('/api/allocations/', {
            'event': event.id,
            'resource': self.resource_projector.id,
            'quantity': 6
        }, format='json')
        self.assertEqual(good_res.status_code, status.HTTP_201_CREATED)
        alloc_id = good_res.data['id']

        # Check inventory was deducted: 10 - 6 = 4
        self.resource_projector.refresh_from_db()
        self.assertEqual(self.resource_projector.available_quantity, 4)

        # Update allocation to 8 (increase by 2, which is <= 4 available)
        upd_res = self.client.put(f'/api/allocations/{alloc_id}/', {
            'event': event.id,
            'resource': self.resource_projector.id,
            'quantity': 8
        }, format='json')
        self.assertEqual(upd_res.status_code, status.HTTP_200_OK)

        self.resource_projector.refresh_from_db()
        self.assertEqual(self.resource_projector.available_quantity, 2)

        # Try to increase to 12 (delta +4 exceeds remaining 2)
        exceed_res = self.client.put(f'/api/allocations/{alloc_id}/', {
            'event': event.id,
            'resource': self.resource_projector.id,
            'quantity': 12
        }, format='json')
        self.assertEqual(exceed_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Delete allocation: inventory must be restored back to initial 10
        del_res = self.client.delete(f'/api/allocations/{alloc_id}/')
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)

        self.resource_projector.refresh_from_db()
        self.assertEqual(self.resource_projector.available_quantity, 10)

    def test_dashboard_statistics(self):
        """Test that /api/dashboard/ calculates live stats accurately from MySQL database."""
        # Create an upcoming event
        Event.objects.create(
            name="Mega Hackathon",
            event_type="Hackathon",
            start_at=self.now + timedelta(days=10, hours=9),
            end_at=self.now + timedelta(days=10, hours=21),
            expected_attendees=350,
            budget=85000.00,
            venue=self.venue_auditorium
        )

        response = self.client.get('/api/dashboard/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data

        self.assertEqual(data['total_events'], 1)
        self.assertEqual(data['upcoming_events'], 1)
        self.assertEqual(data['total_venues'], 2)
        self.assertEqual(data['total_resources'], 2)
        self.assertEqual(data['total_vendors'], 0)
        self.assertEqual(data['total_tickets'], 0)
        self.assertEqual(data['total_planned_budget'], 85000.00)
        self.assertEqual(len(data['upcoming_events_list']), 1)

    def test_attendance_registration_and_listing(self):
        """Test attendee creation, full_name alias, and listing."""
        event = Event.objects.create(
            name="Tech Conference 2025",
            event_type="Conference",
            start_at=self.now + timedelta(days=5),
            end_at=self.now + timedelta(days=6),
            expected_attendees=200,
            budget=20000,
            venue=self.venue_auditorium
        )

        res = self.client.post('/api/attendees/', {
            'full_name': 'Sarah Jenkins',
            'email': 'sarah.j@example.com',
            'event': event.id,
            'ticket_tier': 'VIP Pass',
            'dietary_requirements': 'Vegetarian'
        }, format='json')

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['name'], 'Sarah Jenkins')
        self.assertTrue(res.data['ticket_number'].startswith('EVT') or res.data['ticket_number'].startswith('ES-ATT-'))
        self.assertIn('ticket', res.data)

        # List attendees
        list_res = self.client.get('/api/attendees/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)

    def test_duplicate_registration_prevention(self):
        """Test that registering same email for the same event is prevented."""
        event = Event.objects.create(
            name="Tech Conference 2025",
            event_type="Conference",
            start_at=self.now + timedelta(days=5),
            end_at=self.now + timedelta(days=6),
            expected_attendees=200,
            budget=20000,
            venue=self.venue_auditorium
        )

        Attendee.objects.create(
            name="Sarah Jenkins",
            email="sarah.j@example.com",
            event=event,
            ticket_type="VIP Pass"
        )

        # Duplicate registration attempt
        dup_res = self.client.post('/api/attendees/', {
            'full_name': 'Sarah Jenkins',
            'email': 'sarah.j@example.com',
            'event': event.id,
            'ticket_tier': 'VIP Pass'
        }, format='json')

        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', dup_res.data)

    def test_check_in_operation_and_duplicate_prevention(self):
        """Test checking in an attendee and duplicate check-in behavior."""
        event = Event.objects.create(
            name="Product Launch",
            event_type="Exhibition",
            start_at=self.now + timedelta(days=1),
            end_at=self.now + timedelta(days=2),
            expected_attendees=100,
            budget=15000,
            venue=self.venue_auditorium
        )

        att = Attendee.objects.create(
            name="Marcus Chen",
            email="m.chen@innovate.io",
            event=event,
            ticket_type="General Admission",
            status="Confirmed"
        )

        # Perform check-in
        checkin_res = self.client.post('/api/attendance/check-in/', {
            'attendee_id': att.id,
            'location': 'Main Auditorium Gate 1'
        }, format='json')

        self.assertEqual(checkin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(checkin_res.data['already_checked_in'], False)
        att.refresh_from_db()
        self.assertEqual(att.check_in_status, 'Checked In')
        self.assertIsNotNone(att.checked_in_at)

        # Second check-in attempt (duplicate prevention)
        dup_checkin_res = self.client.post('/api/attendance/check-in/', {
            'attendee_id': att.id,
            'location': 'Gate 2'
        }, format='json')
        self.assertEqual(dup_checkin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(dup_checkin_res.data['already_checked_in'], True)

    def test_attendance_statistics_and_insights(self):
        """Test calculation of stats and throughput insight progress percentages."""
        event = Event.objects.create(
            name="Summit 2025",
            event_type="Conference",
            start_at=self.now + timedelta(days=3),
            end_at=self.now + timedelta(days=4),
            expected_attendees=300,
            budget=25000,
            venue=self.venue_auditorium
        )

        # Create 2 GA (1 checked in) and 2 VIP (2 checked in)
        Attendee.objects.create(name="User 1", email="u1@test.com", event=event, ticket_type="General Admission", status="Checked In", check_in_status="Checked In")
        Attendee.objects.create(name="User 2", email="u2@test.com", event=event, ticket_type="General Admission", status="Confirmed", check_in_status="Confirmed")
        Attendee.objects.create(name="User 3", email="u3@test.com", event=event, ticket_type="VIP Pass", status="Checked In", check_in_status="Checked In")
        Attendee.objects.create(name="User 4", email="u4@test.com", event=event, ticket_type="Keynote Speaker", status="Checked In", check_in_status="Checked In")

        # Stats API
        stats_res = self.client.get('/api/attendance/stats/')
        self.assertEqual(stats_res.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_res.data['total'], 4)
        self.assertEqual(stats_res.data['confirmed'], 1)
        self.assertEqual(stats_res.data['checked_in'], 3)
        self.assertEqual(stats_res.data['vip_speakers'], 2)

        # Insights API
        insights_res = self.client.get('/api/attendance/insights/')
        self.assertEqual(insights_res.status_code, status.HTTP_200_OK)
        self.assertEqual(insights_res.data['general_admission']['total'], 2)
        self.assertEqual(insights_res.data['general_admission']['checked_in'], 1)
        self.assertEqual(insights_res.data['general_admission']['percentage'], 50)
        self.assertEqual(insights_res.data['vip_speakers']['total'], 2)
        self.assertEqual(insights_res.data['vip_speakers']['checked_in'], 2)
        self.assertEqual(insights_res.data['vip_speakers']['percentage'], 100)

    def test_attendance_csv_export(self):
        """Test CSV export endpoint returns proper format and attachment header."""
        event = Event.objects.create(
            name="Expo 2025",
            event_type="Exhibition",
            start_at=self.now + timedelta(days=1),
            end_at=self.now + timedelta(days=2),
            expected_attendees=100,
            budget=5000,
            venue=self.venue_hall
        )
        Attendee.objects.create(name="Alex Morgan", email="alex@test.com", event=event, ticket_type="General Admission", status="Checked In")

        res = self.client.get('/api/attendance/export/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'text/csv')
        self.assertIn('attachment; filename="eventsphere_attendance.csv"', res['Content-Disposition'])
        content = res.content.decode('utf-8')
        self.assertIn('Alex Morgan', content)
        self.assertIn('Expo 2025', content)

    def test_attendance_simulate_scan_and_ticket_filter(self):
        """Test simulate scan endpoint and ticket_type filter query param."""
        event = Event.objects.create(
            name="AI Forum",
            event_type="Conference",
            start_at=self.now + timedelta(days=5),
            end_at=self.now + timedelta(days=6),
            expected_attendees=80,
            budget=15000,
            venue=self.venue_hall
        )
        att1 = Attendee.objects.create(name="Sam Alt", email="sam@test.com", event=event, ticket_type="VIP Pass", status="Confirmed", check_in_status="Confirmed")
        att2 = Attendee.objects.create(name="Lisa Su", email="lisa@test.com", event=event, ticket_type="General Admission", status="Confirmed", check_in_status="Confirmed")

        # Test ticket_type filter
        vip_res = self.client.get('/api/attendance/?ticket_type=VIP Pass')
        self.assertEqual(vip_res.status_code, status.HTTP_200_OK)
        self.assertTrue(all(a['ticket_type'] == 'VIP Pass' for a in vip_res.data))

        # Test simulate scan
        sim_res = self.client.post('/api/attendance/simulate-scan/', {'location': 'VIP Gate'}, format='json')
        self.assertEqual(sim_res.status_code, status.HTTP_200_OK)
        self.assertIn('Live scan registered', sim_res.data['message'])
        scanned_id = sim_res.data['attendee']['id']
        scanned_att = Attendee.objects.get(id=scanned_id)
        self.assertEqual(scanned_att.check_in_status, 'Checked In')
        self.assertEqual(scanned_att.check_in_location, 'VIP Gate')

    def test_day1_attendee_registration_flow(self):
        """Test Day 1 Attendee Registration requirements: validation, creation, duplicate prevention."""
        event1 = Event.objects.create(
            name="Cloud Summit 2026",
            event_type="Conference",
            start_at=self.now + timedelta(days=5),
            end_at=self.now + timedelta(days=6),
            expected_attendees=500,
            budget=50000,
            venue=self.venue_auditorium
        )
        event2 = Event.objects.create(
            name="DevOps Meetup 2026",
            event_type="Business",
            start_at=self.now + timedelta(days=7),
            end_at=self.now + timedelta(days=8),
            expected_attendees=200,
            budget=20000,
            venue=self.venue_hall
        )

        # 1. Valid registration
        valid_payload = {
            "full_name": "Sai Kumar",
            "email": "sai@example.com",
            "phone": "9876543210",
            "event": event1.id,
            "category": "General"
        }
        res = self.client.post('/api/attendees/', valid_payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIn("message", res.data)
        self.assertEqual(res.data["message"], "Attendee registered successfully.")
        self.assertEqual(res.data["attendee"]["full_name"], "Sai Kumar")
        self.assertEqual(res.data["attendee"]["email"], "sai@example.com")
        self.assertEqual(res.data["attendee"]["category"], "General")

        # 2. Duplicate registration attempt for SAME event with same email (case-insensitive)
        dup_payload = {
            "full_name": "Sai Kumar",
            "email": "SAI@EXAMPLE.COM ",
            "phone": "+91 9876543210",
            "event": event1.id,
            "category": "VIP"
        }
        dup_res = self.client.post('/api/attendees/', dup_payload, format='json')
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        dup_error_msg = str(dup_res.data)
        self.assertIn("You are already registered for this event with this email address.", dup_error_msg)

        # 3. Same email for a DIFFERENT event (allowed)
        diff_event_payload = {
            "full_name": "Sai Kumar",
            "email": "sai@example.com",
            "phone": "9876543210",
            "event": event2.id,
            "category": "Speaker"
        }
        diff_res = self.client.post('/api/attendees/', diff_event_payload, format='json')
        self.assertEqual(diff_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(diff_res.data["attendee"]["category"], "Speaker")

        # 4. Empty full_name validation
        empty_name_res = self.client.post('/api/attendees/', {
            "full_name": "   ",
            "email": "test@test.com",
            "phone": "9876543210",
            "event": event1.id,
            "category": "General"
        }, format='json')
        self.assertEqual(empty_name_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 5. Invalid email validation
        inv_email_res = self.client.post('/api/attendees/', {
            "full_name": "Test User",
            "email": "not-an-email",
            "phone": "9876543210",
            "event": event1.id,
            "category": "General"
        }, format='json')
        self.assertEqual(inv_email_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 6. Invalid phone validation (e.g. 5 digits)
        inv_phone_res = self.client.post('/api/attendees/', {
            "full_name": "Test User",
            "email": "test2@test.com",
            "phone": "12345",
            "event": event1.id,
            "category": "General"
        }, format='json')
        self.assertEqual(inv_phone_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 7. Invalid category validation
        inv_cat_res = self.client.post('/api/attendees/', {
            "full_name": "Test User",
            "email": "test3@test.com",
            "phone": "9876543210",
            "event": event1.id,
            "category": "InvalidCategory"
        }, format='json')
        self.assertEqual(inv_cat_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_day2_digital_ticket_lifecycle(self):
        """Test Day 2 digital ticket generation, verification, check-in, and cancellation."""
        from planner.models import Ticket
        event = Event.objects.create(
            name="Day 2 Tech Summit",
            event_type="Conference",
            start_at=self.now + timedelta(days=2),
            end_at=self.now + timedelta(days=3),
            expected_attendees=100,
            budget=25000.00,
            status="Scheduled"
        )

        # 1. Register attendee and auto-generate ticket
        reg_res = self.client.post('/api/attendees/', {
            "full_name": "Deepika Padukone",
            "email": "deepika.ticket@example.com",
            "phone": "9876543210",
            "event": event.id,
            "category": "VIP",
            "status": "Confirmed"
        }, format='json')
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertIn('ticket_id', reg_res.data)
        ticket_id = reg_res.data['ticket_id']
        self.assertTrue(ticket_id.startswith('EVT'))

        # 2. Check ticket exists in DB
        ticket = Ticket.objects.filter(ticket_id=ticket_id).first()
        self.assertIsNotNone(ticket)
        self.assertEqual(ticket.status, 'VALID')

        # 3. Verify ticket
        v_res = self.client.post('/api/tickets/verify/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(v_res.status_code, status.HTTP_200_OK)
        self.assertTrue(v_res.data['valid'])
        self.assertEqual(v_res.data['status'], 'VALID')

        # 4. Check in ticket
        cin_res = self.client.post('/api/tickets/check-in/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(cin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cin_res.data['status'], 'USED')

        # 5. Duplicate check in rejected
        dup_cin = self.client.post('/api/tickets/check-in/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(dup_cin.status_code, status.HTTP_400_BAD_REQUEST)

        # 6. Re-verify used ticket
        re_v = self.client.post('/api/tickets/verify/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(re_v.status_code, status.HTTP_200_OK)
        self.assertFalse(re_v.data['valid'])
        self.assertEqual(re_v.data['status'], 'USED')

    # =========================================================================
    # TASK 6: INTEGRATION TEST SUITE (13 SPECIFIC TEST CASES)
    # =========================================================================

    def test_task6_test_01_valid_registration(self):
        """TEST 1: Valid Registration -> Attendee registered successfully and ticket generated."""
        event = Event.objects.create(
            name="Milestone 2 AI Conclave",
            event_type="Conference",
            start_at=self.now + timedelta(days=5),
            end_at=self.now + timedelta(days=6),
            expected_attendees=200,
            budget=50000.00,
            venue=self.venue_auditorium,
            status="Scheduled"
        )
        payload = {
            "full_name": "Aarav Sharma",
            "email": "aarav.sharma@example.com",
            "phone": "+91 9876543210",
            "event": event.id,
            "category": "VIP",
            "status": "Confirmed"
        }
        res = self.client.post('/api/attendees/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIn('ticket_id', res.data)
        ticket_id = res.data['ticket_id']
        self.assertTrue(ticket_id.startswith('EVT'))

        # Verify DB records in MySQL
        attendee = Attendee.objects.filter(email="aarav.sharma@example.com", event=event).first()
        self.assertIsNotNone(attendee)
        self.assertEqual(attendee.name, "Aarav Sharma")
        ticket = Ticket.objects.filter(attendee=attendee).first()
        self.assertIsNotNone(ticket)
        self.assertEqual(ticket.ticket_id, ticket_id)
        self.assertEqual(ticket.status, 'VALID')
        self.assertTrue(len(ticket.qr_token) > 0)

    def test_task6_test_02_duplicate_registration(self):
        """TEST 2: Duplicate Registration -> Registration rejected with a clear message."""
        event = Event.objects.create(
            name="Cloud Expo 2026",
            event_type="Conference",
            start_at=self.now + timedelta(days=7),
            end_at=self.now + timedelta(days=8),
            expected_attendees=150,
            budget=30000.00,
            status="Scheduled"
        )
        payload = {
            "full_name": "Bhavya Rao",
            "email": "bhavya.rao@example.com",
            "phone": "9876543210",
            "event": event.id,
            "category": "General",
        }
        res1 = self.client.post('/api/attendees/', payload, format='json')
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        # Duplicate attempt with same email for same event
        res2 = self.client.post('/api/attendees/', payload, format='json')
        self.assertEqual(res2.status_code, status.HTTP_400_BAD_REQUEST)
        error_text = str(res2.data).lower()
        self.assertIn("already registered", error_text)

    def test_task6_test_03_invalid_email(self):
        """TEST 3: Invalid Email -> Validation error displayed."""
        event = Event.objects.create(
            name="Robotics Summit",
            event_type="Workshop",
            start_at=self.now + timedelta(days=9),
            end_at=self.now + timedelta(days=10),
            expected_attendees=80,
            status="Scheduled"
        )
        payload = {
            "full_name": "Chirag Gupta",
            "email": "chirag-not-an-email",
            "phone": "9876543210",
            "event": event.id,
            "category": "Speaker"
        }
        res = self.client.post('/api/attendees/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", res.data)

    def test_task6_test_04_empty_required_fields(self):
        """TEST 4: Empty Required Fields -> Form submission prevented with validation messages."""
        res = self.client.post('/api/attendees/', {}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        # Verify required field errors returned
        self.assertTrue(any(k in res.data for k in ['name', 'full_name', 'email', 'event', 'category']))

    def test_task6_test_05_valid_qr_verification(self):
        """TEST 5: Valid QR Verification -> Ticket verified successfully."""
        event = Event.objects.create(
            name="Data Science Workshop",
            event_type="Workshop",
            start_at=self.now + timedelta(days=4),
            end_at=self.now + timedelta(days=5),
            expected_attendees=50,
            status="Scheduled"
        )
        reg = self.client.post('/api/attendees/', {
            "full_name": "Divya Nair",
            "email": "divya.nair@example.com",
            "phone": "9876543210",
            "event": event.id,
            "category": "VIP"
        }, format='json')
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        qr_token = reg.data['ticket']['qr_token']
        ticket_id = reg.data['ticket_id']

        # Verify via QR Token
        verify_res = self.client.post('/api/tickets/verify/', {"qr_token": qr_token}, format='json')
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_res.data['valid'])
        self.assertEqual(verify_res.data['ticket_id'], ticket_id)
        self.assertEqual(verify_res.data['status'], 'VALID')

    def test_task6_test_06_invalid_ticket(self):
        """TEST 6: Invalid Ticket -> Verification rejected."""
        res = self.client.post('/api/tickets/verify/', {"ticket_id": "EVT999999"}, format='json')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(res.data.get('valid', True))
        self.assertEqual(res.data.get('status'), 'INVALID')

    def test_task6_test_07_successful_check_in(self):
        """TEST 7: Successful Check-in -> Attendance saved and ticket status updated to USED."""
        event = Event.objects.create(
            name="Fullstack DevFest",
            event_type="Conference",
            start_at=self.now + timedelta(days=1),
            end_at=self.now + timedelta(days=2),
            expected_attendees=120,
            status="Scheduled"
        )
        reg = self.client.post('/api/attendees/', {
            "full_name": "Esha Sen",
            "email": "esha.sen@example.com",
            "phone": "9876543210",
            "event": event.id,
            "category": "Guest"
        }, format='json')
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        ticket_id = reg.data['ticket_id']

        # Check-in
        cin_res = self.client.post('/api/tickets/check-in/', {
            "ticket_id": ticket_id,
            "location": "Main Auditorium Gate 1"
        }, format='json')
        self.assertEqual(cin_res.status_code, status.HTTP_200_OK)
        self.assertEqual(cin_res.data['status'], 'USED')

        # Verify DB records
        ticket = Ticket.objects.get(ticket_id=ticket_id)
        self.assertEqual(ticket.status, 'USED')
        self.assertIsNotNone(ticket.verified_at)

        # Verify Attendance record in MySQL
        attendance = Attendance.objects.filter(ticket=ticket, status='PRESENT').first()
        self.assertIsNotNone(attendance)
        self.assertEqual(attendance.attendee.email, "esha.sen@example.com")
        self.assertEqual(attendance.event, event)

    def test_task6_test_08_duplicate_check_in(self):
        """TEST 8: Duplicate Check-in -> Second check-in rejected."""
        event = Event.objects.create(
            name="Cybersecurity Conclave",
            event_type="Conference",
            start_at=self.now + timedelta(days=2),
            end_at=self.now + timedelta(days=3),
            expected_attendees=100,
            status="Scheduled"
        )
        reg = self.client.post('/api/attendees/', {
            "full_name": "Farhan Akhtar",
            "email": "farhan.a@example.com",
            "phone": "9876543210",
            "event": event.id,
            "category": "Speaker"
        }, format='json')
        ticket_id = reg.data['ticket_id']

        # 1st Check-in: Success
        cin1 = self.client.post('/api/tickets/check-in/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(cin1.status_code, status.HTTP_200_OK)

        # 2nd Check-in: Rejected
        cin2 = self.client.post('/api/tickets/check-in/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(cin2.status_code, status.HTTP_400_BAD_REQUEST)
        error_msg = str(cin2.data).lower()
        self.assertTrue("already" in error_msg or "used" in error_msg)

    def test_task6_test_09_cancelled_registration(self):
        """TEST 9: Cancelled Registration -> Cancelled attendee cannot check in."""
        event = Event.objects.create(
            name="Blockchain Summit",
            event_type="Conference",
            start_at=self.now + timedelta(days=3),
            end_at=self.now + timedelta(days=4),
            expected_attendees=90,
            status="Scheduled"
        )
        reg = self.client.post('/api/attendees/', {
            "full_name": "Gaurav Kapoor",
            "email": "gaurav.k@example.com",
            "phone": "9876543210",
            "event": event.id,
            "category": "General"
        }, format='json')
        ticket_id = reg.data['ticket_id']
        attendee_id = reg.data['attendee']['id']

        # Cancel attendee registration
        cancel_res = self.client.post(f'/api/attendees/{attendee_id}/cancel/', format='json')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)

        # Attempt check-in with cancelled ticket/registration
        cin = self.client.post('/api/tickets/check-in/', {"ticket_id": ticket_id}, format='json')
        self.assertEqual(cin.status_code, status.HTTP_400_BAD_REQUEST)
        msg = str(cin.data).lower()
        self.assertIn("cancelled", msg)

    def test_task6_test_10_vendor_registration(self):
        """TEST 10: Vendor Registration -> Vendor details saved successfully."""
        payload = {
            "vendor_name": "Harish Patel",
            "company_name": "Apex Sound & Lighting",
            "email": "harish@apexsound.com",
            "phone": "+91 9876543210",
            "address": "45 Industrial Area, Phase 2",
            "service_category": "Sound System",
            "service_description": "Pro audio line arrays and digital staging",
            "service_location": "Hyderabad",
            "approval_status": "Approved",
            "contract_start_date": self.now.date().isoformat(),
            "contract_end_date": (self.now.date() + timedelta(days=120)).isoformat(),
            "contract_amount": "25000.00"
        }
        res = self.client.post('/api/vendors/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        vendor_id = res.data['id']

        # Verify DB in MySQL
        vendor = Vendor.objects.filter(id=vendor_id).first()
        self.assertIsNotNone(vendor)
        self.assertEqual(vendor.company_name, "Apex Sound & Lighting")
        self.assertEqual(vendor.service_category, "Sound System")
        self.assertEqual(vendor.approval_status, "Approved")

    def test_task6_test_11_vendor_assignment(self):
        """TEST 11: Vendor Assignment -> Approved vendor assigned to the selected event."""
        vendor = Vendor.objects.create(
            vendor_name="Isha Photography",
            company_name="LensCraft Media",
            email="lenscraft@example.com",
            phone="9876543210",
            service_category="Photography",
            approval_status="Approved",
            status="Active"
        )
        event = Event.objects.create(
            name="Annual Convocation 2026",
            event_type="Education",
            start_at=self.now + timedelta(days=10),
            end_at=self.now + timedelta(days=11),
            expected_attendees=400,
            status="Scheduled"
        )
        payload = {
            "vendor": vendor.id,
            "event": event.id,
            "service_category": "Photography",
            "assignment_date": self.now.date().isoformat(),
            "service_start_date": self.now.date().isoformat(),
            "service_end_date": (self.now.date() + timedelta(days=1)).isoformat(),
            "agreed_amount": "18000.00",
            "assignment_status": "Confirmed"
        }
        res = self.client.post('/api/vendor-assignments/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

        # Verify assignment in MySQL
        assignment = VendorAssignment.objects.filter(vendor=vendor, event=event).first()
        self.assertIsNotNone(assignment)
        self.assertEqual(assignment.service_category, "Photography")
        self.assertEqual(assignment.assignment_status, "Confirmed")

    def test_task6_test_12_invalid_vendor_assignment(self):
        """TEST 12: Invalid Vendor Assignment -> Assignment rejected with an appropriate message."""
        unapproved_vendor = Vendor.objects.create(
            vendor_name="Jatin Catering",
            company_name="QuickBite Caterers",
            email="quickbite@example.com",
            phone="9876543210",
            service_category="Catering",
            approval_status="Rejected",
            status="Inactive"
        )
        event = Event.objects.create(
            name="Cultural Gala 2026",
            event_type="Cultural Fest",
            start_at=self.now + timedelta(days=12),
            end_at=self.now + timedelta(days=13),
            expected_attendees=300,
            status="Scheduled"
        )
        payload = {
            "vendor": unapproved_vendor.id,
            "event": event.id,
            "service_category": "Catering",
            "service_start_date": self.now.date().isoformat(),
            "service_end_date": (self.now.date() + timedelta(days=1)).isoformat(),
            "agreed_amount": "15000.00"
        }
        res = self.client.post('/api/vendor-assignments/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        error_msg = str(res.data).lower()
        self.assertTrue("approved" in error_msg or "rejected" in error_msg)

    def test_task6_test_13_dashboard_statistics(self):
        """TEST 13: Dashboard Statistics -> Dashboard statistics reflect the actual database records."""
        res = self.client.get('/api/dashboard/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total_events'], Event.objects.count())
        self.assertEqual(res.data['total_venues'], Venue.objects.count())
        self.assertEqual(res.data['total_resources'], Resource.objects.count())
        self.assertEqual(res.data['total_attendees'], Attendee.objects.count())
        self.assertEqual(res.data['total_vendors'], Vendor.objects.count())
        self.assertEqual(res.data['total_tickets'], Ticket.objects.count())
        self.assertIn('upcoming_events', res.data)
        self.assertIn('system_status', res.data)


