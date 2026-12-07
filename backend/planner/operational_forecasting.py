"""
EventSphere - Operational Forecasting Engine
Milestone 4 - Day 4

Provides comprehensive operational forecasting algorithms for:
1. Historical Event Attendance Analysis & Conversion Rates
2. Expected Attendee Estimation for Upcoming Events
3. Venue Requirement Forecasting & Capacity Fit Scoring
4. Equipment Requirement Forecasting & Shortage Detection
5. Future Resource Demand Estimation across Concurrent Windows
6. Forecasting Analytics Charts & Consolidated Dashboard Payloads
"""

import math
from decimal import Decimal
from datetime import datetime, timedelta
from django.utils import timezone
from django.db.models import Sum, Count, Q
from .models import Event, Venue, Resource, ResourceAllocation, Attendee, Ticket, Attendance, Budget, Expense


def analyze_historical_attendance():
    """
    Analyzes completed/past events from the database.
    Calculates registrations, actual check-in attendance, and conversion rates.
    Formula: Attendance Rate (%) = (Actual Attendees / Registered Attendees) * 100
    """
    now = timezone.now()
    
    # Completed events: explicit 'Completed' status OR past end date
    historical_events_qs = Event.objects.filter(
        Q(status='Completed') | Q(end_at__lt=now)
    ).exclude(status='Cancelled').select_related('venue').prefetch_related('attendees', 'attendances').order_by('start_at')

    historical_records = []
    category_map = {}
    total_past_registrations = 0
    total_past_actual_attendance = 0

    for ev in historical_events_qs:
        regs_count = ev.attendees.count()
        confirmed_count = ev.attendees.filter(
            status__in=['Confirmed', 'Checked In', 'Attended', 'Registered']
        ).count()

        # Actual attendance count: checked-in via Attendance model OR Attendee status
        checkins_att_model = Attendance.objects.filter(event=ev, status='PRESENT').count()
        checkins_attendee_model = ev.attendees.filter(status__in=['Checked In', 'Attended']).count()
        actual_count = max(checkins_att_model, checkins_attendee_model)

        # Handle zero registrations safely
        if regs_count > 0:
            att_rate = round((actual_count / regs_count) * 100, 1)
        else:
            att_rate = 0.0

        record = {
            'event_id': ev.id,
            'name': ev.name,
            'category': ev.event_type or 'General',
            'date': ev.start_at.strftime('%Y-%m-%d') if ev.start_at else 'TBD',
            'date_str': ev.start_at.strftime('%d %b %Y') if ev.start_at else 'TBD',
            'venue_name': ev.venue.name if ev.venue else 'Unassigned',
            'venue_capacity': ev.venue.capacity if ev.venue else 0,
            'total_registrations': regs_count,
            'confirmed_registrations': confirmed_count,
            'actual_attendance': actual_count,
            'expected_attendees': ev.expected_attendees or 0,
            'attendance_rate': att_rate,
            'status': 'Completed' if ev.end_at and ev.end_at < now else ev.status
        }
        historical_records.append(record)

        total_past_registrations += regs_count
        total_past_actual_attendance += actual_count

        # Group by category
        cat = ev.event_type or 'General'
        if cat not in category_map:
            category_map[cat] = {
                'category': cat,
                'completed_events_count': 0,
                'total_registrations': 0,
                'total_actual_attendance': 0,
                'attendance_rates': []
            }
        category_map[cat]['completed_events_count'] += 1
        category_map[cat]['total_registrations'] += regs_count
        category_map[cat]['total_actual_attendance'] += actual_count
        if regs_count > 0:
            category_map[cat]['attendance_rates'].append(att_rate)

    # Calculate category summary averages
    category_summary = []
    for cat, data in sorted(category_map.items()):
        if data['total_registrations'] > 0:
            avg_cat_rate = round((data['total_actual_attendance'] / data['total_registrations']) * 100, 1)
        elif data['attendance_rates']:
            avg_cat_rate = round(sum(data['attendance_rates']) / len(data['attendance_rates']), 1)
        else:
            avg_cat_rate = 0.0

        avg_attendees = round(data['total_actual_attendance'] / data['completed_events_count'], 1) if data['completed_events_count'] > 0 else 0.0

        category_summary.append({
            'category': cat,
            'completed_events_count': data['completed_events_count'],
            'total_registrations': data['total_registrations'],
            'total_actual_attendance': data['total_actual_attendance'],
            'average_attendance_rate': avg_cat_rate,
            'avg_attendees_per_event': avg_attendees
        })

    # Overall historical rate
    if total_past_registrations > 0:
        overall_historical_rate = round((total_past_actual_attendance / total_past_registrations) * 100, 1)
    else:
        overall_historical_rate = 0.0

    return {
        'historical_events': historical_records,
        'category_summary': category_summary,
        'overall_historical_rate': overall_historical_rate,
        'total_historical_events': len(historical_records),
        'total_past_registrations': total_past_registrations,
        'total_past_actual_attendance': total_past_actual_attendance
    }


def estimate_upcoming_attendance(historical_data=None):
    """
    Estimates expected attendees for upcoming events using historical event conversion patterns.
    Formula: Predicted Attendees = Current Registrations * Historical Attendance Rate
    Fallback: When historical data is sparse, clearly labeled baseline estimate is applied.
    """
    if historical_data is None:
        historical_data = analyze_historical_attendance()

    now = timezone.now()
    category_rates = {c['category']: c['average_attendance_rate'] for c in historical_data['category_summary'] if c['average_attendance_rate'] > 0}
    overall_rate = historical_data['overall_historical_rate'] if historical_data['overall_historical_rate'] > 0 else 75.0

    # Query upcoming events (end_at >= now or status in Scheduled/Confirmed)
    upcoming_events_qs = Event.objects.filter(
        Q(end_at__gte=now) | Q(end_at__isnull=True)
    ).exclude(status__in=['Completed', 'Cancelled']).select_related('venue').prefetch_related('attendees').order_by('start_at')

    # If no upcoming events in future, include scheduled/confirmed events
    if not upcoming_events_qs.exists():
        upcoming_events_qs = Event.objects.filter(
            status__in=['Scheduled', 'Confirmed', 'In Progress']
        ).select_related('venue').prefetch_related('attendees').order_by('start_at')

    forecasts = []

    for ev in upcoming_events_qs:
        regs_count = ev.attendees.filter(status__in=['Confirmed', 'Checked In', 'Attended', 'Registered']).count()
        total_regs = ev.attendees.count()
        cat = ev.event_type or 'General'

        # Determine appropriate conversion rate & confidence level
        if cat in category_rates and category_rates[cat] > 0:
            applied_rate = category_rates[cat]
            confidence = 'High (Category Historical Data)'
            confidence_badge = 'high'
        elif historical_data['overall_historical_rate'] > 0:
            applied_rate = historical_data['overall_historical_rate']
            confidence = 'Moderate (Global Average)'
            confidence_badge = 'moderate'
        else:
            applied_rate = 75.0  # Industry standard fallback conversion rate
            confidence = 'Baseline Estimate (Insufficient History)'
            confidence_badge = 'baseline'

        # Calculation of Predicted Attendees
        expected_target = ev.expected_attendees or 0
        if regs_count > 0:
            predicted = max(1, round(regs_count * (applied_rate / 100.0)))
            forecast_basis = f"Current Registrations ({regs_count}) × Historical Conversion ({applied_rate}%)"
        elif expected_target > 0:
            predicted = max(1, round(expected_target * (applied_rate / 100.0)))
            forecast_basis = f"Planned Target ({expected_target}) × Conversion ({applied_rate}%)"
        else:
            predicted = 50
            forecast_basis = "Conservative Baseline (No Registrations / Target Yet)"

        forecasts.append({
            'event_id': ev.id,
            'event_name': ev.name,
            'category': cat,
            'start_at': ev.start_at.isoformat() if ev.start_at else None,
            'end_at': ev.end_at.isoformat() if ev.end_at else None,
            'date_str': ev.start_at.strftime('%d %b %Y') if ev.start_at else 'TBD',
            'time_str': f"{ev.start_at.strftime('%I:%M%p')} - {ev.end_at.strftime('%I:%M%p')}" if ev.start_at and ev.end_at else 'TBD',
            'current_registrations': regs_count,
            'total_registrations': total_regs,
            'expected_target_attendees': expected_target,
            'historical_attendance_rate': applied_rate,
            'predicted_attendance': predicted,
            'forecast_confidence': confidence,
            'confidence_badge': confidence_badge,
            'forecast_basis': forecast_basis,
            'venue_id': ev.venue_id,
            'venue_name': ev.venue.name if ev.venue else 'Unassigned',
            'venue_capacity': ev.venue.capacity if ev.venue else 0,
            'status': ev.status
        })

    return forecasts


def forecast_venue_requirements(upcoming_forecasts=None):
    """
    Forecasts venue capacity requirements for upcoming events using predicted attendees.
    Identifies capacity shortfalls, excessive waste, and recommends suitable non-conflicting venues.
    Capacity Utilization (%) = (Predicted Attendees / Venue Capacity) * 100
    """
    if upcoming_forecasts is None:
        upcoming_forecasts = estimate_upcoming_attendance()

    all_venues = list(Venue.objects.all().prefetch_related('events'))
    venue_forecasts = []

    for item in upcoming_forecasts:
        ev_id = item['event_id']
        predicted = item['predicted_attendance']
        start = datetime.fromisoformat(item['start_at']) if item.get('start_at') else None
        end = datetime.fromisoformat(item['end_at']) if item.get('end_at') else None

        current_v_id = item['venue_id']
        current_v_name = item['venue_name']
        current_v_cap = item['venue_capacity']

        # Evaluate current venue
        has_overlap = False
        current_venue_obj = next((v for v in all_venues if v.id == current_v_id), None)
        if current_venue_obj and start and end:
            overlap_qs = current_venue_obj.events.exclude(id=ev_id).exclude(status='Cancelled').filter(
                start_at__lt=end,
                end_at__gt=start
            )
            has_overlap = overlap_qs.exists()

        if current_v_cap > 0:
            current_utilization = round((predicted / current_v_cap) * 100, 1)
        else:
            current_utilization = 0.0

        # Status of current venue
        if not current_venue_obj:
            current_status = 'Unassigned Venue'
            status_badge = 'warning'
        elif has_overlap:
            current_status = 'Schedule Conflict'
            status_badge = 'critical'
        elif predicted > current_v_cap:
            current_status = 'Capacity Deficit'
            status_badge = 'critical'
        elif current_utilization < 25.0:
            current_status = 'Excessive Waste'
            status_badge = 'warning'
        else:
            current_status = 'Optimal Fit'
            status_badge = 'success'

        # Candidate venue recommendations
        candidate_recommendations = []
        for ven in all_venues:
            v_cap = ven.capacity or 0
            is_same = (ven.id == current_v_id)

            # Check overlap on proposed dates
            v_overlap = False
            if start and end:
                v_overlap = ven.events.exclude(id=ev_id).exclude(status='Cancelled').filter(
                    start_at__lt=end,
                    end_at__gt=start
                ).exists()

            v_util = round((predicted / v_cap) * 100, 1) if v_cap > 0 else 0.0

            # Scoring algorithm (0 - 100)
            if v_overlap:
                score = 10
                rec_status = 'Unavailable (Conflict)'
                reason = "Overlapping booking exists on event date."
            elif v_cap < predicted:
                score = 25
                rec_status = 'Insufficient Capacity'
                shortfall = predicted - v_cap
                reason = f"Capacity shortfall: venue has {v_cap} seats, predicted {predicted} (deficit of {shortfall})."
            elif is_same and not has_overlap and predicted <= v_cap:
                score = 98
                rec_status = 'Currently Assigned (Verified)'
                reason = f"Current venue accommodates predicted {predicted} attendees at {v_util}% capacity."
            else:
                # Available without overlap: score based on occupancy fitness
                if 50.0 <= v_util <= 90.0:
                    score = 95
                    reason = f"Optimal capacity fit ({v_util}% occupancy). Zero schedule conflicts."
                elif 35.0 <= v_util < 50.0:
                    score = 85
                    reason = f"Comfortable spacing ({v_util}% occupancy) with reserve room."
                elif v_util > 90.0:
                    score = 75
                    reason = f"High density ({v_util}% occupancy). Close to maximum capacity."
                else:
                    score = 65
                    reason = f"Oversized venue ({v_util}% occupancy). Substantial unused space."
                rec_status = 'Recommended'

            candidate_recommendations.append({
                'venue_id': ven.id,
                'venue_name': ven.name,
                'location': ven.location,
                'capacity': v_cap,
                'predicted_utilization': v_util,
                'score': score,
                'has_conflict': v_overlap,
                'recommendation_status': rec_status,
                'reason': reason
            })

        candidate_recommendations.sort(key=lambda x: x['score'], reverse=True)
        top_rec = candidate_recommendations[0] if candidate_recommendations else None

        venue_forecasts.append({
            'event_id': ev_id,
            'event_name': item['event_name'],
            'category': item['category'],
            'date_str': item['date_str'],
            'predicted_attendance': predicted,
            'current_venue_id': current_v_id,
            'current_venue_name': current_v_name,
            'current_venue_capacity': current_v_cap,
            'current_venue_utilization': current_utilization,
            'current_venue_status': current_status,
            'status_badge': status_badge,
            'recommended_venue_id': top_rec['venue_id'] if top_rec else None,
            'recommended_venue_name': top_rec['venue_name'] if top_rec else 'None Available',
            'recommended_venue_capacity': top_rec['capacity'] if top_rec else 0,
            'recommended_venue_utilization': top_rec['predicted_utilization'] if top_rec else 0.0,
            'recommendation_reason': top_rec['reason'] if top_rec else 'No venues configured.',
            'all_candidates': candidate_recommendations
        })

    return venue_forecasts


def forecast_equipment_requirements(upcoming_forecasts=None):
    """
    Forecasts equipment needed for upcoming events using predicted attendance and category rules.
    Calculates: Shortage Quantity = max(0, Required Quantity - Available Quantity)
    Never displays negative shortages.
    """
    if upcoming_forecasts is None:
        upcoming_forecasts = estimate_upcoming_attendance()

    all_resources = list(Resource.objects.all())
    equipment_forecasts = []

    for ev in upcoming_forecasts:
        predicted = ev['predicted_attendance']
        category = ev['category']

        # Rule-based requirement calculation derived from predicted attendance
        requirements_spec = [
            {
                'keyword': 'chair',
                'name': 'Conference Chairs',
                'category': 'Furniture',
                'required': predicted,
                'explanation': f"1 chair per predicted attendee ({predicted} units)"
            },
            {
                'keyword': 'projector',
                'name': 'Projector',
                'category': 'Audio-Visual',
                'required': max(1, math.ceil(predicted / 150)),
                'explanation': f"1 high-lumen display projector per 150 attendees ({max(1, math.ceil(predicted / 150))} units)"
            },
            {
                'keyword': 'microphone',
                'name': 'Microphone',
                'category': 'Audio-Visual',
                'required': max(2, 2 + math.ceil(predicted / 100)),
                'explanation': f"2 stage mics + 1 audience Q&A mic per 100 attendees ({max(2, 2 + math.ceil(predicted / 100))} units)"
            },
            {
                'keyword': 'sound',
                'name': 'Sound System',
                'category': 'Audio-Visual',
                'required': 1 if predicted < 200 else 2,
                'explanation': f"Acoustic amplification system suitable for {predicted} attendees"
            },
            {
                'keyword': 'laptop',
                'name': 'Laptop / IT Equipment',
                'category': 'IT Equipment',
                'required': max(2, 2 + (math.ceil(predicted / 25) if 'Workshop' in category or 'Hackathon' in category else 0)),
                'explanation': "Presentation and event coordination terminals"
            },
            {
                'keyword': 'podium',
                'name': 'Executive Podiums',
                'category': 'Furniture',
                'required': 1 if predicted >= 20 else 0,
                'explanation': "Stage speaking rostrum"
            },
            {
                'keyword': 'router',
                'name': 'High-Speed Wi-Fi Routers',
                'category': 'IT Equipment',
                'required': max(1, math.ceil(predicted / 60)),
                'explanation': f"Dual-band access points (1 per 60 active devices: {max(1, math.ceil(predicted / 60))} units)"
            },
            {
                'keyword': 'desk',
                'name': 'Registration Desk Units',
                'category': 'Furniture',
                'required': max(1, math.ceil(predicted / 75)),
                'explanation': f"Front-desk check-in desks (1 per 75 expected check-ins: {max(1, math.ceil(predicted / 75))} units)"
            }
        ]

        event_items = []
        for req in requirements_spec:
            if req['required'] <= 0:
                continue

            # Find matching resource in DB
            matched_res = next(
                (r for r in all_resources if req['keyword'] in r.name.lower() or req['name'].lower() in r.name.lower()),
                None
            )

            if matched_res:
                res_id = matched_res.id
                actual_name = matched_res.name
                res_cat = matched_res.resource_type or req['category']
                total_qty = matched_res.quantity
                avail_qty = matched_res.available_quantity
            else:
                res_id = None
                actual_name = req['name']
                res_cat = req['category']
                total_qty = 0
                avail_qty = 0

            shortage = max(0, req['required'] - avail_qty)

            if shortage == 0:
                status = 'Sufficient Inventory'
                status_badge = 'success'
            elif shortage <= math.ceil(req['required'] * 0.25):
                status = 'Low Shortage'
                status_badge = 'warning'
            else:
                status = 'Critical Shortage'
                status_badge = 'critical'

            item_data = {
                'resource_id': res_id,
                'equipment_name': actual_name,
                'category': res_cat,
                'required_quantity': req['required'],
                'available_quantity': avail_qty,
                'total_inventory': total_qty,
                'shortage_quantity': shortage,
                'recommendation_status': status,
                'status_badge': status_badge,
                'explanation': req['explanation']
            }
            event_items.append(item_data)

        equipment_forecasts.append({
            'event_id': ev['event_id'],
            'event_name': ev['event_name'],
            'category': ev['category'],
            'predicted_attendance': predicted,
            'date_str': ev['date_str'],
            'equipment_items': event_items,
            'total_shortages_count': len([i for i in event_items if i['shortage_quantity'] > 0])
        })

    return equipment_forecasts


def estimate_future_resource_demand(upcoming_forecasts=None, equipment_forecasts=None):
    """
    Estimates aggregated future demand for physical resources across all upcoming events.
    Compares demand with total inventory and currently available inventory.
    Evaluates concurrent vs non-overlapping schedules for reusability.
    """
    if upcoming_forecasts is None:
        upcoming_forecasts = estimate_upcoming_attendance()
    if equipment_forecasts is None:
        equipment_forecasts = forecast_equipment_requirements(upcoming_forecasts)

    all_resources = Resource.objects.all().order_by('name')
    resource_demand_map = {}

    # Initialize resource map
    for r in all_resources:
        alloc_qty = max(0, r.quantity - r.available_quantity)
        resource_demand_map[r.id] = {
            'resource_id': r.id,
            'name': r.name,
            'category': r.resource_type or 'Equipment',
            'total_inventory': r.quantity,
            'current_allocations': alloc_qty,
            'available_quantity': r.available_quantity,
            'total_forecasted_demand': 0,
            'peak_concurrent_demand': 0,
            'events_demanding': []
        }

    # Aggregate demand from upcoming event equipment forecasts
    for ev_eq in equipment_forecasts:
        ev_id = ev_eq['event_id']
        ev_name = ev_eq['event_name']
        ev_forecast = next((f for f in upcoming_forecasts if f['event_id'] == ev_id), None)
        start_dt = datetime.fromisoformat(ev_forecast['start_at']) if ev_forecast and ev_forecast.get('start_at') else None
        end_dt = datetime.fromisoformat(ev_forecast['end_at']) if ev_forecast and ev_forecast.get('end_at') else None

        for item in ev_eq['equipment_items']:
            rid = item['resource_id']
            if rid and rid in resource_demand_map:
                resource_demand_map[rid]['total_forecasted_demand'] += item['required_quantity']
                resource_demand_map[rid]['events_demanding'].append({
                    'event_id': ev_id,
                    'event_name': ev_name,
                    'required_quantity': item['required_quantity'],
                    'start_at': start_dt,
                    'end_at': end_dt
                })

    demand_results = []
    category_demand_map = {}

    for rid, data in resource_demand_map.items():
        # Compute peak concurrent demand (checking overlaps among demanding events)
        demands = data['events_demanding']
        if not demands:
            peak_concurrent = 0
            reusable_note = "No upcoming demand forecasted."
        elif len(demands) == 1:
            peak_concurrent = demands[0]['required_quantity']
            reusable_note = "Single upcoming event."
        else:
            # Check for simultaneous schedule collisions
            max_concurrent = 0
            for i, d1 in enumerate(demands):
                cur_sum = d1['required_quantity']
                for j, d2 in enumerate(demands):
                    if i != j and d1['start_at'] and d2['start_at'] and d1['end_at'] and d2['end_at']:
                        if d1['start_at'] < d2['end_at'] and d1['end_at'] > d2['start_at']:
                            cur_sum += d2['required_quantity']
                if cur_sum > max_concurrent:
                    max_concurrent = cur_sum
            peak_concurrent = max(max_concurrent, max(d['required_quantity'] for d in demands))
            if peak_concurrent < data['total_forecasted_demand']:
                reusable_note = f"Shared across {len(demands)} staggered events (peak concurrent: {peak_concurrent})."
            else:
                reusable_note = f"Concurrent demand from {len(demands)} overlapping events."

        data['peak_concurrent_demand'] = peak_concurrent
        forecasted = peak_concurrent

        shortage = max(0, forecasted - data['available_quantity'])

        if shortage > 0:
            status = 'Critical Shortage'
            status_badge = 'critical'
        elif forecasted > data['available_quantity'] * 0.8:
            status = 'High Demand'
            status_badge = 'warning'
        else:
            status = 'Normal'
            status_badge = 'success'

        demand_record = {
            'resource_id': data['resource_id'],
            'resource_name': data['name'],
            'resource_category': data['category'],
            'total_inventory': data['total_inventory'],
            'current_allocations': data['current_allocations'],
            'available_quantity': data['available_quantity'],
            'forecasted_demand': forecasted,
            'total_cumulative_demand': data['total_forecasted_demand'],
            'shortage_quantity': shortage,
            'demand_status': status,
            'status_badge': status_badge,
            'reusability_note': reusable_note,
            'events_count': len(demands)
        }
        demand_results.append(demand_record)

        # Aggregate by category for charts
        cat = data['category']
        if cat not in category_demand_map:
            category_demand_map[cat] = {
                'category': cat,
                'total_inventory': 0,
                'current_allocations': 0,
                'available_quantity': 0,
                'forecasted_demand': 0,
                'shortage_quantity': 0
            }
        category_demand_map[cat]['total_inventory'] += data['total_inventory']
        category_demand_map[cat]['current_allocations'] += data['current_allocations']
        category_demand_map[cat]['available_quantity'] += data['available_quantity']
        category_demand_map[cat]['forecasted_demand'] += forecasted
        category_demand_map[cat]['shortage_quantity'] += shortage

    demand_results.sort(key=lambda x: (x['shortage_quantity'], x['forecasted_demand']), reverse=True)

    category_demand_chart = [
        data for cat, data in sorted(category_demand_map.items())
    ]

    return {
        'resource_demands': demand_results,
        'category_demand_chart': category_demand_chart
    }


def generate_forecasting_charts_payload(historical_data, upcoming_forecasts, venue_forecasts, resource_demand_data):
    """
    Constructs data payloads for the 4 core interactive forecasting charts:
    Chart 1 - Historical Attendance Trends (Line chart)
    Chart 2 - Expected vs Registered Attendees (Bar chart)
    Chart 3 - Venue Capacity Forecast (Bar chart)
    Chart 4 - Future Resource Demand (Bar chart)
    """
    # Chart 1: Historical Attendance Trends
    chart_1_historical_trends = [
        {
            'event_name': ev['name'][:18] + '...' if len(ev['name']) > 18 else ev['name'],
            'full_name': ev['name'],
            'date': ev['date_str'],
            'registrations': ev['total_registrations'],
            'actual_attendance': ev['actual_attendance'],
            'attendance_rate': ev['attendance_rate']
        }
        for ev in historical_data['historical_events']
    ]

    # Chart 2: Expected vs Registered Attendees
    chart_2_attendance_comparison = [
        {
            'event_name': ev['event_name'][:18] + '...' if len(ev['event_name']) > 18 else ev['event_name'],
            'full_name': ev['event_name'],
            'current_registrations': ev['current_registrations'],
            'predicted_attendance': ev['predicted_attendance'],
            'planned_target': ev['expected_target_attendees']
        }
        for ev in upcoming_forecasts
    ]

    # Chart 3: Venue Capacity Forecast
    chart_3_venue_capacity = [
        {
            'event_name': vf['event_name'][:16] + '...' if len(vf['event_name']) > 16 else vf['event_name'],
            'full_name': vf['event_name'],
            'predicted_attendance': vf['predicted_attendance'],
            'venue_name': vf['recommended_venue_name'] or vf['current_venue_name'],
            'venue_capacity': vf['recommended_venue_capacity'] or vf['current_venue_capacity'],
            'utilization_pct': vf['recommended_venue_utilization'] or vf['current_venue_utilization']
        }
        for vf in venue_forecasts
    ]

    # Chart 4: Future Resource Demand by Category
    chart_4_resource_demand = resource_demand_data['category_demand_chart']

    return {
        'historical_attendance_trends': chart_1_historical_trends,
        'attendance_comparison': chart_2_attendance_comparison,
        'venue_capacity_forecast': chart_3_venue_capacity,
        'resource_demand_by_category': chart_4_resource_demand
    }


def get_operational_forecasting_dashboard():
    """
    Consolidated orchestrator aggregating all operational forecasting data:
    1. Historical Analysis
    2. Upcoming Attendance Estimates
    3. Venue Forecasts
    4. Equipment Forecasts
    5. Resource Demand
    6. Summary KPI Cards
    7. Analytics Charts
    """
    now = timezone.now()

    historical = analyze_historical_attendance()
    upcoming_att = estimate_upcoming_attendance(historical)
    venue_fcs = forecast_venue_requirements(upcoming_att)
    equip_fcs = forecast_equipment_requirements(upcoming_att)
    resource_demands = estimate_future_resource_demand(upcoming_att, equip_fcs)

    charts = generate_forecasting_charts_payload(historical, upcoming_att, venue_fcs, resource_demands)

    # Calculate overall summary metrics
    total_predicted = sum(ev['predicted_attendance'] for ev in upcoming_att)
    venue_shortfalls = len([v for v in venue_fcs if v['current_venue_status'] in ['Capacity Deficit', 'Schedule Conflict', 'Unassigned Venue']])
    equipment_shortages = sum(e['total_shortages_count'] for e in equip_fcs)
    critical_resources = len([r for r in resource_demands['resource_demands'] if r['demand_status'] == 'Critical Shortage'])

    summary_cards = {
        'total_historical_events': historical['total_historical_events'],
        'overall_historical_rate': historical['overall_historical_rate'],
        'upcoming_events_count': len(upcoming_att),
        'total_predicted_attendees': total_predicted,
        'venue_shortfalls_count': venue_shortfalls,
        'equipment_shortages_count': equipment_shortages,
        'critical_resource_bottlenecks': critical_resources
    }

    return {
        'success': True,
        'timestamp': now.isoformat(),
        'summary_cards': summary_cards,
        'historical_analysis': historical,
        'attendance_forecasts': upcoming_att,
        'venue_forecasts': venue_fcs,
        'equipment_forecasts': equip_fcs,
        'resource_demand': resource_demands['resource_demands'],
        'charts': charts
    }
