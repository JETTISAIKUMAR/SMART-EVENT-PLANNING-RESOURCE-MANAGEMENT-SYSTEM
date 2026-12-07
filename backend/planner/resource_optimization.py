"""
EventSphere - Resource Utilization Optimization Engine
Milestone 4 - Day 3

Provides comprehensive algorithms and analytics for:
1. Venue and Resource Availability Tracking
2. Utilization Calculations with Status Thresholds
3. Unused Resource Detection
4. Booking & Over-Allocation Conflict Detection
5. Intelligent Event-Driven Resource & Venue Recommendations
6. Optimization Analytics & Visualization Payloads
"""

from decimal import Decimal
from datetime import datetime, timedelta
from django.utils import timezone
from django.db.models import Sum, Count, Q
from django.db import transaction
from .models import Event, Venue, Resource, ResourceAllocation


def calculate_utilization_status(utilization_pct):
    """
    Returns standardized utilization status and badge color classification.
    Thresholds:
      0%: Unused
      1% - 39.9%: Low Utilization
      40% - 74.9%: Moderate Utilization
      75% - 99.9%: High Utilization
      100%+: Fully Utilized
    """
    if utilization_pct <= 0.0:
        return {
            'status': 'Unused',
            'badge': 'unused',
            'color': '#64748B',
            'bg': '#F1F5F9',
            'severity': 'neutral'
        }
    elif utilization_pct < 40.0:
        return {
            'status': 'Low Utilization',
            'badge': 'low',
            'color': '#059669',
            'bg': '#ECFDF5',
            'severity': 'low'
        }
    elif utilization_pct < 75.0:
        return {
            'status': 'Moderate Utilization',
            'badge': 'moderate',
            'color': '#2563EB',
            'bg': '#EFF6FF',
            'severity': 'moderate'
        }
    elif utilization_pct < 100.0:
        return {
            'status': 'High Utilization',
            'badge': 'high',
            'color': '#D97706',
            'bg': '#FFFBEB',
            'severity': 'high'
        }
    else:
        return {
            'status': 'Fully Utilized',
            'badge': 'full',
            'color': '#BE123C',
            'bg': '#FFF1F2',
            'severity': 'critical'
        }


def get_resource_optimization_data(selected_event_id=None):
    """
    Aggregates full optimization dataset across venues, resources, allocations, and conflicts.
    Respects actual database records and relationships.
    """
    now = timezone.now()

    # 1. Base Querysets
    all_venues = Venue.objects.all().prefetch_related('events').order_by('name')
    all_resources = Resource.objects.all().prefetch_related('allocations__event').order_by('name')
    all_events = Event.objects.all().select_related('venue').order_by('start_at')

    # Pre-calculate active event allocations
    active_allocations = ResourceAllocation.objects.all().select_related('event', 'resource')

    # 2. Process Resource Utilization & Availability
    resource_records = []
    total_physical_units = 0
    total_allocated_units = 0
    total_available_units = 0
    unused_resources_list = []

    for res in all_resources:
        total_qty = res.quantity or 0
        total_physical_units += total_qty

        # Calculate actual allocated quantity from active allocations
        res_allocs = res.allocations.all()
        direct_alloc_sum = sum(a.quantity for a in res_allocs)

        # Baseline: If no ResourceAllocation rows exist, derive allocated from quantity - available_quantity
        derived_alloc = max(0, total_qty - res.available_quantity)
        effective_allocated = max(direct_alloc_sum, derived_alloc)

        # Ensure bounds safety (no negative availability, no over-allocation without flag)
        effective_available = max(0, total_qty - effective_allocated)
        total_allocated_units += effective_allocated
        total_available_units += effective_available

        # Utilization calculation
        utilization_pct = round((effective_allocated / total_qty) * 100, 1) if total_qty > 0 else 0.0
        util_info = calculate_utilization_status(utilization_pct)

        # Assigned events details
        assigned_events_info = []
        for a in res_allocs:
            if a.event:
                assigned_events_info.append({
                    'allocation_id': a.id,
                    'event_id': a.event.id,
                    'event_name': a.event.name,
                    'allocated_quantity': a.quantity,
                    'start_at': a.event.start_at.isoformat() if a.event.start_at else None,
                    'end_at': a.event.end_at.isoformat() if a.event.end_at else None,
                    'status': a.event.status
                })

        is_completely_unused = (effective_allocated == 0 and res.status in ['Available', 'Active'])
        is_large_surplus = (effective_available >= total_qty * 0.75 and total_qty > 0)

        record = {
            'id': res.id,
            'name': res.name,
            'category': res.resource_type or 'Equipment',
            'total_quantity': total_qty,
            'allocated_quantity': effective_allocated,
            'available_quantity': effective_available,
            'utilization_percentage': utilization_pct,
            'utilization_status': util_info['status'],
            'status_badge': util_info['badge'],
            'status_color': util_info['color'],
            'status_bg': util_info['bg'],
            'resource_status': res.status or 'Available',
            'is_unused': is_completely_unused,
            'is_large_surplus': is_large_surplus,
            'assigned_events_count': len(assigned_events_info),
            'assigned_events': assigned_events_info,
            'description': res.description or ''
        }
        resource_records.append(record)

        if is_completely_unused or (effective_allocated == 0 and res.status != 'Maintenance'):
            unused_resources_list.append(record)

    # 3. Process Venue Availability & Utilization
    venue_records = []
    for ven in all_venues:
        ven_events = ven.events.exclude(status='Cancelled').order_by('start_at')
        active_events = [e for e in ven_events if e.end_at and e.end_at >= now]
        completed_events = [e for e in ven_events if e.end_at and e.end_at < now]

        # Calculate average occupancy rate based on expected attendees vs venue capacity
        if ven.capacity and ven.capacity > 0 and ven_events.exists():
            avg_attendees = sum(e.expected_attendees for e in ven_events) / ven_events.count()
            occupancy_rate = min(100.0, round((avg_attendees / ven.capacity) * 100, 1))
        else:
            occupancy_rate = 0.0

        # Current booking status
        is_currently_booked = False
        current_event_name = None
        for e in ven_events:
            if e.start_at and e.end_at and e.start_at <= now <= e.end_at:
                is_currently_booked = True
                current_event_name = e.name
                break

        assigned_events_list = [
            {
                'id': e.id,
                'name': e.name,
                'start_at': e.start_at.isoformat() if e.start_at else None,
                'end_at': e.end_at.isoformat() if e.end_at else None,
                'date_str': e.start_at.strftime('%d %b %Y') if e.start_at else 'TBD',
                'time_str': f"{e.start_at.strftime('%I:%M %p')} - {e.end_at.strftime('%I:%M %p')}" if e.start_at and e.end_at else 'TBD',
                'expected_attendees': e.expected_attendees,
                'status': e.status
            }
            for e in ven_events
        ]

        next_event = active_events[0] if active_events else None

        venue_records.append({
            'id': ven.id,
            'name': ven.name,
            'location': ven.location or 'Main Campus',
            'capacity': ven.capacity or 0,
            'cost_per_day': float(ven.cost_per_day or 0.0),
            'availability_status': 'Booked' if is_currently_booked else (ven.availability_status or 'Available'),
            'is_currently_booked': is_currently_booked,
            'current_event': current_event_name,
            'total_events_assigned': ven_events.count(),
            'upcoming_events_count': len(active_events),
            'occupancy_rate': occupancy_rate,
            'next_booking_date': next_event.start_at.strftime('%d %b %Y') if next_event and next_event.start_at else None,
            'next_booking_time': f"{next_event.start_at.strftime('%I:%M %p')} - {next_event.end_at.strftime('%I:%M %p')}" if next_event and next_event.start_at and next_event.end_at else None,
            'assigned_events': assigned_events_list,
        })

    # 4. Conflict Detection System
    detected_conflicts = []
    conflict_counter = 1

    # A. Venue Schedule Overlaps (Same venue, overlapping dates/times)
    for ven in all_venues:
        v_events = list(ven.events.exclude(status='Cancelled').order_by('start_at'))
        for i in range(len(v_events)):
            for j in range(i + 1, len(v_events)):
                ev1 = v_events[i]
                ev2 = v_events[j]
                if ev1.start_at and ev1.end_at and ev2.start_at and ev2.end_at:
                    # Check overlap: (StartA < EndB) and (EndA > StartB)
                    if ev1.start_at < ev2.end_at and ev1.end_at > ev2.start_at:
                        detected_conflicts.append({
                            'id': f"CONF-V-SCHED-{conflict_counter}",
                            'conflict_type': 'Venue Schedule Overlap',
                            'severity': 'Critical',
                            'severity_badge': 'critical',
                            'entity_name': ven.name,
                            'entity_type': 'Venue',
                            'event_name': f"{ev1.name} & {ev2.name}",
                            'event_names': [ev1.name, ev2.name],
                            'event_date': ev1.start_at.strftime('%d %b %Y'),
                            'requested_quantity': f"{ev1.expected_attendees} + {ev2.expected_attendees}",
                            'available_quantity': ven.capacity,
                            'description': (
                                f"Schedule collision: '{ev1.name}' ({ev1.start_at.strftime('%d %b %I:%M%p')} - {ev1.end_at.strftime('%I:%M%p')}) "
                                f"overlaps with '{ev2.name}' ({ev2.start_at.strftime('%d %b %I:%M%p')} - {ev2.end_at.strftime('%I:%M%p')}) at {ven.name}."
                            ),
                            'conflict_status': 'Overbooked Schedule'
                        })
                        conflict_counter += 1

        # B. Venue Capacity Exceeded
        for ev in v_events:
            if ven.capacity and ev.expected_attendees > ven.capacity:
                detected_conflicts.append({
                    'id': f"CONF-V-CAP-{conflict_counter}",
                    'conflict_type': 'Venue Capacity Exceeded',
                    'severity': 'High',
                    'severity_badge': 'high',
                    'entity_name': ven.name,
                    'entity_type': 'Venue',
                    'event_name': ev.name,
                    'event_names': [ev.name],
                    'event_date': ev.start_at.strftime('%d %b %Y') if ev.start_at else 'TBD',
                    'requested_quantity': ev.expected_attendees,
                    'available_quantity': ven.capacity,
                    'description': (
                        f"Expected attendance for '{ev.name}' ({ev.expected_attendees} attendees) "
                        f"exceeds {ven.name}'s safe maximum capacity ({ven.capacity} seats)."
                    ),
                    'conflict_status': 'Capacity Overflow'
                })
                conflict_counter += 1

    # C. Resource / Equipment Over-Allocation
    for r_rec in resource_records:
        if r_rec['allocated_quantity'] > r_rec['total_quantity']:
            detected_conflicts.append({
                'id': f"CONF-R-OVER-{conflict_counter}",
                'conflict_type': 'Resource Over-Allocation',
                'severity': 'Critical',
                'severity_badge': 'critical',
                'entity_name': r_rec['name'],
                'entity_type': 'Equipment',
                'event_name': ', '.join([e['event_name'] for e in r_rec['assigned_events']]) or 'Multiple Events',
                'event_names': [e['event_name'] for e in r_rec['assigned_events']],
                'event_date': 'Concurrent Events',
                'requested_quantity': r_rec['allocated_quantity'],
                'available_quantity': r_rec['total_quantity'],
                'description': (
                    f"Overbooked inventory: Total requested quantity ({r_rec['allocated_quantity']}) "
                    f"for '{r_rec['name']}' exceeds total physical inventory ({r_rec['total_quantity']})."
                ),
                'conflict_status': 'Inventory Deficit'
            })
            conflict_counter += 1

        # D. Simultaneous Resource Overlap across concurrent events
        res_allocs = [a for a in active_allocations if a.resource_id == r_rec['id']]
        for i in range(len(res_allocs)):
            for j in range(i + 1, len(res_allocs)):
                a1 = res_allocs[i]
                a2 = res_allocs[j]
                if a1.event and a2.event and a1.event.start_at and a2.event.start_at:
                    if a1.event.start_at < a2.event.end_at and a1.event.end_at > a2.event.start_at:
                        combined_req = a1.quantity + a2.quantity
                        if combined_req > r_rec['total_quantity']:
                            detected_conflicts.append({
                                'id': f"CONF-R-SIMUL-{conflict_counter}",
                                'conflict_type': 'Equipment Schedule Overlap',
                                'severity': 'High',
                                'severity_badge': 'high',
                                'entity_name': r_rec['name'],
                                'entity_type': 'Equipment',
                                'event_name': f"{a1.event.name} & {a2.event.name}",
                                'event_names': [a1.event.name, a2.event.name],
                                'event_date': a1.event.start_at.strftime('%d %b %Y'),
                                'requested_quantity': combined_req,
                                'available_quantity': r_rec['total_quantity'],
                                'description': (
                                    f"Simultaneous peak overlap: '{a1.event.name}' ({a1.quantity}) and "
                                    f"'{a2.event.name}' ({a2.quantity}) concurrently require {combined_req} units "
                                    f"of '{r_rec['name']}', exceeding total stock of {r_rec['total_quantity']}."
                                ),
                                'conflict_status': 'Concurrent Demand Conflict'
                            })
                            conflict_counter += 1

    # 5. Chart 1 - Resource Utilization by Category
    category_util_map = {}
    for r in resource_records:
        cat = r['category']
        if cat not in category_util_map:
            category_util_map[cat] = {'allocated': 0, 'total': 0, 'count': 0}
        category_util_map[cat]['allocated'] += r['allocated_quantity']
        category_util_map[cat]['total'] += r['total_quantity']
        category_util_map[cat]['count'] += 1

    resource_utilization_chart = [
        {
            'category': cat,
            'utilization_percentage': round((data['allocated'] / data['total']) * 100, 1) if data['total'] > 0 else 0.0,
            'allocated_quantity': data['allocated'],
            'total_quantity': data['total'],
            'resource_count': data['count']
        }
        for cat, data in sorted(category_util_map.items(), key=lambda x: x[0])
    ]

    # Chart 2 - Resource Availability Breakdown (Allocated vs Available vs Total)
    resource_availability_chart = [
        {
            'name': r['name'][:18] + '...' if len(r['name']) > 18 else r['name'],
            'full_name': r['name'],
            'category': r['category'],
            'allocated': r['allocated_quantity'],
            'available': r['available_quantity'],
            'total': r['total_quantity']
        }
        for r in sorted(resource_records, key=lambda x: x['total_quantity'], reverse=True)[:8]
    ]

    # Chart 3 - Venue Utilization & Capacity Occupancy
    venue_utilization_chart = [
        {
            'name': v['name'][:18] + '...' if len(v['name']) > 18 else v['name'],
            'full_name': v['name'],
            'capacity': v['capacity'],
            'booked_events': v['total_events_assigned'],
            'occupancy_rate': v['occupancy_rate'],
            'upcoming_events': v['upcoming_events_count']
        }
        for v in venue_records
    ]

    # 6. Overall Summary Cards
    overall_utilization_pct = (
        round((total_allocated_units / total_physical_units) * 100, 1)
        if total_physical_units > 0 else 0.0
    )

    overview_summary = {
        'total_resources_count': len(resource_records),
        'total_physical_units': total_physical_units,
        'allocated_units': total_allocated_units,
        'available_units': total_available_units,
        'overall_utilization_percentage': overall_utilization_pct,
        'unused_resources_count': len(unused_resources_list),
        'detected_conflicts_count': len(detected_conflicts),
        'total_venues_count': len(venue_records),
    }

    # 7. Available Events List for Dropdown
    events_dropdown = [
        {
            'id': e.id,
            'name': e.name,
            'event_type': e.event_type,
            'expected_attendees': e.expected_attendees,
            'venue_id': e.venue_id,
            'venue_name': e.venue.name if e.venue else 'Unassigned',
            'start_at': e.start_at.isoformat() if e.start_at else None,
            'end_at': e.end_at.isoformat() if e.end_at else None,
            'date_str': e.start_at.strftime('%d %b %Y') if e.start_at else 'TBD',
            'status': e.status
        }
        for e in all_events
    ]

    # 8. Event Recommendations (if requested or default to first event)
    target_event_id = selected_event_id or (events_dropdown[0]['id'] if events_dropdown else None)
    recommendations_data = None
    if target_event_id:
        recommendations_data = get_event_resource_recommendations(target_event_id)

    return {
        'success': True,
        'timestamp': now.isoformat(),
        'overview_summary': overview_summary,
        'resources': resource_records,
        'unused_resources': unused_resources_list,
        'venues': venue_records,
        'conflicts': detected_conflicts,
        'charts': {
            'resource_utilization': resource_utilization_chart,
            'resource_availability': resource_availability_chart,
            'venue_utilization': venue_utilization_chart
        },
        'events_list': events_dropdown,
        'selected_event_id': target_event_id,
        'recommendations': recommendations_data
    }


def get_event_resource_recommendations(event_id):
    """
    Intelligent Resource & Venue Optimization Algorithm.
    Ranks available inventory and provides explainable recommendations for a specific event.
    """
    try:
        event = Event.objects.select_related('venue').get(id=event_id)
    except Event.DoesNotExist:
        return None

    now = timezone.now()
    attendees = event.expected_attendees or 100
    start = event.start_at
    end = event.end_at
    category = event.event_type or 'Conference'

    # Current event allocations
    existing_allocations = {
        a.resource_id: a.quantity
        for a in event.allocations.all()
    }

    # 1. VENUE RECOMMENDATION ALGORITHM
    venues_qs = Venue.objects.all().prefetch_related('events').order_by('name')
    recommended_venues = []

    for ven in venues_qs:
        cap = ven.capacity or 0
        is_assigned_to_this = (event.venue_id == ven.id)

        # Check schedule collision with OTHER events
        overlapping = ven.events.exclude(id=event.id).exclude(status='Cancelled').filter(
            start_at__lt=end,
            end_at__gt=start
        )
        has_schedule_conflict = overlapping.exists()

        # Capacity Evaluation
        cap_deficit = max(0, attendees - cap)
        cap_surplus = max(0, cap - attendees)

        if has_schedule_conflict:
            col_event = overlapping.first()
            status = 'Conflict Detected'
            badge = 'critical'
            fit_score = 10
            reason = f"Schedule collision with '{col_event.name}' ({col_event.start_at.strftime('%d %b %I:%M%p')})."
        elif cap < attendees:
            status = 'Capacity Insufficient'
            badge = 'warning'
            fit_score = 30
            reason = f"Capacity shortfall: Venue seats {cap}, but event requires {attendees} seats (deficit of {cap_deficit})."
        elif is_assigned_to_this:
            status = 'Recommended'
            badge = 'success'
            fit_score = 98
            occupancy = round((attendees / cap) * 100, 1)
            reason = f"Currently booked. Perfect fit ({occupancy}% occupancy of {cap} seats) with zero schedule conflicts."
        else:
            # Score based on how closely it matches the attendee count without vast waste
            occupancy = round((attendees / cap) * 100, 1)
            if occupancy >= 60.0:
                fit_score = 95
                status = 'Recommended'
                badge = 'success'
                reason = f"Optimal capacity ratio: Seats {cap} for {attendees} attendees ({occupancy}% occupancy)."
            elif occupancy >= 30.0:
                fit_score = 80
                status = 'Available'
                badge = 'info'
                reason = f"Available with generous space: Seats {cap} for {attendees} attendees ({occupancy}% occupancy)."
            else:
                fit_score = 65
                status = 'Available'
                badge = 'neutral'
                reason = f"Available but oversized: Seats {cap} for {attendees} attendees ({occupancy}% occupancy, significant surplus)."

        recommended_venues.append({
            'venue_id': ven.id,
            'name': ven.name,
            'location': ven.location,
            'capacity': cap,
            'cost_per_day': float(ven.cost_per_day or 0.0),
            'fit_score': fit_score,
            'recommendation_status': status,
            'status_badge': badge,
            'is_current_venue': is_assigned_to_this,
            'has_conflict': has_schedule_conflict,
            'occupancy_percentage': round((attendees / cap) * 100, 1) if cap > 0 else 0,
            'reason': reason
        })

    recommended_venues.sort(key=lambda x: (x['has_conflict'], -x['fit_score']))

    # 2. RESOURCE / EQUIPMENT RECOMMENDATION ALGORITHM
    # Calculate sensible demand based on event category and attendee scale
    demand_rules = {
        'Chairs': min(attendees, 200),
        'Projector': 2 if attendees >= 250 else 1,
        'Sound System': 2 if attendees >= 300 else 1,
        'Wi-Fi': max(2, min(10, attendees // 50)),
        'Podium': 1 if category in ['Conference', 'Business', 'Seminar', 'Tech Symposium'] else 1,
        'Microphone': 4 if attendees >= 200 else 2,
        'Video Wall': 1 if (attendees >= 300 and category in ['Conference', 'Tech Symposium', 'Cultural Fest']) else 0,
        'Barricades': 15 if attendees >= 300 else 5,
        'Registration Desk': max(2, min(6, attendees // 100)),
        'Whiteboard': 2 if category in ['Workshop', 'Hackathon', 'Seminar'] else 1,
        'Lighting': 2 if category in ['Cultural Fest', 'Conference', 'Tech Symposium'] else 1,
    }

    all_resources = Resource.objects.all().order_by('name')
    recommended_resources = []

    for res in all_resources:
        r_name_lower = res.name.lower()
        r_type = res.resource_type or 'Equipment'

        # Infer required quantity for this event
        required_qty = 1
        for kw, req in demand_rules.items():
            if kw.lower() in r_name_lower:
                required_qty = req
                break

        total_qty = res.quantity or 0
        avail_qty = res.available_quantity or 0
        allocated_to_this = existing_allocations.get(res.id, 0)

        # Check overlapping allocations from other events
        overlapping_allocs = ResourceAllocation.objects.filter(
            resource=res
        ).exclude(event=event).filter(
            event__start_at__lt=end,
            event__end_at__gt=start
        )
        overlapped_qty = sum(oa.quantity for oa in overlapping_allocs)
        true_available_for_window = max(0, total_qty - overlapped_qty)

        # Recommendation Logic & Explanation
        if res.status in ['Maintenance', 'Under Maintenance', 'Unavailable']:
            status = 'Unavailable'
            badge = 'critical'
            reason = f"Resource is flagged as '{res.status}'. Cannot be deployed."
        elif allocated_to_this >= required_qty:
            status = 'Already Allocated'
            badge = 'success'
            reason = f"Satisfied: {allocated_to_this} units already allocated to this event."
        elif true_available_for_window >= required_qty:
            status = 'Recommended'
            badge = 'success'
            reason = (
                f"Sufficient stock: {true_available_for_window} available for booking window; "
                f"meets the {required_qty} units required for {attendees} attendees."
            )
        elif true_available_for_window > 0:
            status = 'Partially Available'
            badge = 'warning'
            reason = (
                f"Partial stock: Only {true_available_for_window} available (required {required_qty}, "
                f"shortfall of {required_qty - true_available_for_window})."
            )
        else:
            status = 'Conflict Detected' if overlapped_qty > 0 else 'Unavailable'
            badge = 'critical'
            reason = (
                f"Depleted / Overbooked: {overlapped_qty} units committed to concurrent events "
                f"during this schedule."
            )

        util_pct = round(((total_qty - avail_qty) / total_qty) * 100, 1) if total_qty > 0 else 0.0

        recommended_resources.append({
            'resource_id': res.id,
            'name': res.name,
            'category': r_type,
            'total_quantity': total_qty,
            'available_quantity': avail_qty,
            'available_for_window': true_available_for_window,
            'required_quantity': required_qty,
            'allocated_to_this_event': allocated_to_this,
            'utilization_percentage': util_pct,
            'recommendation_status': status,
            'status_badge': badge,
            'can_allocate': (status in ['Recommended', 'Partially Available'] and true_available_for_window > 0),
            'reason': reason
        })

    # Sort: Recommended first, then Partially Available, then Others
    status_order = {'Recommended': 1, 'Partially Available': 2, 'Already Allocated': 3, 'Unavailable': 4, 'Conflict Detected': 5}
    recommended_resources.sort(key=lambda x: status_order.get(x['recommendation_status'], 9))

    return {
        'event': {
            'id': event.id,
            'name': event.name,
            'event_type': category,
            'expected_attendees': attendees,
            'venue_name': event.venue.name if event.venue else 'Not Assigned',
            'venue_capacity': event.venue.capacity if event.venue else 0,
            'date_str': event.start_at.strftime('%d %b %Y') if event.start_at else 'TBD',
            'time_str': f"{event.start_at.strftime('%I:%M %p')} - {event.end_at.strftime('%I:%M %p')}" if event.start_at and event.end_at else 'TBD',
            'status': event.status
        },
        'recommended_venues': recommended_venues,
        'recommended_resources': recommended_resources,
        'summary': {
            'total_recommended_venues': len([v for v in recommended_venues if v['recommendation_status'] == 'Recommended']),
            'total_recommended_resources': len([r for r in recommended_resources if r['recommendation_status'] == 'Recommended']),
            'total_conflicts': len([r for r in recommended_resources if r['recommendation_status'] == 'Conflict Detected']) + len([v for v in recommended_venues if v['has_conflict']])
        }
    }


def execute_resource_allocation(event_id, resource_id, quantity):
    """
    Safely executes resource allocation for an event.
    Deducts available inventory atomically and updates resource status.
    """
    with transaction.atomic():
        try:
            event = Event.objects.select_for_update().get(id=event_id)
        except Event.DoesNotExist:
            return {'success': False, 'error': f"Event with ID {event_id} does not exist."}

        try:
            resource = Resource.objects.select_for_update().get(id=resource_id)
        except Resource.DoesNotExist:
            return {'success': False, 'error': f"Resource with ID {resource_id} does not exist."}

        if quantity <= 0:
            return {'success': False, 'error': "Allocation quantity must be greater than zero."}

        # Check existing allocation
        existing_alloc = ResourceAllocation.objects.filter(event=event, resource=resource).first()

        if existing_alloc:
            delta = quantity - existing_alloc.quantity
            if delta > 0 and delta > resource.available_quantity:
                return {
                    'success': False,
                    'error': f"Cannot allocate {quantity}. Only {resource.available_quantity} additional units of '{resource.name}' are available."
                }
            resource.available_quantity -= delta
            existing_alloc.quantity = quantity
            existing_alloc.save()
            allocation = existing_alloc
        else:
            if quantity > resource.available_quantity:
                return {
                    'success': False,
                    'error': f"Requested quantity ({quantity}) exceeds available inventory ({resource.available_quantity}) for '{resource.name}'."
                }
            resource.available_quantity -= quantity
            allocation = ResourceAllocation.objects.create(
                event=event,
                resource=resource,
                quantity=quantity
            )

        # Update status if depleted
        if resource.available_quantity == 0:
            resource.status = 'Depleted'
        elif resource.status in ['Depleted', 'Unavailable'] and resource.available_quantity > 0:
            resource.status = 'Available'

        resource.save(update_fields=['available_quantity', 'status'])

        return {
            'success': True,
            'message': f"Successfully allocated {quantity}x '{resource.name}' to event '{event.name}'.",
            'allocation_id': allocation.id,
            'remaining_available': resource.available_quantity
        }
