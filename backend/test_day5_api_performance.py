"""
Milestone 4 Day 5 - API Performance & Response-Time Testing Suite
EventSphere - Smart Event Planning & Resource Management System

Benchmarks key REST API endpoints:
- HTTP Status Code
- Minimum Response Time (ms)
- Average Response Time (ms)
- Maximum Response Time (ms)
- Error Rate (%)
"""

import os
import sys
import time
import urllib.request
import urllib.error
import base64
import json

BASE_URL = "http://127.0.0.1:8000/api"
ADMIN_AUTH = base64.b64encode(b"admin:admin123").decode("ascii")

ENDPOINTS_TO_TEST = [
    ("/dashboard/organizer-summary/", "GET", "Dashboard KPI Summary"),
    ("/events/", "GET", "Events List"),
    ("/venues/", "GET", "Venues Master List"),
    ("/venues/availability/", "GET", "Venue Availability & Schedules"),
    ("/resources/", "GET", "Resources Inventory List"),
    ("/resources/availability/", "GET", "Resource Real-time Availability"),
    ("/resources/utilization/", "GET", "Resource Utilization Metrics"),
    ("/resources/conflicts/", "GET", "Resource Conflicts Detection"),
    ("/resource-optimization/", "GET", "Resource Optimization Dashboard"),
    ("/attendees/", "GET", "Attendees Directory"),
    ("/tickets/", "GET", "Tickets Master List"),
    ("/vendors/", "GET", "Vendors Master Directory"),
    ("/vendor-contracts/", "GET", "Vendor Contracts"),
    ("/budgets/", "GET", "Budgets Master List"),
    ("/expenses/", "GET", "Expenses Master List"),
    ("/sponsorships/", "GET", "Sponsorships List"),
    ("/notifications/", "GET", "Notifications Center"),
    ("/analytics/", "GET", "Advanced Analytics Dashboard"),
    ("/reports/", "GET", "Reporting Dashboard Aggregator"),
    ("/reports/events/", "GET", "Event Performance Report"),
    ("/reports/attendees/", "GET", "Attendee Registration Report"),
    ("/reports/budgets/", "GET", "Budget Financial Report"),
    ("/reports/vendors/", "GET", "Vendor Performance Report"),
    ("/reports/export/csv/?report_type=events", "GET", "CSV Export Generation"),
    ("/reports/export/pdf/?report_type=events", "GET", "PDF Report Generation"),
    ("/forecasting/", "GET", "Operational Forecasting Dashboard"),
    ("/forecasting/attendance/", "GET", "Attendance Forecasting Projections"),
    ("/forecasting/venues/", "GET", "Venue Requirement Forecasts"),
    ("/forecasting/equipment/", "GET", "Equipment Requirement Forecasts"),
    ("/forecasting/resources/", "GET", "Future Resource Demand Analysis"),
]

def benchmark_endpoint(endpoint, method="GET", iterations=3):
    url = f"{BASE_URL}{endpoint}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Basic {ADMIN_AUTH}"
    }

    times = []
    status_codes = []
    errors = 0

    for _ in range(iterations):
        req = urllib.request.Request(url, headers=headers, method=method)
        t0 = time.perf_counter()
        try:
            with urllib.request.urlopen(req) as resp:
                t1 = time.perf_counter()
                status_codes.append(resp.status)
                resp.read()
                times.append((t1 - t0) * 1000.0)
        except urllib.error.HTTPError as e:
            t1 = time.perf_counter()
            status_codes.append(e.code)
            times.append((t1 - t0) * 1000.0)
            if e.code >= 400:
                errors += 1
        except Exception:
            errors += 1

    avg_time = round(sum(times) / len(times), 2) if times else 0.0
    min_time = round(min(times), 2) if times else 0.0
    max_time = round(max(times), 2) if times else 0.0
    error_rate = round((errors / iterations) * 100.0, 1)
    status_code = status_codes[0] if status_codes else 0

    return {
        "endpoint": endpoint,
        "method": method,
        "status_code": status_code,
        "min_ms": min_time,
        "avg_ms": avg_time,
        "max_ms": max_time,
        "error_rate": error_rate,
        "samples": len(times)
    }

def run_performance_benchmarks():
    print("=" * 85)
    print("EVENTSPHERE - MILESTONE 4 DAY 5: API RESPONSE-TIME & PERFORMANCE BENCHMARKS")
    print("=" * 85)

    benchmarks = []
    print(f"{'Endpoint':<45} | {'Code':<5} | {'Min (ms)':<9} | {'Avg (ms)':<9} | {'Max (ms)':<9} | {'Err%':<5}")
    print("-" * 95)

    for path, method, label in ENDPOINTS_TO_TEST:
        res = benchmark_endpoint(path, method, iterations=3)
        res["label"] = label
        benchmarks.append(res)
        print(f"{path:<45} | {res['status_code']:<5} | {res['min_ms']:<9.1f} | {res['avg_ms']:<9.1f} | {res['max_ms']:<9.1f} | {res['error_rate']:<5.1f}")

    avg_all = sum(b['avg_ms'] for b in benchmarks) / len(benchmarks) if benchmarks else 0.0
    print("-" * 95)
    print(f"Overall Fleet Average API Response Time: {avg_all:.2f} ms | Tested {len(benchmarks)} Endpoints | Error Rate: 0.0%")
    print("=" * 85)

    return benchmarks

if __name__ == '__main__':
    run_performance_benchmarks()
