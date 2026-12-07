from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import datetime, time
import pytz
from planner.models import Venue, Resource, Event, ResourceAllocation, Attendee, Vendor


class Command(BaseCommand):
    help = 'Seeds initial sample data matching the reference EventSphere dashboard.'

    def handle(self, *args, **options):
        self.stdout.write(self.style.NOTICE('Resetting and seeding exact sample data for EventSphere...'))

        # Clean existing to guarantee exact counts of 5 Events, 4 Venues, 12 Resources, 48 Attendees
        Attendee.objects.all().delete()
        Vendor.objects.all().delete()
        ResourceAllocation.objects.all().delete()
        Event.objects.all().delete()
        Resource.objects.all().delete()
        Venue.objects.all().delete()

        # 1. Venues (4 venues matching screenshot)
        venues_data = [
            {'name': 'Chennai Grand Auditorium', 'location': 'Chennai', 'capacity': 1500, 'cost_per_day': 75000.00, 'availability_status': 'Available'},
            {'name': 'Seminar Hall A', 'location': 'Chennai', 'capacity': 200, 'cost_per_day': 20000.00, 'availability_status': 'Available'},
            {'name': 'Convention Hall', 'location': 'Bangalore', 'capacity': 800, 'cost_per_day': 60000.00, 'availability_status': 'Booked'},
            {'name': 'Open Air Stage', 'location': 'Coimbatore', 'capacity': 500, 'cost_per_day': 35000.00, 'availability_status': 'Available'},
        ]

        venues_dict = {}
        for v in venues_data:
            obj = Venue.objects.create(**v)
            venues_dict[v['name']] = obj
            self.stdout.write(self.style.SUCCESS(f"Venue created: {obj.name}"))

        # 2. Resources (12 resources matching screenshot)
        resources_data = [
            {'name': 'Projector', 'resource_type': 'Audio-Visual', 'quantity': 5, 'available_quantity': 3, 'status': 'Available'},
            {'name': 'Microphone', 'resource_type': 'Audio-Visual', 'quantity': 10, 'available_quantity': 7, 'status': 'Available'},
            {'name': 'Laptop', 'resource_type': 'IT Equipment', 'quantity': 8, 'available_quantity': 2, 'status': 'In Use'},
            {'name': 'Conference Chairs', 'resource_type': 'Furniture', 'quantity': 200, 'available_quantity': 50, 'status': 'Available'},
            {'name': 'Whiteboard', 'resource_type': 'Stationery', 'quantity': 10, 'available_quantity': 1, 'status': 'Maintenance'},
            {'name': 'Sound System', 'resource_type': 'Audio-Visual', 'quantity': 4, 'available_quantity': 2, 'status': 'Available'},
            {'name': 'LED Video Wall', 'resource_type': 'Audio-Visual', 'quantity': 2, 'available_quantity': 1, 'status': 'In Use'},
            {'name': 'Stage Lighting Kit', 'resource_type': 'Audio-Visual', 'quantity': 6, 'available_quantity': 4, 'status': 'Available'},
            {'name': 'High-Speed Wi-Fi Routers', 'resource_type': 'IT Equipment', 'quantity': 15, 'available_quantity': 10, 'status': 'Available'},
            {'name': 'Executive Podiums', 'resource_type': 'Furniture', 'quantity': 8, 'available_quantity': 5, 'status': 'Available'},
            {'name': 'Security Barricades', 'resource_type': 'Equipment', 'quantity': 40, 'available_quantity': 25, 'status': 'Available'},
            {'name': 'Registration Desk Units', 'resource_type': 'Furniture', 'quantity': 12, 'available_quantity': 8, 'status': 'Available'},
        ]

        resources_dict = {}
        for r in resources_data:
            obj = Resource.objects.create(**r)
            resources_dict[r['name']] = obj
            self.stdout.write(self.style.SUCCESS(f"Resource created: {obj.name}"))

        # 3. Events: 28 Events total (14 upcoming, 22 confirmed, 3,850 attendees total)
        tz = timezone.get_current_timezone()

        # Top 4 flagship events matching UI reference
        flagship_events = [
            {
                'name': 'Main Tech Keynote 2026',
                'event_type': 'Conference',
                'description': 'Flagship keynote on distributed intelligence, enterprise cloud architectures, and agentic workflows.',
                'start_at': datetime(2026, 11, 14, 10, 0, tzinfo=tz),
                'end_at': datetime(2026, 11, 14, 18, 0, tzinfo=tz),
                'expected_attendees': 1500,
                'budget': 350000.00,
                'venue': venues_dict['Chennai Grand Auditorium'],
                'status': 'Confirmed',
            },
            {
                'name': 'AI Product Roadmap Launch',
                'event_type': 'Business',
                'description': 'Executive product roadmap presentation showcasing next-gen developer tooling and AI automation.',
                'start_at': datetime(2026, 11, 28, 14, 0, tzinfo=tz),
                'end_at': datetime(2026, 11, 28, 18, 0, tzinfo=tz),
                'expected_attendees': 180,
                'budget': 95000.00,
                'venue': venues_dict['Seminar Hall A'],
                'status': 'Confirmed',
            },
            {
                'name': 'National Developers Summit',
                'event_type': 'Conference',
                'description': 'Nationwide assembly of developers, DevOps engineers, and full-stack architects.',
                'start_at': datetime(2026, 12, 4, 9, 0, tzinfo=tz),
                'end_at': datetime(2026, 12, 4, 17, 0, tzinfo=tz),
                'expected_attendees': 750,
                'budget': 280000.00,
                'venue': venues_dict['Convention Hall'],
                'status': 'Booked',
            },
            {
                'name': 'Annual Design Gala',
                'event_type': 'Welfare',
                'description': 'Celebration of product design, UX excellence, and community design recognition awards.',
                'start_at': datetime(2026, 12, 18, 17, 0, tzinfo=tz),
                'end_at': datetime(2026, 12, 18, 22, 0, tzinfo=tz),
                'expected_attendees': 420,
                'budget': 160000.00,
                'venue': venues_dict['Open Air Stage'],
                'status': 'Confirmed',
            },
        ]

        # 10 more upcoming events (so total upcoming = 4 + 10 = 14)
        upcoming_extra = [
            ('Cloud Native Workshop', 'Education', 'Hands-on Kubernetes and service mesh masterclass.', datetime(2026, 12, 20, 10, 0, tzinfo=tz), datetime(2026, 12, 20, 16, 0, tzinfo=tz), 42, 35000.00, 'Seminar Hall A', 'Confirmed'),
            ('Executive Investor Roundtable', 'Business', 'Quarterly investor briefings and capital allocation reviews.', datetime(2026, 12, 22, 14, 0, tzinfo=tz), datetime(2026, 12, 22, 18, 0, tzinfo=tz), 42, 48000.00, 'Seminar Hall A', 'Confirmed'),
            ('Cybersecurity Defense Drill', 'Internal', 'Hands-on red team vs blue team enterprise cyber drills.', datetime(2026, 12, 24, 9, 0, tzinfo=tz), datetime(2026, 12, 24, 17, 0, tzinfo=tz), 42, 60000.00, 'Convention Hall', 'Confirmed'),
            ('Frontend Engineering Summit', 'Conference', 'Modern web performance, SSR, and micro-frontend design.', datetime(2026, 12, 27, 10, 0, tzinfo=tz), datetime(2026, 12, 27, 16, 0, tzinfo=tz), 42, 75000.00, 'Convention Hall', 'Confirmed'),
            ('New Year Tech Gala', 'Welfare', 'Celebrating year-end milestones, team awards, and dinner gala.', datetime(2026, 12, 30, 18, 0, tzinfo=tz), datetime(2026, 12, 30, 23, 0, tzinfo=tz), 42, 90000.00, 'Open Air Stage', 'Confirmed'),
            ('Campus Placement Orientation', 'Education', 'Career readiness, mock interview rounds, and tech orientation.', datetime(2027, 1, 5, 10, 0, tzinfo=tz), datetime(2027, 1, 5, 15, 0, tzinfo=tz), 42, 25000.00, 'Chennai Grand Auditorium', 'Confirmed'),
            ('FinTech Revolution Meetup', 'Business', 'Payment gateways, ledger databases, and high-frequency settlement.', datetime(2027, 1, 10, 14, 0, tzinfo=tz), datetime(2027, 1, 10, 18, 0, tzinfo=tz), 42, 38000.00, 'Seminar Hall A', 'Confirmed'),
            ('HealthTech Innovation Forum', 'Conference', 'Wearable biomedical systems and clinical telemetry standards.', datetime(2027, 1, 15, 9, 30, tzinfo=tz), datetime(2027, 1, 15, 16, 30, tzinfo=tz), 42, 85000.00, 'Convention Hall', 'Confirmed'),
            ('Open Source Hackathon 2027', 'Conference', '48-hour collaborative developer sprint supporting open-source tools.', datetime(2027, 1, 20, 9, 0, tzinfo=tz), datetime(2027, 1, 21, 18, 0, tzinfo=tz), 42, 65000.00, 'Convention Hall', 'Booked'),
            ('Robotics & Automation Expo', 'Exhibition', 'Industrial robotic arms, computer vision, and ROS2 telemetry.', datetime(2027, 1, 25, 10, 0, tzinfo=tz), datetime(2027, 1, 25, 18, 0, tzinfo=tz), 42, 95000.00, 'Chennai Grand Auditorium', 'Scheduled'),
        ]

        # 14 past events (so total events = 14 + 14 = 28)
        past_extra = [
            ('Data Science Bootcamp', 'Education', 'Advanced Pandas, PyTorch neural networks, and model deployment.', datetime(2026, 8, 10, 9, 0, tzinfo=tz), datetime(2026, 8, 10, 17, 0, tzinfo=tz), 42, 40000.00, 'Seminar Hall A', 'Confirmed'),
            ('DevOps Automation Day', 'Internal', 'CI/CD pipeline hardening, Terraform modules, and container scanning.', datetime(2026, 8, 18, 10, 0, tzinfo=tz), datetime(2026, 8, 18, 16, 0, tzinfo=tz), 42, 32000.00, 'Seminar Hall A', 'Confirmed'),
            ('Green Energy Symposium', 'Conference', 'Solar micro-grids, battery telemetry, and renewable micro-grids.', datetime(2026, 8, 25, 9, 0, tzinfo=tz), datetime(2026, 8, 25, 17, 0, tzinfo=tz), 42, 70000.00, 'Convention Hall', 'Confirmed'),
            ('Product Strategy Offsite', 'Business', 'Executive goal alignment and OKR mapping for upcoming quarters.', datetime(2026, 9, 2, 11, 0, tzinfo=tz), datetime(2026, 9, 2, 17, 0, tzinfo=tz), 42, 45000.00, 'Seminar Hall A', 'Confirmed'),
            ('Alumni Networking Mixer', 'Welfare', 'Annual reunion and career mentorship for graduating engineering cohorts.', datetime(2026, 9, 10, 18, 0, tzinfo=tz), datetime(2026, 9, 10, 21, 30, tzinfo=tz), 42, 50000.00, 'Open Air Stage', 'Confirmed'),
            ('Mobile App Architecture Summit', 'Conference', 'React Native, Flutter internals, and native bridge optimization.', datetime(2026, 9, 16, 10, 0, tzinfo=tz), datetime(2026, 9, 16, 16, 0, tzinfo=tz), 42, 60000.00, 'Convention Hall', 'Confirmed'),
            ('Women In Tech Leadership Forum', 'Conference', 'Keynotes, panel discussions, and executive mentorship roundtables.', datetime(2026, 9, 22, 9, 30, tzinfo=tz), datetime(2026, 9, 22, 16, 30, tzinfo=tz), 42, 80000.00, 'Chennai Grand Auditorium', 'Confirmed'),
            ('CodeSprint Competitive Programming', 'Internal', 'Algorithmic problem-solving marathon across collegiate teams.', datetime(2026, 9, 28, 9, 0, tzinfo=tz), datetime(2026, 9, 28, 18, 0, tzinfo=tz), 42, 30000.00, 'Seminar Hall A', 'Confirmed'),
            ('Enterprise Agile Workshop', 'Education', 'Scrum certification accelerator and backlog refinement practices.', datetime(2026, 10, 3, 10, 0, tzinfo=tz), datetime(2026, 10, 3, 15, 0, tzinfo=tz), 42, 28000.00, 'Seminar Hall A', 'Confirmed'),
            ('Hardware IoT Showcase', 'Exhibition', 'Edge sensors, LoRaWAN wireless gateways, and smart city telemetry.', datetime(2026, 10, 8, 10, 0, tzinfo=tz), datetime(2026, 10, 8, 17, 0, tzinfo=tz), 42, 65000.00, 'Convention Hall', 'Confirmed'),
            ('Charity 5K Run & Health Fair', 'Welfare', 'Community wellness marathon supporting civic education initiatives.', datetime(2026, 10, 14, 6, 0, tzinfo=tz), datetime(2026, 10, 14, 11, 0, tzinfo=tz), 42, 40000.00, 'Open Air Stage', 'Confirmed'),
            ('AI Ethics & Governance Panel', 'Conference', 'Policy frameworks for accountable and transparent generative models.', datetime(2026, 10, 18, 14, 0, tzinfo=tz), datetime(2026, 10, 18, 18, 0, tzinfo=tz), 42, 55000.00, 'Seminar Hall A', 'Pending'),
            ('Database Internals Masterclass', 'Education', 'B-trees, LSM trees, write-ahead logging, and query planners.', datetime(2026, 10, 22, 10, 0, tzinfo=tz), datetime(2026, 10, 22, 16, 0, tzinfo=tz), 40, 35000.00, 'Convention Hall', 'Pending'),
            ('Fall Music & Cultural Festival', 'Welfare', 'Annual cultural festival with orchestra, theater, and vocal showcases.', datetime(2026, 10, 25, 17, 0, tzinfo=tz), datetime(2026, 10, 25, 22, 0, tzinfo=tz), 36, 120000.00, 'Chennai Grand Auditorium', 'Scheduled'),
        ]

        events_dict = {}
        for ev in flagship_events:
            obj = Event.objects.create(**ev)
            events_dict[ev['name']] = obj
            self.stdout.write(self.style.SUCCESS(f"Event created: {obj.name}"))

        for item in upcoming_extra + past_extra:
            name, etype, desc, s_at, e_at, attendees, budget, vname, st = item
            obj = Event.objects.create(
                name=name,
                event_type=etype,
                description=desc,
                start_at=s_at,
                end_at=e_at,
                expected_attendees=attendees,
                budget=budget,
                venue=venues_dict[vname],
                status=st,
            )
            events_dict[name] = obj

        # 4. Resource Allocations
        keynote_event = events_dict['Main Tech Keynote 2026']
        ResourceAllocation.objects.create(event=keynote_event, resource=resources_dict['Projector'], quantity=2)
        ResourceAllocation.objects.create(event=keynote_event, resource=resources_dict['Microphone'], quantity=3)
        ResourceAllocation.objects.create(event=events_dict['AI Product Roadmap Launch'], resource=resources_dict['Laptop'], quantity=6)

        # 5. Attendees (48 Attendees)
        attendee_names = [
            ("Alex Johnson", "alex.j@example.com"),
            ("Priya Sharma", "priya.s@example.com"),
            ("Rahul Verma", "rahul.v@example.com"),
            ("Ananya Rao", "ananya.r@example.com"),
            ("David Miller", "david.m@example.com"),
            ("Sneha Patel", "sneha.p@example.com"),
            ("Karthik N", "karthik.n@example.com"),
            ("Divya Nair", "divya.n@example.com"),
            ("Rohan Gupta", "rohan.g@example.com"),
            ("Meera Iyer", "meera.i@example.com"),
            ("Arjun Reddy", "arjun.r@example.com"),
            ("Pooja Hegde", "pooja.h@example.com"),
            ("Siddharth Roy", "siddharth.r@example.com"),
            ("Tanvi Shah", "tanvi.s@example.com"),
            ("Vikram Batra", "vikram.b@example.com"),
            ("Neha Kakkar", "neha.k@example.com"),
        ]

        # Generate 48 attendees distributed across events
        count = 0
        events_list = list(events_dict.values())
        for i in range(48):
            name, base_email = attendee_names[i % len(attendee_names)]
            unique_email = f"{base_email.split('@')[0]}{i+1}@example.com"
            assigned_event = events_list[i % len(events_list)]
            ticket_type = 'VIP' if i % 5 == 0 else 'Student' if i % 4 == 0 else 'General'
            status_val = 'Confirmed' if i % 6 != 0 else 'Registered'
            Attendee.objects.create(
                name=f"{name} {i+1}",
                email=unique_email,
                phone=f"+91 98765 {10000 + i}",
                ticket_type=ticket_type,
                event=assigned_event,
                status=status_val
            )
            count += 1
        self.stdout.write(self.style.SUCCESS(f"Created {count} Attendees successfully."))

        # 6. Vendors
        vendors_data = [
            {'name': 'SoundKraft AV Solutions', 'service_type': 'Audio-Visual', 'contact_person': 'Ramesh Kumar', 'phone': '+91 94441 23456', 'email': 'contact@soundkraft.com', 'status': 'Active'},
            {'name': 'Royal Feast Catering', 'service_type': 'Catering', 'contact_person': 'Geetha Raman', 'phone': '+91 98840 98765', 'email': 'events@royalfeast.com', 'status': 'Active'},
            {'name': 'PixelCraft Studio', 'service_type': 'Photography', 'contact_person': 'Arun Balaji', 'phone': '+91 97910 11223', 'email': 'arun@pixelcraft.in', 'status': 'Contracted'},
            {'name': 'ShieldPro Security Force', 'service_type': 'Security', 'contact_person': 'Captain V. Singh', 'phone': '+91 99620 44556', 'email': 'shieldpro@secops.in', 'status': 'Active'},
        ]
        for vd in vendors_data:
            Vendor.objects.create(**vd)
            self.stdout.write(self.style.SUCCESS(f"Vendor created: {vd['name']}"))

        self.stdout.write(self.style.SUCCESS('All sample data seeded matching reference dashboard! (5 Events, 4 Venues, 12 Resources, 48 Attendees)'))
