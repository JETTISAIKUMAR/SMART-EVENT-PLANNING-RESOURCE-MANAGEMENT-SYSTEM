import os
import django
import datetime
from django.utils import timezone
from datetime import timedelta

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
django.setup()

from planner.models import Event, Attendee, Venue

def seed():
    # Ensure representative venue and events exist
    venue = Venue.objects.first()
    if not venue:
        venue = Venue.objects.create(
            name="Grand Ballroom",
            location="Building A, Floor 2",
            capacity=2500,
            cost_per_day=5000,
            availability_status="Available"
        )

    now = timezone.now()
    e1, _ = Event.objects.get_or_create(
        name="Tech Conference 2025",
        defaults={
            'event_type': 'Conference',
            'description': 'Annual tech summit and innovation showcase',
            'start_at': now + timedelta(days=20),
            'end_at': now + timedelta(days=22),
            'expected_attendees': 1000,
            'budget': 50000,
            'venue': venue,
            'status': 'Scheduled'
        }
    )

    e2, _ = Event.objects.get_or_create(
        name="Product Launch",
        defaults={
            'event_type': 'Exhibition',
            'description': 'Next-gen enterprise software launch',
            'start_at': now + timedelta(days=25),
            'end_at': now + timedelta(days=26),
            'expected_attendees': 300,
            'budget': 20000,
            'venue': venue,
            'status': 'Scheduled'
        }
    )

    e3, _ = Event.objects.get_or_create(
        name="Workshop A",
        defaults={
            'event_type': 'Workshop',
            'description': 'Hands-on AI and cloud architecture workshop',
            'start_at': now + timedelta(days=15),
            'end_at': now + timedelta(days=16),
            'expected_attendees': 100,
            'budget': 10000,
            'venue': venue,
            'status': 'Scheduled'
        }
    )

    e4, _ = Event.objects.get_or_create(
        name="Charity Gala",
        defaults={
            'event_type': 'Gala',
            'description': 'Annual charity gala and networking evening',
            'start_at': now + timedelta(days=30),
            'end_at': now + timedelta(days=31),
            'expected_attendees': 250,
            'budget': 35000,
            'venue': venue,
            'status': 'Scheduled'
        }
    )

    # Clean existing attendees to reset clean serial numbering 1 to 1280
    print("Clearing old attendees...")
    Attendee.objects.all().delete()

    # The 5 primary reference attendees matching the screenshot exactly:
    reference_attendees = [
        {
            'name': 'Sarah Jenkins',
            'email': 'sarah.j@example.com',
            'event': e1,
            'ticket_type': 'VIP Pass',
            'status': 'Confirmed',
            'check_in_status': 'Checked In',
            'check_in_location': 'VIP Reception Lounge',
            'date': datetime.datetime(2025, 5, 12, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': now - timedelta(minutes=25),
            'ticket_number': 'ES-ATT-1001',
        },
        {
            'name': 'Marcus Chen',
            'email': 'm.chen@innovate.io',
            'event': e2,
            'ticket_type': 'General Admission',
            'status': 'Confirmed',
            'check_in_status': 'Confirmed',
            'check_in_location': '',
            'date': datetime.datetime(2025, 5, 14, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': None,
            'ticket_number': 'ES-ATT-1002',
        },
        {
            'name': 'Dr. Elena Rostova',
            'email': 'elena.rostova@ai-summit.org',
            'event': e1,
            'ticket_type': 'Keynote Speaker',
            'status': 'Confirmed',
            'check_in_status': 'Checked In',
            'check_in_location': 'Main Auditorium Stage',
            'date': datetime.datetime(2025, 4, 28, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': now - timedelta(minutes=40),
            'ticket_number': 'ES-ATT-1003',
        },
        {
            'name': 'Rahul Sharma',
            'email': 'rahul.sharma@techcloud.net',
            'event': e3,
            'ticket_type': 'Early Bird',
            'status': 'Pending',
            'check_in_status': 'Pending',
            'check_in_location': '',
            'date': datetime.datetime(2025, 5, 3, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': None,
            'ticket_number': 'ES-ATT-1004',
        },
        {
            'name': 'Emily Watson',
            'email': 'emily.watson@globalcharity.org',
            'event': e4,
            'ticket_type': 'VIP Pass',
            'status': 'Confirmed',
            'check_in_status': 'Checked In',
            'check_in_location': 'Main Gate Entrance',
            'date': datetime.datetime(2025, 5, 15, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': now - timedelta(minutes=18),
            'ticket_number': 'ES-ATT-1005',
        },
    ]

    # Two recent scan attendees (Alex Morgan & Sofia Rodriguez)
    recent_scan_attendees = [
        {
            'name': 'Alex Morgan',
            'email': 'alex.morgan@techcorp.com',
            'event': e1,
            'ticket_type': 'General Admission',
            'status': 'Confirmed',
            'check_in_status': 'Checked In',
            'check_in_location': 'Main Auditorium Gate 1',
            'date': datetime.datetime(2025, 5, 10, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': now - timedelta(minutes=2),
            'ticket_number': 'ES-ATT-1006',
        },
        {
            'name': 'Sofia Rodriguez',
            'email': 'sofia.rodriguez@innovate.io',
            'event': e1,
            'ticket_type': 'VIP Pass',
            'status': 'Confirmed',
            'check_in_status': 'Checked In',
            'check_in_location': 'VIP Reception Lounge',
            'date': datetime.datetime(2025, 5, 8, 10, 0, 0, tzinfo=datetime.timezone.utc),
            'checked_in_at': now - timedelta(minutes=8),
            'ticket_number': 'ES-ATT-1007',
        },
    ]

    bulk_list = []
    # Add top 5 reference
    for item in reference_attendees:
        bulk_list.append(Attendee(
            name=item['name'],
            email=item['email'],
            event=item['event'],
            ticket_type=item['ticket_type'],
            status=item['status'],
            check_in_status=item['check_in_status'],
            check_in_location=item['check_in_location'],
            checked_in_at=item['checked_in_at'],
            ticket_number=item['ticket_number'],
            created_at=item['date'],
        ))

    # Add 2 recent scans
    for item in recent_scan_attendees:
        bulk_list.append(Attendee(
            name=item['name'],
            email=item['email'],
            event=item['event'],
            ticket_type=item['ticket_type'],
            status=item['status'],
            check_in_status=item['check_in_status'],
            check_in_location=item['check_in_location'],
            checked_in_at=item['checked_in_at'],
            ticket_number=item['ticket_number'],
            created_at=item['date'],
        ))

    # Target metrics matching screenshot:
    # Total: 1,280
    # Confirmed: 1,120
    # Checked-In: 845
    # VIP / Speakers: 64 (59 Checked In, 5 Confirmed)
    # General Admission: 890 (680 Checked In, 210 Confirmed)
    # Current counts so far from 7 attendees:
    # - GA: Marcus Chen (Confirmed), Alex Morgan (Checked In) -> 1 checked in, 1 confirmed
    # - VIP/Speaker: Sarah Jenkins (Checked In), Dr. Elena Rostova (Checked In), Emily Watson (Checked In), Sofia Rodriguez (Checked In) -> 4 checked in, 0 confirmed
    # - Early Bird: Rahul Sharma (Pending) -> 1 pending
    # Total confirmed from ref+recent = 6 (all except Rahul)
    # Total checked in from ref+recent = 5

    ga_needed_checked_in = 680 - 1  # 679
    ga_needed_confirmed = 210 - 1   # 209
    vip_needed_checked_in = 59 - 4  # 55
    vip_needed_confirmed = 5 - 0    # 5

    # Remainder attendees = 1280 - 7 - (679 + 209 + 55 + 5) = 325 attendees
    # Remainder checked in needed = 845 - 5 - 679 - 55 = 106 checked in
    # Total confirmed so far = 6 + 679 + 209 + 55 + 5 + 106 = 1,060 confirmed
    # Confirmed needed from remainder = 1,120 - 1,060 = 60 confirmed
    # Remainder pending = 325 - 106 - 60 = 159 pending

    idx_counter = 8
    # 1. Generate GA checked-in (679)
    for i in range(ga_needed_checked_in):
        bulk_list.append(Attendee(
            name=f"General Attendee {idx_counter}",
            email=f"ga.attendee{idx_counter}@eventsphere.org",
            event=e1 if i % 2 == 0 else e2,
            ticket_type="General Admission",
            status="Confirmed",
            check_in_status="Checked In",
            check_in_location="Main Gate",
            checked_in_at=now - timedelta(hours=(i % 12) + 1),
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 10, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    # 2. Generate GA confirmed (209)
    for i in range(ga_needed_confirmed):
        bulk_list.append(Attendee(
            name=f"General Attendee {idx_counter}",
            email=f"ga.attendee{idx_counter}@eventsphere.org",
            event=e1 if i % 2 == 0 else e2,
            ticket_type="General Admission",
            status="Confirmed",
            check_in_status="Confirmed",
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 10, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    # 3. Generate VIP checked in (55)
    for i in range(vip_needed_checked_in):
        t_type = "VIP Pass" if i % 3 != 0 else "Keynote Speaker"
        bulk_list.append(Attendee(
            name=f"VIP Guest {idx_counter}",
            email=f"vip.guest{idx_counter}@eventsphere.org",
            event=e1 if i % 2 == 0 else e4,
            ticket_type=t_type,
            status="Confirmed",
            check_in_status="Checked In",
            check_in_location="VIP Lounge",
            checked_in_at=now - timedelta(hours=(i % 8) + 1),
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 11, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    # 4. Generate VIP confirmed (5)
    for i in range(vip_needed_confirmed):
        bulk_list.append(Attendee(
            name=f"VIP Guest {idx_counter}",
            email=f"vip.guest{idx_counter}@eventsphere.org",
            event=e1 if i % 2 == 0 else e4,
            ticket_type="VIP Pass",
            status="Confirmed",
            check_in_status="Confirmed",
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 11, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    # 5. Generate remainder (325): 106 checked-in, 60 confirmed, 159 pending
    remainder_checked_in = 106
    remainder_confirmed = 60
    remainder_pending = 159

    for i in range(remainder_checked_in):
        bulk_list.append(Attendee(
            name=f"Delegate Attendee {idx_counter}",
            email=f"delegate{idx_counter}@eventsphere.org",
            event=e3 if i % 2 == 0 else e1,
            ticket_type="Early Bird",
            status="Confirmed",
            check_in_status="Checked In",
            check_in_location="East Wing Gate",
            checked_in_at=now - timedelta(hours=(i % 10) + 1),
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 9, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    for i in range(remainder_confirmed):
        bulk_list.append(Attendee(
            name=f"Delegate Attendee {idx_counter}",
            email=f"delegate{idx_counter}@eventsphere.org",
            event=e3 if i % 2 == 0 else e2,
            ticket_type="Early Bird",
            status="Confirmed",
            check_in_status="Confirmed",
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 9, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    for i in range(remainder_pending):
        bulk_list.append(Attendee(
            name=f"Pending Registrant {idx_counter}",
            email=f"pending{idx_counter}@eventsphere.org",
            event=e3 if i % 2 == 0 else e2,
            ticket_type="Early Bird",
            status="Pending",
            check_in_status="Pending",
            ticket_number=f"ES-ATT-{2000 + idx_counter}",
            created_at=datetime.datetime(2025, 5, 9, 10, 0, 0, tzinfo=datetime.timezone.utc),
        ))
        idx_counter += 1

    print(f"Bulk creating {len(bulk_list)} attendees in MySQL...")
    Attendee.objects.bulk_create(bulk_list, batch_size=500)

    # Set exact created_at timestamps for the reference attendees so they display the exact date strings
    ref_map = {
        'sarah.j@example.com': datetime.datetime(2025, 5, 12, 10, 0, 0, tzinfo=datetime.timezone.utc),
        'm.chen@innovate.io': datetime.datetime(2025, 5, 14, 10, 0, 0, tzinfo=datetime.timezone.utc),
        'elena.rostova@ai-summit.org': datetime.datetime(2025, 4, 28, 10, 0, 0, tzinfo=datetime.timezone.utc),
        'rahul.sharma@techcloud.net': datetime.datetime(2025, 5, 3, 10, 0, 0, tzinfo=datetime.timezone.utc),
        'emily.watson@globalcharity.org': datetime.datetime(2025, 5, 15, 10, 0, 0, tzinfo=datetime.timezone.utc),
        'alex.morgan@techcorp.com': datetime.datetime(2025, 5, 10, 10, 0, 0, tzinfo=datetime.timezone.utc),
        'sofia.rodriguez@innovate.io': datetime.datetime(2025, 5, 8, 10, 0, 0, tzinfo=datetime.timezone.utc),
    }

    for email, dt in ref_map.items():
        Attendee.objects.filter(email=email).update(created_at=dt)

    total = Attendee.objects.count()
    confirmed = Attendee.objects.filter(check_in_status='Confirmed').count()
    checked_in = Attendee.objects.filter(check_in_status='Checked In').count()
    vip = Attendee.objects.filter(ticket_type__in=['VIP Pass', 'Keynote Speaker', 'VIP', 'Speaker']).count()
    ga = Attendee.objects.filter(ticket_type='General Admission')
    ga_total = ga.count()
    ga_checked = ga.filter(check_in_status='Checked In').count()
    vip_qs = Attendee.objects.filter(ticket_type__in=['VIP Pass', 'Keynote Speaker', 'VIP', 'Speaker'])
    vip_total = vip_qs.count()
    vip_checked = vip_qs.filter(check_in_status='Checked In').count()

    print(f"\n================ SEED COMPLETE ================")
    print(f"Total Attendees: {total} (Target: 1,280)")
    print(f"Confirmed: {confirmed} (Target: 1,120)")
    print(f"Checked-In: {checked_in} (Target: 845)")
    print(f"VIP / Speakers: {vip} (Target: 64)")
    print(f"General Admission: {ga_checked}/{ga_total} ({round(ga_checked*100/ga_total)}% - Target: 76% (680/890))")
    print(f"VIP & Speakers: {vip_checked}/{vip_total} ({round(vip_checked*100/vip_total)}% - Target: 92% (59/64))")
    print(f"================================================\n")

if __name__ == '__main__':
    seed()
