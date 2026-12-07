import os
import django
import sys
import unittest
from datetime import timedelta
from django.utils import timezone

# Setup django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
django.setup()

from rest_framework.test import APIClient
from rest_framework import status
from planner.models import Venue, Event, Attendee, Ticket, Attendance

class Day3AttendanceScenariosTestCase(unittest.TestCase):
    def setUp(self):
        self.client = APIClient()
        # Clean up any previous test instances
        Attendance.objects.all().delete()
        Ticket.objects.all().delete()
        Attendee.objects.all().delete()
        Event.objects.all().delete()
        Venue.objects.all().delete()

        self.venue = Venue.objects.create(
            name="Grand Convention Center",
            location="Building 4, Tech City",
            capacity=1000,
            cost_per_day=5000.0,
            availability_status="Available"
        )
        self.event1 = Event.objects.create(
            name="Tech Conference 2026",
            event_type="Conference",
            start_at=timezone.now() + timedelta(days=2),
            end_at=timezone.now() + timedelta(days=3),
            expected_attendees=500,
            budget=50000.0,
            venue=self.venue,
            status="Scheduled"
        )
        self.event2 = Event.objects.create(
            name="AI Workshop 2026",
            event_type="Workshop",
            start_at=timezone.now() + timedelta(days=5),
            end_at=timezone.now() + timedelta(days=6),
            expected_attendees=100,
            budget=15000.0,
            venue=self.venue,
            status="Scheduled"
        )

    def test_all_16_day3_scenarios(self):
        print("\n=== STARTING DAY 3 ATTENDANCE SCENARIOS TEST ===")

        # 1. Register Attendees for Event 1
        reg_res1 = self.client.post('/api/attendees/', {
            'full_name': 'Sai Kumar',
            'email': 'sai.kumar@example.com',
            'phone': '9876543210',
            'event': self.event1.id,
            'category': 'General',
        }, format='json')
        self.assertEqual(reg_res1.status_code, status.HTTP_201_CREATED)
        sai_ticket_id = reg_res1.data['ticket_id']
        sai_id = reg_res1.data['attendee']['id']
        sai_qr_token = reg_res1.data['ticket']['qr_token']
        print(f"Scenario 1 & 2 Prep: Registered Sai Kumar with Ticket ID {sai_ticket_id}")

        reg_res2 = self.client.post('/api/attendees/', {
            'full_name': 'Rahul Sharma',
            'email': 'rahul.sharma@example.com',
            'phone': '9876543211',
            'event': self.event1.id,
            'category': 'VIP',
        }, format='json')
        self.assertEqual(reg_res2.status_code, status.HTTP_201_CREATED)
        rahul_ticket_id = reg_res2.data['ticket_id']
        rahul_id = reg_res2.data['attendee']['id']

        reg_res3 = self.client.post('/api/attendees/', {
            'full_name': 'Priya Patel',
            'email': 'priya.patel@example.com',
            'phone': '9876543212',
            'event': self.event1.id,
            'category': 'Speaker',
        }, format='json')
        self.assertEqual(reg_res3.status_code, status.HTTP_201_CREATED)
        priya_ticket_id = reg_res3.data['ticket_id']
        priya_id = reg_res3.data['attendee']['id']

        # SCENARIO 1: Verify using QR Code Token
        verify_qr_res = self.client.post('/api/attendance/check-in/', {
            'ticket_id': sai_qr_token
        }, format='json')
        self.assertEqual(verify_qr_res.status_code, status.HTTP_200_OK)
        self.assertEqual(verify_qr_res.data['status'], 'VALID')
        self.assertEqual(verify_qr_res.data['attendee']['name'], 'Sai Kumar')
        self.assertEqual(verify_qr_res.data['attendee']['ticket_id'], sai_ticket_id)
        print("Scenario 1 PASSED: QR token successfully verified without pre-marking check-in.")

        # SCENARIO 2: Enter a valid ticket ID manually (EVTxxxx)
        verify_manual_res = self.client.post('/api/attendance/check-in/', {
            'ticket_id': sai_ticket_id
        }, format='json')
        self.assertEqual(verify_manual_res.status_code, status.HTTP_200_OK)
        self.assertEqual(verify_manual_res.data['status'], 'VALID')
        self.assertEqual(verify_manual_res.data['attendee']['event_name'], 'Tech Conference 2026')
        print("Scenario 2 PASSED: Manual Ticket ID verification returned attendee info card.")

        # SCENARIO 3: Confirm attendance is not yet created in DB
        self.assertFalse(Attendance.objects.filter(attendee_id=sai_id, status='PRESENT').exists())
        print("Scenario 3 PASSED: DB attendance not created before confirmation.")

        # SCENARIO 4 & 5: Confirm Check-in
        confirm_res = self.client.post('/api/attendance/confirm-check-in/', {
            'ticket_id': sai_ticket_id,
            'location': 'Gate 1 - East Wing'
        }, format='json')
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)
        self.assertIn("Attendance marked successfully", confirm_res.data['message'])

        # Check MySQL database state
        att_record = Attendance.objects.get(attendee_id=sai_id, event=self.event1)
        self.assertEqual(att_record.status, 'PRESENT')
        self.assertEqual(att_record.check_in_location, 'Gate 1 - East Wing')

        # Check Ticket updated to USED
        sai_ticket = Ticket.objects.get(ticket_id=sai_ticket_id)
        self.assertEqual(sai_ticket.status, 'USED')
        self.assertIsNotNone(sai_ticket.verified_at)

        # Check Attendee check_in_status updated to Checked In
        sai_att = Attendee.objects.get(id=sai_id)
        self.assertEqual(sai_att.check_in_status, 'Checked In')
        print("Scenario 4 & 5 PASSED: Attendance record stored in MySQL, ticket set to USED.")

        # SCENARIO 6: Duplicate Check-in Prevention
        dup_verify_res = self.client.post('/api/attendance/check-in/', {
            'ticket_id': sai_ticket_id
        }, format='json')
        self.assertEqual(dup_verify_res.status_code, status.HTTP_200_OK)
        self.assertEqual(dup_verify_res.data['status'], 'ALREADY_CHECKED_IN')
        self.assertTrue(dup_verify_res.data['already_checked_in'])
        self.assertIn("Already Checked In", dup_verify_res.data['message'])
        self.assertIn("Gate 1 - East Wing", dup_verify_res.data['check_in_location'])

        dup_confirm_res = self.client.post('/api/attendance/confirm-check-in/', {
            'ticket_id': sai_ticket_id
        }, format='json')
        self.assertEqual(dup_confirm_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(dup_confirm_res.data['already_checked_in'])
        print("Scenario 6 PASSED: Duplicate check-in rejected with Already Checked In warning.")

        # SCENARIO 7: Submit an invalid ticket ID
        invalid_res = self.client.post('/api/attendance/check-in/', {
            'ticket_id': 'EVT999999'
        }, format='json')
        self.assertEqual(invalid_res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(invalid_res.data['status'], 'INVALID')
        self.assertIn("Invalid Ticket", invalid_res.data['message'])
        print("Scenario 7 PASSED: Non-existent ticket ID returned 404 with Invalid Ticket card.")

        # SCENARIO 8: Cancel a ticket and test check-in rejection
        Ticket.objects.filter(ticket_id=rahul_ticket_id).update(status='CANCELLED')
        cancelled_ticket_res = self.client.post('/api/attendance/check-in/', {
            'ticket_id': rahul_ticket_id
        }, format='json')
        self.assertEqual(cancelled_ticket_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(cancelled_ticket_res.data['status'], 'TICKET_CANCELLED')
        self.assertIn("Cancelled Ticket", cancelled_ticket_res.data['message'])
        print("Scenario 8 PASSED: Ticket with CANCELLED status rejected.")

        # SCENARIO 9: Cancel Attendee Registration endpoint (POST /api/attendees/{id}/cancel/)
        cancel_reg_res = self.client.post(f'/api/attendees/{priya_id}/cancel/')
        self.assertEqual(cancel_reg_res.status_code, status.HTTP_200_OK)
        self.assertIn("Registration cancelled successfully", cancel_reg_res.data['message'])

        priya_att = Attendee.objects.get(id=priya_id)
        self.assertEqual(priya_att.status, 'Cancelled')
        priya_ticket = Ticket.objects.get(ticket_id=priya_ticket_id)
        self.assertEqual(priya_ticket.status, 'CANCELLED')
        print("Scenario 9 PASSED: Attendee registration cancelled and ticket updated to CANCELLED.")

        # SCENARIO 10: Cancelled Registration check-in rejection
        cancelled_reg_checkin = self.client.post('/api/attendance/check-in/', {
            'ticket_id': priya_ticket_id
        }, format='json')
        self.assertEqual(cancelled_reg_checkin.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(cancelled_reg_checkin.data['status'], 'REGISTRATION_CANCELLED')
        self.assertIn("Registration Cancelled", cancelled_reg_checkin.data['message'])
        print("Scenario 10 PASSED: Registration Cancelled error returned on check-in.")

        # SCENARIO 11: Controlled cancellation workflow for already checked-in attendee
        # Sai Kumar is already checked in. Attempting to cancel without force must be restricted.
        checked_in_cancel_fail = self.client.post(f'/api/attendees/{sai_id}/cancel/', {}, format='json')
        self.assertEqual(checked_in_cancel_fail.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(checked_in_cancel_fail.data['requires_confirmation'])
        self.assertTrue(checked_in_cancel_fail.data['already_checked_in'])
        print("Scenario 11 PASSED: Controlled cancellation prevents silent cancel of checked-in attendee.")

        # SCENARIO 12 & 13: Attendance Statistics Calculations
        # Total registered: 3 (Sai, Rahul, Priya)
        # Cancelled: 2 (Rahul cancelled ticket, Priya cancelled reg)
        # Active registered: 3 - 2 = 1 (Sai Kumar)
        # Present: 1 (Sai Kumar)
        # Absent: 1 - 1 = 0
        # Percentage: (1 / 1) * 100 = 100.0%
        stats_res = self.client.get('/api/attendance/statistics/')
        self.assertEqual(stats_res.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_res.data['total_registered'], 3)
        self.assertEqual(stats_res.data['total_cancelled'], 2)
        self.assertEqual(stats_res.data['active_registered'], 1)
        self.assertEqual(stats_res.data['total_present'], 1)
        self.assertEqual(stats_res.data['total_absent'], 0)
        self.assertEqual(stats_res.data['attendance_percentage'], 100.0)
        print("Scenario 12 & 13 PASSED: Statistics formulas correctly calculated from MySQL.")

        # SCENARIO 14: Event-wise filtering
        # Event 2 has no registrations yet
        stats_e2 = self.client.get(f'/api/attendance/statistics/?event={self.event2.id}')
        self.assertEqual(stats_e2.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_e2.data['total_registered'], 0)
        self.assertEqual(stats_e2.data['attendance_percentage'], 0.0)
        print("Scenario 14 PASSED: Event-wise filtering handles empty event without division error (0%).")

        # SCENARIO 15: Attendance list with Recent Attendance Records
        list_res = self.client.get('/api/attendance/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 3)
        statuses = [item['status'] for item in list_res.data]
        self.assertIn('PRESENT', statuses)
        self.assertIn('CANCELLED', statuses)
        print("Scenario 15 PASSED: GET /api/attendance/ returned dynamic list of records.")

        # SCENARIO 16: Attendance CSV Export
        export_res = self.client.get('/api/attendance/export/')
        self.assertEqual(export_res.status_code, status.HTTP_200_OK)
        self.assertIn('attachment; filename="eventsphere_attendance.csv"', export_res['Content-Disposition'])
        content = export_res.content.decode('utf-8')
        self.assertIn('Sai Kumar', content)
        print("Scenario 16 PASSED: CSV export generated successfully.")

        print("\n ALL 16 DAY 3 ATTENDANCE SCENARIOS PASSED WITH 100% SUCCESS!\n")

if __name__ == '__main__':
    unittest.main()
