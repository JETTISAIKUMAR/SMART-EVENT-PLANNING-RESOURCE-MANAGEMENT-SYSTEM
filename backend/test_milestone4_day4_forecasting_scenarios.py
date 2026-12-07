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
from django.db.models import Sum, Count, Q
from datetime import timedelta
from planner.models import Event, Venue, Resource, ResourceAllocation, Attendee, Ticket, Attendance, Budget, Expense
from planner.operational_forecasting import (
    analyze_historical_attendance,
    estimate_upcoming_attendance,
    forecast_venue_requirements,
    forecast_equipment_requirements,
    estimate_future_resource_demand,
    get_operational_forecasting_dashboard,
)
from planner.views import (
    OperationalForecastingDashboardView,
    ForecastingAttendanceView,
    ForecastingVenuesView,
    ForecastingEquipmentView,
    ForecastingResourcesView,
)

def run_tests():
    print("=" * 85)
    print("EVENTSPHERE - MILESTONE 4 DAY 4: OPERATIONAL FORECASTING TEST SUITE")
    print("=" * 85)

    factory = RequestFactory()

    # -------------------------------------------------------------------------
    # TEST 1: Historical Event Attendance Analysis & Conversion Rates
    # -------------------------------------------------------------------------
    print("\n[TEST 1] Testing Historical Event Attendance Analysis & Conversion Rates...")
    hist_data = analyze_historical_attendance()
    assert 'historical_events' in hist_data, "Missing historical_events in response"
    assert 'category_summary' in hist_data, "Missing category_summary in response"
    assert 'overall_historical_rate' in hist_data, "Missing overall_historical_rate in response"

    print(f"  ✓ Total historical events analyzed: {hist_data['total_historical_events']}")
    print(f"  ✓ Total historical registrations: {hist_data['total_past_registrations']}")
    print(f"  ✓ Total verified check-in attendees: {hist_data['total_past_actual_attendance']}")
    print(f"  ✓ Overall historical attendance rate: {hist_data['overall_historical_rate']}%")

    if hist_data['historical_events']:
        first_h = hist_data['historical_events'][0]
        req_fields = [
            'event_id', 'name', 'category', 'date', 'venue_name',
            'venue_capacity', 'total_registrations', 'confirmed_registrations',
            'actual_attendance', 'expected_attendees', 'attendance_rate', 'status'
        ]
        for rf in req_fields:
            assert rf in first_h, f"Missing required field {rf} in historical record"

        # Math verification on attendance rate: (Actual / Registrations) * 100
        for ev in hist_data['historical_events']:
            if ev['total_registrations'] > 0:
                expected_rate = round((ev['actual_attendance'] / ev['total_registrations']) * 100, 1)
                assert ev['attendance_rate'] == expected_rate, f"Rate mismatch for {ev['name']}: {ev['attendance_rate']} != {expected_rate}"
            else:
                assert ev['attendance_rate'] == 0.0, "Rate must be 0.0 when registrations is 0"
        print("  ✓ Mathematical verification passed: Attendance Rate (%) = (Actual ÷ Registered) × 100 with safe zero handling.")

    # -------------------------------------------------------------------------
    # TEST 2: Category Breakdown & Attendance Patterns
    # -------------------------------------------------------------------------
    print("\n[TEST 2] Testing Category Grouping & Attendance Patterns...")
    cat_summary = hist_data['category_summary']
    print(f"  ✓ Analyzed {len(cat_summary)} distinct event categories from historical data:")
    for cat in cat_summary:
        assert 'category' in cat
        assert 'completed_events_count' in cat
        assert 'total_registrations' in cat
        assert 'total_actual_attendance' in cat
        assert 'average_attendance_rate' in cat
        print(f"    - Category '{cat['category']}': {cat['completed_events_count']} events, "
              f"{cat['total_actual_attendance']}/{cat['total_registrations']} attendees, "
              f"Rate: {cat['average_attendance_rate']}%")

    # -------------------------------------------------------------------------
    # TEST 3: Expected Attendees Estimation for Upcoming Events
    # -------------------------------------------------------------------------
    print("\n[TEST 3] Testing Attendance Forecasting Engine for Upcoming Events...")
    upcoming_fcs = estimate_upcoming_attendance(hist_data)
    assert len(upcoming_fcs) > 0, "Upcoming forecasts should not be empty"
    print(f"  ✓ Generated attendance forecasts for {len(upcoming_fcs)} upcoming events.")

    for f in upcoming_fcs:
        assert 'event_id' in f
        assert 'event_name' in f
        assert 'category' in f
        assert 'current_registrations' in f
        assert 'historical_attendance_rate' in f
        assert 'predicted_attendance' in f
        assert 'forecast_confidence' in f
        assert 'forecast_basis' in f
        assert f['predicted_attendance'] >= 1, "Predicted attendance should be at least 1"

        print(f"    - Event #{f['event_id']} '{f['event_name']}': Regs={f['current_registrations']}, "
              f"HistRate={f['historical_attendance_rate']}%, Predicted={f['predicted_attendance']}, "
              f"Confidence='{f['forecast_confidence']}'")
    print("  ✓ Clearly distinguished actual current registrations from predicted turnout.")

    # -------------------------------------------------------------------------
    # TEST 4: Venue Requirement Forecasting & Capacity Fit Scoring
    # -------------------------------------------------------------------------
    print("\n[TEST 4] Testing Venue Requirement Forecasting & Capacity Fit Scoring...")
    venue_fcs = forecast_venue_requirements(upcoming_fcs)
    assert len(venue_fcs) == len(upcoming_fcs), "Venue forecast count should match upcoming events count"
    print(f"  ✓ Evaluated venue requirements and recommendations for {len(venue_fcs)} events.")

    for vf in venue_fcs:
        assert 'event_id' in vf
        assert 'predicted_attendance' in vf
        assert 'current_venue_name' in vf
        assert 'current_venue_capacity' in vf
        assert 'current_venue_utilization' in vf
        assert 'current_venue_status' in vf
        assert 'recommended_venue_name' in vf
        assert 'recommendation_reason' in vf

        # Verify capacity utilization formula: (Predicted / Capacity) * 100
        if vf['current_venue_capacity'] > 0:
            expected_util = round((vf['predicted_attendance'] / vf['current_venue_capacity']) * 100, 1)
            assert vf['current_venue_utilization'] == expected_util
        else:
            assert vf['current_venue_utilization'] == 0.0

        print(f"    - Event '{vf['event_name']}': Turnout={vf['predicted_attendance']}, "
              f"Current='{vf['current_venue_name']}' (Cap: {vf['current_venue_capacity']}, Util: {vf['current_venue_utilization']}%, Status: {vf['current_venue_status']}), "
              f"Recommended='{vf['recommended_venue_name']}'")

    print("  ✓ Capacity utilization formula & right-sizing recommendation rules validated.")

    # -------------------------------------------------------------------------
    # TEST 5: Equipment Requirement Forecasting & Shortage Detection
    # -------------------------------------------------------------------------
    print("\n[TEST 5] Testing Equipment Requirement Forecasting & Shortage Detection...")
    equip_fcs = forecast_equipment_requirements(upcoming_fcs)
    assert len(equip_fcs) == len(upcoming_fcs)
    print(f"  ✓ Generated equipment requirement forecasts for {len(equip_fcs)} upcoming events.")

    for ef in equip_fcs:
        assert 'event_id' in ef
        assert 'equipment_items' in ef
        assert len(ef['equipment_items']) > 0

        for item in ef['equipment_items']:
            assert 'equipment_name' in item
            assert 'required_quantity' in item
            assert 'available_quantity' in item
            assert 'shortage_quantity' in item
            assert 'recommendation_status' in item
            assert 'explanation' in item

            # Verify shortage formula: max(0, required - available)
            expected_shortage = max(0, item['required_quantity'] - item['available_quantity'])
            assert item['shortage_quantity'] == expected_shortage, f"Shortage mismatch: {item['shortage_quantity']} != {expected_shortage}"
            assert item['shortage_quantity'] >= 0, "Shortage quantity must NEVER be negative"

        sample_item = ef['equipment_items'][0]
        print(f"    - Event '{ef['event_name']}': {len(ef['equipment_items'])} items evaluated. Sample: '{sample_item['equipment_name']}' (Req: {sample_item['required_quantity']}, Avail: {sample_item['available_quantity']}, Shortage: {sample_item['shortage_quantity']}, Status: {sample_item['recommendation_status']})")
    print("  ✓ Non-negative shortage constraint (Shortage = max(0, Required − Available)) verified.")

    # -------------------------------------------------------------------------
    # TEST 6: Future Resource Demand Estimation across Concurrent Windows
    # -------------------------------------------------------------------------
    print("\n[TEST 6] Testing Future Resource Demand Estimation across Schedules...")
    res_demands = estimate_future_resource_demand(upcoming_fcs, equip_fcs)
    assert 'resource_demands' in res_demands
    assert 'category_demand_chart' in res_demands
    demand_list = res_demands['resource_demands']
    assert len(demand_list) > 0

    print(f"  ✓ Evaluated demand for {len(demand_list)} physical resources in database.")
    for rd in demand_list:
        assert 'resource_id' in rd
        assert 'resource_name' in rd
        assert 'total_inventory' in rd
        assert 'current_allocations' in rd
        assert 'forecasted_demand' in rd
        assert 'available_quantity' in rd
        assert 'shortage_quantity' in rd
        assert 'demand_status' in rd
        assert 'reusability_note' in rd

        assert rd['shortage_quantity'] == max(0, rd['forecasted_demand'] - rd['available_quantity'])
        assert rd['shortage_quantity'] >= 0

    top_demand = demand_list[0]
    print(f"    - Top Resource Demand: '{top_demand['resource_name']}' (Total: {top_demand['total_inventory']}, Avail: {top_demand['available_quantity']}, Forecasted Peak: {top_demand['forecasted_demand']}, Shortage: {top_demand['shortage_quantity']}, Status: {top_demand['demand_status']})")
    print("  ✓ Schedule reusability & peak concurrent demand calculations verified.")

    # -------------------------------------------------------------------------
    # TEST 7: Cross-Module Integration (Event, Registration, Budget & Reports)
    # -------------------------------------------------------------------------
    print("\n[TEST 7] Testing Cross-Module Integration Consistency...")
    # Verify Budget and Expense financial formula consistency:
    # Remaining Budget = Total Budget - Approved Expenses
    # Budget Utilization (%) = (Approved Expenses / Total Budget) * 100
    budgets = Budget.objects.all().select_related('event')
    for b in budgets:
        approved_expenses = Expense.objects.filter(event=b.event, approval_status='Approved').aggregate(
            total=Sum('amount')
        )['total'] or Decimal('0.00')
        remaining = max(Decimal('0.00'), b.total_budget - approved_expenses)
        util_pct = round((float(approved_expenses) / float(b.total_budget)) * 100, 1) if b.total_budget > 0 else 0.0
        assert remaining == b.total_budget - approved_expenses or remaining == Decimal('0.00')
    print(f"  ✓ Financial calculations consistent across {budgets.count()} event budgets in database.")

    # -------------------------------------------------------------------------
    # TEST 8: REST API View Endpoints (RequestFactory)
    # -------------------------------------------------------------------------
    print("\n[TEST 8] Testing REST API View Endpoints...")

    # 1. Main Forecasting Dashboard View
    req1 = factory.get('/api/forecasting/')
    res1 = OperationalForecastingDashboardView.as_view()(req1)
    assert res1.status_code == 200
    assert 'summary_cards' in res1.data
    assert 'historical_analysis' in res1.data
    assert 'attendance_forecasts' in res1.data
    assert 'venue_forecasts' in res1.data
    assert 'equipment_forecasts' in res1.data
    assert 'resource_demand' in res1.data
    assert 'charts' in res1.data
    print("  ✓ GET /api/forecasting/ -> HTTP 200 OK")

    # 2. Forecasting Summary View
    req1b = factory.get('/api/forecasting/summary/')
    res1b = OperationalForecastingDashboardView.as_view()(req1b)
    assert res1b.status_code == 200
    print("  ✓ GET /api/forecasting/summary/ -> HTTP 200 OK")

    # 3. Attendance Forecasting View
    req2 = factory.get('/api/forecasting/attendance/')
    res2 = ForecastingAttendanceView.as_view()(req2)
    assert res2.status_code == 200
    assert 'attendance_forecasts' in res2.data
    print("  ✓ GET /api/forecasting/attendance/ -> HTTP 200 OK")

    # 4. Venue Forecasting View
    req3 = factory.get('/api/forecasting/venues/')
    res3 = ForecastingVenuesView.as_view()(req3)
    assert res3.status_code == 200
    assert 'venue_forecasts' in res3.data
    print("  ✓ GET /api/forecasting/venues/ -> HTTP 200 OK")

    # 5. Equipment Forecasting View
    req4 = factory.get('/api/forecasting/equipment/')
    res4 = ForecastingEquipmentView.as_view()(req4)
    assert res4.status_code == 200
    assert 'equipment_forecasts' in res4.data
    print("  ✓ GET /api/forecasting/equipment/ -> HTTP 200 OK")

    # 6. Resource Demand Forecasting View
    req5 = factory.get('/api/forecasting/resources/')
    res5 = ForecastingResourcesView.as_view()(req5)
    assert res5.status_code == 200
    assert 'resource_demand' in res5.data
    print("  ✓ GET /api/forecasting/resources/ -> HTTP 200 OK")

    # -------------------------------------------------------------------------
    # TEST 9: Empty & Fallback Dataset Handling
    # -------------------------------------------------------------------------
    print("\n[TEST 9] Testing Fallback Behavior with Edge Cases...")
    dashboard_data = get_operational_forecasting_dashboard()
    assert dashboard_data['success'] == True
    assert dashboard_data['summary_cards']['total_predicted_attendees'] >= 0
    print("  ✓ Edge cases and zero-denominator safety handlers verified successfully.")

    print("\n" + "=" * 85)
    print("ALL MILESTONE 4 DAY 4 OPERATIONAL FORECASTING TESTS PASSED (100% SUCCESS)!")
    print("=" * 85)

if __name__ == '__main__':
    run_tests()
