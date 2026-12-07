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
from datetime import timedelta
from planner.models import Event, Venue, Resource, ResourceAllocation
from planner.resource_optimization import (
    calculate_utilization_status,
    get_resource_optimization_data,
    get_event_resource_recommendations,
    execute_resource_allocation,
)
from planner.views import (
    ResourceOptimizationDashboardView,
    ResourceAvailabilityView,
    ResourceUtilizationView,
    ResourceUnusedView,
    ResourceConflictsView,
    ResourceRecommendationsView,
    ResourceOptimizationAllocateView,
    VenueAvailabilityView,
)

def run_tests():
    print("=" * 85)
    print("EVENTSPHERE - MILESTONE 4 DAY 3: RESOURCE UTILIZATION OPTIMIZATION TEST SUITE")
    print("=" * 85)

    factory = RequestFactory()

    # -------------------------------------------------------------------------
    # TEST 1: Resource Utilization Calculation & Threshold Logic
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Testing Resource Utilization Calculation & Threshold Logic...")
    test_cases = [
        (0.0, 'Unused', 'unused'),
        (35.0, 'Low Utilization', 'low'),
        (55.5, 'Moderate Utilization', 'moderate'),
        (85.0, 'High Utilization', 'high'),
        (100.0, 'Fully Utilized', 'full'),
        (120.0, 'Fully Utilized', 'full'),
    ]
    for pct, expected_label, expected_badge in test_cases:
        res = calculate_utilization_status(pct)
        assert res['status'] == expected_label, f"Expected {expected_label} for {pct}%, got {res['status']}"
        assert res['badge'] == expected_badge, f"Expected {expected_badge} for {pct}%, got {res['badge']}"
        assert 'color' in res and 'bg' in res
    print("  ✓ All utilization status thresholds correctly mapped (<40%, 40-74.9%, 75-99.9%, 100%+).")

    # -------------------------------------------------------------------------
    # TEST 2: Aggregated Resource Optimization Data Engine
    # -------------------------------------------------------------------------
    print("\n[TEST 2] Testing Aggregated Resource Optimization Data Engine...")
    opt_data = get_resource_optimization_data()
    
    assert 'overview_summary' in opt_data, "Missing overview_summary in optimization data"
    assert 'resources' in opt_data, "Missing resources in optimization data"
    assert 'unused_resources' in opt_data, "Missing unused_resources in optimization data"
    assert 'venues' in opt_data, "Missing venues in optimization data"
    assert 'conflicts' in opt_data, "Missing conflicts in optimization data"
    assert 'charts' in opt_data, "Missing charts in optimization data"
    assert 'events_list' in opt_data, "Missing events_list dropdown in optimization data"

    cards = opt_data['overview_summary']
    print(f"  ✓ Summary KPIs: Total Resources={cards['total_resources_count']}, "
          f"Allocated Units={cards['allocated_units']}, Available Units={cards['available_units']}, "
          f"Overall Utilization={cards['overall_utilization_percentage']}%, Unused={cards['unused_resources_count']}, "
          f"Conflicts={cards['detected_conflicts_count']}")
    
    assert cards['total_resources_count'] >= 0
    assert cards['allocated_units'] >= 0
    assert cards['available_units'] >= 0
    assert 0.0 <= cards['overall_utilization_percentage'] <= 1000.0

    # Verify resource utilization records
    res_list = opt_data['resources']
    assert len(res_list) > 0, "Resource records should not be empty"
    first_res = res_list[0]
    required_res_fields = [
        'id', 'name', 'category', 'total_quantity', 'allocated_quantity',
        'available_quantity', 'utilization_percentage', 'utilization_status', 'status_badge', 'assigned_events'
    ]
    for rf in required_res_fields:
        assert rf in first_res, f"Missing field {rf} in resource record"
        
    for r in res_list:
        assert r['total_quantity'] >= 0
        assert r['allocated_quantity'] >= 0
        assert r['available_quantity'] == max(0, r['total_quantity'] - r['allocated_quantity'])

    print(f"  ✓ Validated {len(res_list)} resource inventory records with non-negative constraints.")

    # -------------------------------------------------------------------------
    # TEST 3: Unused & High-Surplus Inventory Detection
    # -------------------------------------------------------------------------
    print("\n[TEST 3] Testing Unused & High Surplus Inventory Detection...")
    unused_list = opt_data['unused_resources']
    print(f"  ✓ Detected {len(unused_list)} unused or high-surplus resources.")
    for u in unused_list:
        assert u['allocated_quantity'] == 0 or u['utilization_percentage'] <= 25.0
        assert 'reason' in u and len(u['reason']) > 0

    # -------------------------------------------------------------------------
    # TEST 4: Venue Occupancy & Capacity Analysis
    # -------------------------------------------------------------------------
    print("\n[TEST 4] Testing Venue Occupancy & Capacity Analysis...")
    venues = opt_data['venues']
    assert len(venues) > 0, "Venues should not be empty"
    first_v = venues[0]
    required_v_fields = ['id', 'name', 'capacity', 'location', 'availability_status', 'total_events_assigned', 'occupancy_rate']
    for vf in required_v_fields:
        assert vf in first_v, f"Missing field {vf} in venue record"
    print(f"  ✓ Validated {len(venues)} venue capacity and booking schedules.")

    # -------------------------------------------------------------------------
    # TEST 5: Native Responsive Chart Data Structures
    # -------------------------------------------------------------------------
    print("\n[TEST 5] Testing Visualization Chart Datasets...")
    charts = opt_data['charts']
    assert 'resource_utilization' in charts
    assert 'resource_availability' in charts
    assert 'venue_utilization' in charts

    print(f"  ✓ Category Utilization: {len(charts['resource_utilization'])} categories analyzed.")
    print(f"  ✓ Stock Breakdown: {len(charts['resource_availability'])} items analyzed.")
    print(f"  ✓ Venue Booking Rates: {len(charts['venue_utilization'])} venues mapped.")

    # -------------------------------------------------------------------------
    # TEST 6: Smart Resource & Venue Recommendation Engine
    # -------------------------------------------------------------------------
    print("\n[TEST 6] Testing Recommendation Engine...")
    events = Event.objects.all()
    if events.exists():
        test_event = events.first()
        rec_data = get_event_resource_recommendations(test_event.id)
        assert 'event' in rec_data
        assert 'recommended_venues' in rec_data
        assert 'recommended_resources' in rec_data
        assert 'summary' in rec_data

        v_recs = rec_data['recommended_venues']
        print(f"  ✓ Evaluated {len(v_recs)} venue recommendations for event '{test_event.name}' (Attendees: {test_event.expected_attendees or 0}).")
        if v_recs:
            top_v = v_recs[0]
            print(f"    - Top Venue: {top_v['name']} (Fit Score: {top_v['fit_score']}/100, Reason: {top_v['reason']})")
            assert 'fit_score' in top_v
            assert 'reason' in top_v
            assert 'has_conflict' in top_v

        r_recs = rec_data['recommended_resources']
        print(f"  ✓ Evaluated {len(r_recs)} resource recommendations.")
        if r_recs:
            first_r = r_recs[0]
            print(f"    - Sample Resource: {first_r['name']} (Required: {first_r['required_quantity']}, Avail: {first_r['available_quantity']}, Reason: {first_r['reason']})")
            assert 'required_quantity' in first_r
            assert 'available_quantity' in first_r
            assert 'reason' in first_r

    # -------------------------------------------------------------------------
    # TEST 7: Conflict Detection System (Venue Overlaps, Capacity, Over-allocation)
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Testing Conflict Detection System...")
    conflicts = opt_data['conflicts']
    print(f"  ✓ Currently active conflicts detected: {len(conflicts)}")
    for c in conflicts:
        assert 'id' in c
        assert 'conflict_type' in c
        assert 'severity' in c
        assert 'entity_name' in c
        assert 'description' in c
        print(f"    - [{c['severity'].upper()}] {c['conflict_type']}: {c['description']}")

    # Create a temporary synthetic conflict scenario to verify detection accuracy
    now = timezone.now()
    test_venue = Venue.objects.first()
    if test_venue:
        print("  ✓ Testing synthetic overlapping venue schedule detection...")
        ev1 = Event.objects.create(
            name="TEST_OVERLAP_EVENT_A",
            event_type="Conference",
            venue=test_venue,
            start_at=now + timedelta(days=20),
            end_at=now + timedelta(days=22),
            status="Confirmed",
            expected_attendees=(test_venue.capacity or 100) + 100 # trigger capacity overflow too!
        )
        ev2 = Event.objects.create(
            name="TEST_OVERLAP_EVENT_B",
            event_type="Business",
            venue=test_venue,
            start_at=now + timedelta(days=21),
            end_at=now + timedelta(days=23),
            status="Confirmed",
            expected_attendees=50
        )
        try:
            detected_data = get_resource_optimization_data()
            detected_conflicts = detected_data['conflicts']
            overlap_found = any('Overlap' in c['conflict_type'] and test_venue.name in c['entity_name'] for c in detected_conflicts)
            capacity_found = any('Capacity' in c['conflict_type'] and 'TEST_OVERLAP_EVENT_A' in c['description'] for c in detected_conflicts)
            assert overlap_found, "Conflict detection engine failed to detect synthetic overlapping venue booking!"
            assert capacity_found, "Conflict detection engine failed to detect synthetic venue capacity overflow!"
            print("  ✓ Synthetic schedule overlap AND capacity overflow successfully detected by optimization engine.")
        finally:
            ev1.delete()
            ev2.delete()

    # -------------------------------------------------------------------------
    # TEST 8: Atomic Resource Allocation API & Inventory Deduction
    # -------------------------------------------------------------------------
    print("\n[TEST 8] Testing Atomic Resource Allocation API...")
    test_res = Resource.objects.filter(quantity__gt=0).first()
    test_ev = Event.objects.first()
    if test_res and test_ev:
        # Clean any preexisting test allocation for a clean slate
        existing = ResourceAllocation.objects.filter(event=test_ev, resource=test_res)
        for ex in existing:
            test_res.available_quantity += ex.quantity
            ex.delete()
        test_res.save()
        test_res.refresh_from_db()

        initial_available = test_res.available_quantity
        
        # Test valid allocation
        alloc_qty = 1
        if test_res.available_quantity >= alloc_qty:
            result = execute_resource_allocation(test_ev.id, test_res.id, alloc_qty)
            assert result['success'] == True
            test_res.refresh_from_db()
            assert test_res.available_quantity == initial_available - alloc_qty
            print(f"  ✓ Resource allocation successful: allocated +{alloc_qty}, available updated to {test_res.available_quantity}.")
            
            # Clean up: deduct the allocated quantity back
            alloc_record = ResourceAllocation.objects.get(id=result['allocation_id'])
            test_res.available_quantity += alloc_qty
            test_res.save()
            alloc_record.delete()
            print("  ✓ Allocation cleanup verified and inventory reverted.")

        # Test exceeding available quantity
        err_res = execute_resource_allocation(test_ev.id, test_res.id, 999999)
        assert err_res['success'] == False
        assert "exceeds" in err_res['error'] or "available" in err_res['error']
        print(f"  ✓ Boundary check passed: correctly rejected allocation exceeding stock ({err_res['error']}).")

    # -------------------------------------------------------------------------
    # TEST 9: REST API Endpoints Status Codes & Response Structures
    # -------------------------------------------------------------------------
    print("\n[TEST 9] Testing REST API Endpoints via RequestFactory...")
    
    # 1. Main Dashboard View
    req = factory.get('/api/resource-optimization/')
    res = ResourceOptimizationDashboardView.as_view()(req)
    assert res.status_code == 200
    assert 'overview_summary' in res.data
    print("  ✓ GET /api/resource-optimization/ -> 200 OK")

    # 2. Resource Availability View
    req = factory.get('/api/resources/availability/')
    res = ResourceAvailabilityView.as_view()(req)
    assert res.status_code == 200
    assert 'resources' in res.data
    print("  ✓ GET /api/resources/availability/ -> 200 OK")

    # 3. Resource Utilization View
    req = factory.get('/api/resources/utilization/')
    res = ResourceUtilizationView.as_view()(req)
    assert res.status_code == 200
    assert 'overall_utilization_percentage' in res.data
    print("  ✓ GET /api/resources/utilization/ -> 200 OK")

    # 4. Resource Unused View
    req = factory.get('/api/resources/unused/')
    res = ResourceUnusedView.as_view()(req)
    assert res.status_code == 200
    assert 'unused_resources' in res.data
    print("  ✓ GET /api/resources/unused/ -> 200 OK")

    # 5. Resource Conflicts View
    req = factory.get('/api/resources/conflicts/')
    res = ResourceConflictsView.as_view()(req)
    assert res.status_code == 200
    assert 'conflicts' in res.data
    print("  ✓ GET /api/resources/conflicts/ -> 200 OK")

    # 6. Venue Availability View
    req = factory.get('/api/venues/availability/')
    res = VenueAvailabilityView.as_view()(req)
    assert res.status_code == 200
    assert 'venues' in res.data
    print("  ✓ GET /api/venues/availability/ -> 200 OK")

    # 7. Recommendations View
    if test_ev:
        req = factory.get(f'/api/resources/recommendations/?event_id={test_ev.id}')
        res = ResourceRecommendationsView.as_view()(req)
        assert res.status_code == 200
        assert 'recommendations' in res.data
        print(f"  ✓ GET /api/resources/recommendations/?event_id={test_ev.id} -> 200 OK")

    print("\n" + "=" * 85)
    print("ALL MILESTONE 4 DAY 3 TESTS PASSED (100% SUCCESS)!")
    print("=" * 85)

if __name__ == '__main__':
    run_tests()
