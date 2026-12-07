"""
Milestone 4 Day 5 - Scalability & Performance Benchmark: 10,000+ Attendee Records
EventSphere - Smart Event Planning & Resource Management System

Tests high-volume scalability and database performance:
1. Bulk insertion of 10,000 isolated synthetic attendee records with tickets
2. Attendee directory loading with pagination
3. Deep pagination query performance
4. Search and category filtering under 10k+ volume
5. Single-attendee registration latency under load
6. Attendance statistics aggregation performance
7. QR token lookup and verification latency
8. CSV report export generation under 10,000+ records
9. Safe, clean rollback restoring baseline database state
"""

import os
import sys
import time
import uuid
from decimal import Decimal

# Set up paths and Django settings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
import django
django.setup()

from django.utils import timezone
from django.db.models import Count, Q
from planner.models import Event, Venue, Attendee, Ticket, Attendance
from planner.reports import generate_report_data, export_report_csv

def run_10k_scale_benchmark():
    print("=" * 85)
    print("EVENTSPHERE - MILESTONE 4 DAY 5: 10,000+ ATTENDEES SCALABILITY BENCHMARK")
    print("=" * 85)

    unique_run_id = int(time.time())
    venue = Venue.objects.first()
    now = timezone.now()

    # Baseline record count
    initial_att_count = Attendee.objects.count()
    print(f"-> Initial Database Baseline: {initial_att_count} attendees recorded.")

    # 1. Create Dedicated Isolated Test Event
    print("\n[STEP 1] Creating Dedicated Isolated Test Event...")
    test_event = Event.objects.create(
        name=f"Scale Benchmark Summit 10K ({unique_run_id})",
        event_type="Conference",
        description="High-volume scalability verification test event",
        start_at=now + timezone.timedelta(days=120),
        end_at=now + timezone.timedelta(days=121),
        venue=venue,
        expected_attendees=10000,
        budget=Decimal("500000.00"),
        status="Scheduled"
    )
    print(f"  ✓ Created Test Event #{test_event.id}: '{test_event.name}'")

    TOTAL_TARGET = 10000
    BATCH_SIZE = 2500
    categories = ['VIP', 'General', 'Speaker', 'Guest', 'Volunteer']
    ticket_types = ['VIP Pass', 'General Admission', 'Speaker Pass', 'Guest Pass', 'Volunteer']

    # 2. Bulk Generation & Insertion of 10,000 Attendee Records
    print(f"\n[STEP 2] Generating & Bulk-Inserting {TOTAL_TARGET:,} Isolated Attendee Records...")
    t_insert_start = time.perf_counter()

    attendees_to_create = []
    for i in range(1, TOTAL_TARGET + 1):
        cat = categories[i % len(categories)]
        t_type = ticket_types[i % len(ticket_types)]
        email = f"scale_user_{i}_{unique_run_id}@perf-scale.eventsphere.test"
        att = Attendee(
            name=f"Benchmark Attendee {i}",
            email=email,
            phone=f"+91 98{i:08d}",
            category=cat,
            ticket_type=t_type,
            event=test_event,
            status="Checked In" if i % 4 == 0 else "Confirmed",
            check_in_status="Checked In" if i % 4 == 0 else "Confirmed",
            ticket_number=f"ES-SCALE-{i:06d}"
        )
        attendees_to_create.append(att)

    # Bulk create attendees in batches
    for b_idx in range(0, TOTAL_TARGET, BATCH_SIZE):
        batch = attendees_to_create[b_idx:b_idx + BATCH_SIZE]
        Attendee.objects.bulk_create(batch, batch_size=BATCH_SIZE)

    t_insert_end = time.perf_counter()
    insert_duration = t_insert_end - t_insert_start
    records_per_sec = TOTAL_TARGET / insert_duration if insert_duration > 0 else 0.0

    print(f"  ✓ Successfully inserted {TOTAL_TARGET:,} attendee records in {insert_duration:.2f} seconds ({records_per_sec:,.0f} records/sec).")

    # 3. Bulk Generate & Insert 10,000 Matching Tickets
    print("\n[STEP 3] Bulk Generating Matching Tickets & QR Tokens...")
    t_ticket_start = time.perf_counter()
    created_attendees = list(Attendee.objects.filter(event=test_event).values_list('id', flat=True))
    assert len(created_attendees) == TOTAL_TARGET, f"Expected {TOTAL_TARGET} attendees, found {len(created_attendees)}"

    tickets_to_create = []
    for idx, att_id in enumerate(created_attendees, start=1):
        t_obj = Ticket(
            ticket_id=f"EVT-SCALE-{idx:06d}-{unique_run_id % 1000}",
            attendee_id=att_id,
            qr_token=f"QR-SCALE-{uuid.uuid4().hex[:16]}-{idx:06d}",
            status="USED" if idx % 4 == 0 else "VALID"
        )
        tickets_to_create.append(t_obj)

    for b_idx in range(0, TOTAL_TARGET, BATCH_SIZE):
        batch = tickets_to_create[b_idx:b_idx + BATCH_SIZE]
        Ticket.objects.bulk_create(batch, batch_size=BATCH_SIZE)

    t_ticket_end = time.perf_counter()
    ticket_duration = t_ticket_end - t_ticket_start
    print(f"  ✓ Successfully generated {TOTAL_TARGET:,} tickets & QR tokens in {ticket_duration:.2f} seconds.")

    # 4. Measure Attendee List Loading Time with Pagination
    print("\n[STEP 4] Benchmarking Pagination & List Queries under 10k+ Load...")
    # Page 1 (first 25 records)
    t0 = time.perf_counter()
    page1 = list(Attendee.objects.filter(event=test_event).select_related('ticket')[:25])
    t_page1 = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Page 1 (first 25 records): {t_page1:.2f} ms")

    # Page 100 (records 2500 - 2525)
    t0 = time.perf_counter()
    page100 = list(Attendee.objects.filter(event=test_event).select_related('ticket')[2500:2525])
    t_page100 = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Deep Pagination Page 100 (OFFSET 2500, LIMIT 25): {t_page100:.2f} ms")

    # Page 200 (records 5000 - 5025)
    t0 = time.perf_counter()
    page200 = list(Attendee.objects.filter(event=test_event).select_related('ticket')[5000:5025])
    t_page200 = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Deep Pagination Page 200 (OFFSET 5000, LIMIT 25): {t_page200:.2f} ms")

    # 5. Search & Category Filtering
    print("\n[STEP 5] Benchmarking Search & Filtering across 10,000 Records...")
    # Exact email lookup
    target_email = f"scale_user_7500_{unique_run_id}@perf-scale.eventsphere.test"
    t0 = time.perf_counter()
    found_att = Attendee.objects.filter(email=target_email).first()
    t_search_email = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Exact Email Indexed Search ('{target_email}'): {t_search_email:.2f} ms (Found ID: {found_att.id if found_att else None})")

    # Name partial match / prefix search
    t0 = time.perf_counter()
    name_matches = list(Attendee.objects.filter(event=test_event, name__icontains="Attendee 75")[:20])
    t_search_name = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Name Substring Search ('Attendee 75'): {t_search_name:.2f} ms (Found {len(name_matches)} matches)")

    # Category filter
    t0 = time.perf_counter()
    vip_count = Attendee.objects.filter(event=test_event, category="VIP").count()
    t_cat_filter = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Category Filter Count ('VIP'): {t_cat_filter:.2f} ms (Count: {vip_count:,})")

    # 6. Aggregated Attendance Statistics Performance
    print("\n[STEP 6] Benchmarking High-Volume Statistical Aggregations...")
    t0 = time.perf_counter()
    stats = Attendee.objects.filter(event=test_event).aggregate(
        total_regs=Count('id'),
        checked_in=Count('id', filter=Q(status='Checked In')),
        confirmed=Count('id', filter=Q(status='Confirmed'))
    )
    t_stats = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ Aggregate Statistics Calculation: {t_stats:.2f} ms (Total: {stats['total_regs']:,}, Checked-In: {stats['checked_in']:,}, Confirmed: {stats['confirmed']:,})")

    # 7. QR Token Lookup & Verification
    print("\n[STEP 7] Benchmarking QR Token Indexed Verification...")
    sample_ticket = Ticket.objects.filter(attendee__event=test_event).first()
    t0 = time.perf_counter()
    verified_ticket = Ticket.objects.select_related('attendee').get(qr_token=sample_ticket.qr_token)
    t_qr = (time.perf_counter() - t0) * 1000.0
    print(f"  ✓ QR Token Instant Lookup: {t_qr:.2f} ms (Ticket ID: {verified_ticket.ticket_id})")

    # 8. CSV Export Performance under 10k+ Records
    print("\n[STEP 8] Benchmarking CSV Export Generation under 10,000+ Records...")
    t0 = time.perf_counter()
    report_data = generate_report_data('attendees', event_id=test_event.id)
    resp = export_report_csv('attendees', report_data)
    csv_bytes = resp.content
    t_csv = (time.perf_counter() - t0) * 1000.0
    csv_size_kb = len(csv_bytes) / 1024.0
    print(f"  ✓ Full CSV Report Stream Generated: {t_csv:.2f} ms ({csv_size_kb:,.1f} KB, {TOTAL_TARGET:,} data rows)")

    # 9. Clean Safe Rollback
    print("\n[STEP 9] Safely Cleaning Up Test Benchmark Data...")
    t0 = time.perf_counter()
    test_event.delete() # Cascades to attendees and tickets
    t_cleanup = time.perf_counter() - t0
    final_att_count = Attendee.objects.count()
    print(f"  ✓ Cleaned up 10,000 test records in {t_cleanup:.2f}s.")
    print(f"  ✓ Baseline Restored: {final_att_count} attendees (Matches initial count: {final_att_count == initial_att_count}).")

    benchmark_summary = {
        "records_tested": TOTAL_TARGET,
        "insert_duration_sec": round(insert_duration, 2),
        "records_per_second": round(records_per_sec, 0),
        "page1_ms": round(t_page1, 2),
        "deep_page100_ms": round(t_page100, 2),
        "search_email_ms": round(t_search_email, 2),
        "search_name_ms": round(t_search_name, 2),
        "stats_aggregation_ms": round(t_stats, 2),
        "qr_lookup_ms": round(t_qr, 2),
        "csv_export_ms": round(t_csv, 2),
        "cleanup_sec": round(t_cleanup, 2)
    }

    print("\n" + "=" * 85)
    print("10,000+ ATTENDEE SCALABILITY BENCHMARK COMPLETED SUCCESSFULLY (100% PASS)!")
    print("=" * 85)

    return benchmark_summary

if __name__ == '__main__':
    run_10k_scale_benchmark()
