import os
import sys
import json
from decimal import Decimal

# Set up paths and Django settings
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'eventsphere.settings')
import django
django.setup()

from django.test import RequestFactory
from django.utils import timezone
from django.db.models import Sum, Q
from planner.models import Event, Attendee, Budget, Expense, Venue
from planner.views import compute_analytics_dashboard_data, AnalyticsDashboardView

def run_tests():
    print("=" * 80)
    print("EVENTSPHERE - MILESTONE 4 DAY 1: ANALYTICS DASHBOARD VERIFICATION")
    print("=" * 80)

    # 1. Test Aggregator Function directly
    print("\n[TEST 1] Testing compute_analytics_dashboard_data() with Live MySQL Data...")
    data = compute_analytics_dashboard_data()
    assert data is not None, "Data should not be None"
    print("✓ compute_analytics_dashboard_data() executed successfully.")

    # 2. Test 6 Summary Cards
    print("\n[TEST 2] Validating 6 Dynamic Statistics Cards...")
    summary = data['summary_cards']
    
    # Card 1: Total Events
    db_total_events = Event.objects.count()
    assert summary['total_events'] == db_total_events, f"Expected {db_total_events}, got {summary['total_events']}"
    print(f"  ✓ Card 1 - Total Events: {summary['total_events']} (matches Event.objects.count())")

    # Card 2: Total Registered Attendees
    db_total_attendees = Attendee.objects.count()
    assert summary['total_registered_attendees'] == db_total_attendees, f"Expected {db_total_attendees}, got {summary['total_registered_attendees']}"
    print(f"  ✓ Card 2 - Total Attendees: {summary['total_registered_attendees']} (active: {summary['active_attendees']}, checked-in: {summary['checked_in_attendees']})")

    # Card 3: Completed Events
    now = timezone.now()
    expected_completed = Event.objects.filter(
        Q(status='Completed') | (Q(end_at__lt=now) & ~Q(status='Cancelled'))
    ).count()
    assert summary['completed_events'] == expected_completed, f"Expected {expected_completed}, got {summary['completed_events']}"
    print(f"  ✓ Card 3 - Completed Events: {summary['completed_events']} (matches lifecycle completion criteria)")

    # Card 4: Upcoming Events
    expected_upcoming = Event.objects.filter(
        start_at__gte=now
    ).exclude(status__in=['Cancelled', 'Completed']).count()
    assert summary['upcoming_events'] == expected_upcoming, f"Expected {expected_upcoming}, got {summary['upcoming_events']}"
    print(f"  ✓ Card 4 - Upcoming Events: {summary['upcoming_events']} (scheduled in the future)")

    # Card 5: Total Budget
    print(f"  ✓ Card 5 - Total Budget: ₹{summary['total_budget']:,.2f}")

    # Card 6: Total Expenses (strictly approved)
    expected_approved = round(float(Expense.objects.filter(approval_status='Approved').aggregate(s=Sum('amount'))['s'] or 0.0), 2)
    assert summary['total_approved_expenses'] == expected_approved, f"Expected {expected_approved}, got {summary['total_approved_expenses']}"
    print(f"  ✓ Card 6 - Total Approved Expenses: ₹{summary['total_approved_expenses']:,.2f} (strictly approved expenses only)")

    # Financial Integrity
    expected_rem = round(summary['total_budget'] - summary['total_approved_expenses'], 2)
    assert summary['remaining_budget'] == expected_rem, f"Expected remaining {expected_rem}, got {summary['remaining_budget']}"
    expected_util = round((summary['total_approved_expenses'] / summary['total_budget'] * 100), 1) if summary['total_budget'] > 0 else 0.0
    assert summary['budget_utilization_percentage'] == expected_util, f"Expected utilization {expected_util}%, got {summary['budget_utilization_percentage']}%"
    print(f"  ✓ Financial math check: Remaining = ₹{summary['remaining_budget']:,.2f}, Utilization = {summary['budget_utilization_percentage']}%")

    # 3. Test 4 Interactive Charts
    print("\n[TEST 3] Validating 4 Interactive Analytics Charts Data Structures...")
    
    # Chart 1: Event Statistics
    event_stats = data['event_statistics']
    assert 'breakdown' in event_stats, "event_statistics must have 'breakdown'"
    assert event_stats['total'] == db_total_events, "event_statistics.total must equal total events"
    sum_breakdown_counts = sum(item['count'] for item in event_stats['breakdown'])
    assert sum_breakdown_counts == db_total_events, f"Breakdown sum {sum_breakdown_counts} != {db_total_events}"
    print(f"  ✓ Chart 1 - Event Statistics Breakdown: {len(event_stats['breakdown'])} status slices (Total: {event_stats['total']})")

    # Chart 2: Attendee Registration Analytics
    att_analytics = data['attendee_registration_analytics']
    assert 'by_event' in att_analytics, "attendee_registration_analytics must have 'by_event'"
    assert att_analytics['total_attendees'] == db_total_attendees
    print(f"  ✓ Chart 2 - Attendee Registration Analytics: {len(att_analytics['by_event'])} events mapped with active & checked-in metrics")

    # Chart 3: Budget Utilization
    b_util = data['budget_utilization']
    assert 'total_budget' in b_util and 'approved_expenses' in b_util and 'by_event' in b_util
    print(f"  ✓ Chart 3 - Budget Utilization: ₹{b_util['approved_expenses']:,.2f} / ₹{b_util['total_budget']:,.2f} ({b_util['utilization_percentage']}%) across {len(b_util['by_event'])} events")

    # Chart 4: Event Category Distribution
    cat_dist = data['event_category_distribution']
    assert 'distribution' in cat_dist and 'total_categories' in cat_dist
    sum_cat_counts = sum(c['count'] for c in cat_dist['distribution'])
    assert sum_cat_counts == db_total_events, f"Category sum {sum_cat_counts} != {db_total_events}"
    print(f"  ✓ Chart 4 - Event Category Distribution: {cat_dist['total_categories']} distinct categories (Total: {sum_cat_counts})")

    # 4. Test View & Query Filtering
    print("\n[TEST 4] Testing AnalyticsDashboardView API Endpoint & Filter Parameters...")
    factory = RequestFactory()

    # Consolidated View
    request = factory.get('/api/analytics/')
    view = AnalyticsDashboardView.as_view()
    response = view(request)
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    resp_data = response.data
    assert resp_data['total_events'] == db_total_events
    print(f"  ✓ GET /api/analytics/ returned HTTP 200 with {len(resp_data.keys())} keys")

    # Filtered by specific event
    first_event = Event.objects.first()
    if first_event:
        req_filtered = factory.get(f'/api/analytics/?event_id={first_event.id}')
        res_filtered = view(req_filtered)
        assert res_filtered.status_code == 200
        filtered_data = res_filtered.data
        assert filtered_data['total_events'] == 1, f"Expected 1 filtered event, got {filtered_data['total_events']}"
        print(f"  ✓ GET /api/analytics/?event_id={first_event.id} returned scoped analytics for '{first_event.name}'")

    # 5. Test Edge Cases & Zero Division Protection
    print("\n[TEST 5] Testing Edge Cases & Zero Division Protection...")
    edge_data = compute_analytics_dashboard_data(event_id=999999) # Non-existent event
    assert edge_data['total_events'] == 0
    assert edge_data['total_budget'] == 0.0
    assert edge_data['budget_utilization_percentage'] == 0.0
    assert edge_data['attendee_registration_analytics']['check_in_rate_percentage'] == 0.0
    print("  ✓ Non-existent event query handled safely (zero-division avoided, utilization 0.0%)")

    print("\n" + "=" * 80)
    print("ALL MILESTONE 4 DAY 1 ANALYTICS DASHBOARD TESTS PASSED SUCCESSFULLY! (100%)")
    print("=" * 80)

if __name__ == '__main__':
    run_tests()
