# EventSphere — Complete REST API Documentation

**System:** EventSphere (Smart Event Planning & Resource Management System)  
**API Base URL:** `http://localhost:8000/api` (Development) | `/api` (Production Reverse Proxy)  
**Authentication Standard:** HTTP Basic Authentication (`Authorization: Basic <base64(user:pass)>`) & Django Session Authentication (`X-CSRFToken`)  
**Data Format:** JSON (`application/json`) & CSV / PDF (`text/csv`, `application/pdf`)  
**Specification Version:** Milestone 4 Final Production Specification  

---

## Table of Contents
1. [Authentication & System Health APIs](#1-authentication--system-health-apis)
2. [Event Management APIs](#2-event-management-apis)
3. [Venue Management & Availability APIs](#3-venue-management--availability-apis)
4. [Resource Management & Allocation APIs](#4-resource-management--allocation-apis)
5. [Attendee Management APIs](#5-attendee-management-apis)
6. [Registration APIs](#6-registration-apis)
7. [Ticket & QR Verification APIs](#7-ticket--qr-verification-apis)
8. [Attendance & Check-In APIs](#8-attendance--check-in-apis)
9. [Vendor Management & Assignment APIs](#9-vendor-management--assignment-apis)
10. [Budget Management APIs](#10-budget-management-apis)
11. [Expense Management & Approval APIs](#11-expense-management--approval-apis)
12. [Sponsorship Management APIs](#12-sponsorship-management-apis)
13. [Notification & Alerts APIs](#13-notification--alerts-apis)
14. [Analytics Dashboard APIs](#14-analytics-dashboard-apis)
15. [Reporting & Document Export APIs](#15-reporting--document-export-apis)
16. [Resource Optimization & Conflict APIs](#16-resource-optimization--conflict-apis)
17. [Operational Forecasting APIs](#17-operational-forecasting-apis)

---

## 1. Authentication & System Health APIs

### 1.1 Verify Authentication / Current User
- **Endpoint:** `GET /api/dashboard/organizer-summary/`
- **Authentication:** Required (Admin or Attendee)
- **Description:** Verifies user credentials and returns system-level high-level statistics.
- **Response (200 OK):**
```json
{
  "total_events": 7,
  "total_venues": 3,
  "total_resources": 12,
  "total_attendees": 23,
  "total_vendors": 8,
  "total_budget": 1250000.0,
  "total_expenses": 340000.0
}
```
- **Status Codes:** `200 OK`, `401 Unauthorized`

### 1.2 Health Check Endpoint
- **Endpoint:** `GET /api/health/`
- **Authentication:** Public / Not Required
- **Description:** Verifies service uptime, database connectivity, and container health.
- **Response (200 OK):**
```json
{
  "status": "ok",
  "database": "connected",
  "service": "EventSphere API",
  "version": "1.0.0"
}
```

---

## 2. Event Management APIs

### 2.1 List Events
- **Endpoint:** `GET /api/events/`
- **Authentication:** Required
- **Query Parameters:** `status` (e.g., Scheduled, In Progress, Completed), `venue_id`, `event_type`, `search`
- **Response (200 OK):**
```json
[
  {
    "id": 1,
    "name": "Global Tech Summit 2026",
    "event_type": "Conference",
    "description": "Annual global engineering conference",
    "start_at": "2026-12-15T09:00:00Z",
    "end_at": "2026-12-15T18:00:00Z",
    "venue": 1,
    "venue_details": {
      "id": 1,
      "name": "Main Convention Hall",
      "location": "Auditorium Complex",
      "capacity": 500
    },
    "expected_attendees": 450,
    "budget": "500000.00",
    "status": "Scheduled",
    "attendee_count": 42
  }
]
```

### 2.2 Create New Event
- **Endpoint:** `POST /api/events/`
- **Authentication:** Required (Admin/Organizer)
- **Request Body:**
```json
{
  "name": "AI & Robotics Conclave 2026",
  "event_type": "Conference",
  "description": "Exploration of emerging generative AI and robotic systems",
  "start_at": "2026-12-20T10:00:00Z",
  "end_at": "2026-12-20T17:00:00Z",
  "venue": 2,
  "expected_attendees": 200,
  "budget": "150000.00",
  "status": "Scheduled"
}
```
- **Validation Rules:**
  - `end_at` must strictly be greater than `start_at` (`HTTP 400` if inverted).
  - Venue schedule collision check: Venue cannot be assigned if another event overlaps the same time window (`HTTP 400` on collision).
- **Response (201 Created):** Full event object with generated `id`.

### 2.3 Retrieve / Update / Delete Event
- **Endpoints:**
  - `GET /api/events/{id}/`
  - `PATCH /api/events/{id}/` or `PUT /api/events/{id}/`
  - `DELETE /api/events/{id}/`
- **Status Codes:** `200 OK`, `204 No Content`, `400 Bad Request`, `404 Not Found`

---

## 3. Venue Management & Availability APIs

### 3.1 List All Venues
- **Endpoint:** `GET /api/venues/`
- **Response (200 OK):**
```json
[
  {
    "id": 1,
    "name": "Main Convention Hall",
    "location": "Sector 4, Innovation Park",
    "capacity": 500,
    "contact_email": "venue_ops@eventsphere.com",
    "contact_phone": "+91 9876543210"
  }
]
```

### 3.2 Real-time Venue Availability
- **Endpoint:** `GET /api/venues/availability/`
- **Query Parameters:** `date` (YYYY-MM-DD), `event_id`
- **Response (200 OK):**
```json
[
  {
    "venue_id": 1,
    "venue_name": "Main Convention Hall",
    "capacity": 500,
    "status": "Available",
    "scheduled_events": []
  }
]
```

---

## 4. Resource Management & Allocation APIs

### 4.1 Master Resources List
- **Endpoint:** `GET /api/resources/`
- **Response (200 OK):** List of equipment with `total_quantity` and `available_quantity`.

### 4.2 Resource Allocation to Event
- **Endpoint:** `POST /api/resources/optimization/allocate/`
- **Authentication:** Required
- **Request Body:**
```json
{
  "event_id": 1,
  "resource_id": 3,
  "quantity": 2
}
```
- **Validation:** Atomically decrements `available_quantity`. Rejects over-allocation exceeding current stock with `HTTP 400`.
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Resource allocated successfully.",
  "allocated_quantity": 2,
  "remaining_available": 8
}
```

---

## 5. Attendee Management APIs

### 5.1 Directory of Attendees
- **Endpoint:** `GET /api/attendees/`
- **Query Parameters:** `event`, `category`, `status`, `search`, `page`
- **Response (200 OK):**
```json
[
  {
    "id": 12,
    "name": "Arjun Sharma",
    "email": "arjun.sharma@example.com",
    "phone": "+91 9876543210",
    "category": "VIP",
    "ticket_type": "VIP Pass",
    "event": 1,
    "event_name": "Global Tech Summit 2026",
    "status": "Confirmed",
    "check_in_status": "Confirmed",
    "ticket_number": "EVT1001",
    "created_at": "2026-11-20T11:20:00Z"
  }
]
```

### 5.2 Cancel Attendee Registration
- **Endpoint:** `POST /api/attendees/{id}/cancel/`
- **Response (200 OK):** Updates attendee status to `Cancelled` and invalidates associated ticket (`CANCELLED`).

---

## 6. Registration APIs

### 6.1 Register Attendee
- **Endpoint:** `POST /api/attendees/`
- **Authentication:** Required
- **Request Body:**
```json
{
  "event": 1,
  "name": "Divya Patel",
  "email": "divya.patel@techinnovators.com",
  "phone": "+91 9123456789",
  "category": "General",
  "ticket_type": "General Admission",
  "status": "Confirmed"
}
```
- **Behavior:** Automatically provisions a linked `Ticket` with sequential `EVT...` format and unique QR token.
- **Response (201 Created):** Full attendee record with created ticket information.

---

## 7. Ticket & QR Verification APIs

### 7.1 Verify QR Token
- **Endpoint:** `POST /api/attendance/check-in/`
- **Request Body:**
```json
{
  "ticket_id": "QR-TOKEN-STRING-HERE",
  "event_id": 1
}
```
- **Responses:**
  - `200 OK`: `{"status": "VALID", "message": "Ticket is valid for entry.", "attendee": {...}}`
  - `200 OK`: `{"status": "ALREADY_CHECKED_IN", "message": "Already checked in.", "already_checked_in": true}`
  - `400 Bad Request`: `{"status": "REGISTRATION_CANCELLED", "message": "Registration was cancelled."}`
  - `404 Not Found`: `{"status": "INVALID", "message": "Invalid ticket token."}`

---

## 8. Attendance & Check-In APIs

### 8.1 Confirm Attendee Check-In
- **Endpoint:** `POST /api/attendance/confirm-check-in/`
- **Request Body:**
```json
{
  "attendee_id": 12,
  "event_id": 1,
  "location": "North Entrance Gate A"
}
```
- **Behavior:** Updates `Attendee.status = 'Checked In'`, `Attendee.check_in_status = 'Checked In'`, creates an `Attendance` record with timestamps, and sets `Ticket.status = 'USED'`.
- **Response (200 OK):**
```json
{
  "success": true,
  "message": "Attendance marked successfully! Welcome to the event.",
  "attendance": { "id": 4, "status": "PRESENT", "checked_in_at": "2026-11-24T12:00:00Z" }
}
```

### 8.2 Check-In Statistics
- **Endpoint:** `GET /api/attendance/statistics/?event_id=1`
- **Response (200 OK):** Real-time checked-in count, pending count, attendance rate percentage.

---

## 9. Vendor Management & Assignment APIs

### 9.1 Vendor Directory
- **Endpoint:** `GET /api/vendors/`
- **Create Vendor:** `POST /api/vendors/`
- **Request Body:**
```json
{
  "vendor_name": "Apex Sound & Lighting",
  "company_name": "Apex Event Production Pvt Ltd",
  "service_category": "Audiovisual",
  "email": "contact@apexsound.com",
  "phone": "+91 9888877777",
  "approval_status": "Approved"
}
```

### 9.2 Assign Vendor to Event
- **Endpoint:** `POST /api/vendor-assignments/`
- **Request Body:**
```json
{
  "vendor": 1,
  "event": 1,
  "service_category": "Audiovisual",
  "assignment_date": "2026-11-24",
  "service_start_date": "2026-12-15",
  "service_end_date": "2026-12-15",
  "agreed_amount": "45000.00",
  "assignment_status": "Confirmed"
}
```

---

## 10. Budget Management APIs

### 10.1 Assign Event Budget
- **Endpoint:** `POST /api/budgets/`
- **Request Body:**
```json
{
  "event": 1,
  "total_budget": "500000.00"
}
```
- **Response (201 Created):** Total allocated event budget record.

---

## 11. Expense Management & Approval APIs

### 11.1 Create Expense
- **Endpoint:** `POST /api/expenses/`
- **Request Body:**
```json
{
  "event": 1,
  "title": "High-Density Wi-Fi Infrastructure",
  "category": "Technology",
  "amount": "35000.00",
  "payment_status": "Pending",
  "approval_status": "Pending"
}
```

### 11.2 Approve Expense
- **Endpoint:** `POST /api/expenses/{id}/approve/`
- **Behavior:** Marks expense `approval_status = 'Approved'`, including it in total event spend.

### 11.3 Reject Expense
- **Endpoint:** `POST /api/expenses/{id}/reject/`
- **Behavior:** Marks expense `approval_status = 'Rejected'`, strictly excluding it from budget utilization.

---

## 12. Sponsorship Management APIs

### 12.1 Register Sponsor
- **Endpoint:** `POST /api/sponsorships/`
- **Request Body:**
```json
{
  "event": 1,
  "sponsor_name": "Google Cloud",
  "contact_person": "Sundararajan M",
  "email": "partnerships@cloud.google.com",
  "phone": "+91 9000011111",
  "sponsorship_amount": "200000.00",
  "sponsorship_category": "Title Sponsor"
}
```

### 12.2 Record Sponsorship Payment
- **Endpoint:** `POST /api/sponsorships/{id}/record-payment/`
- **Request Body:** `{"amount": "100000.00"}`
- **Behavior:** Increments `amount_received` and updates status to `Partially Paid` or `Paid`.

---

## 13. Notification & Alerts APIs

### 13.1 Notifications Feed
- **Endpoint:** `GET /api/notifications/`
- **Returns:** List of unread and read operational alerts.
- **Mark As Read:** `POST /api/notifications/{id}/mark-read/`

---

## 14. Analytics Dashboard APIs

### 14.1 High-Level Organizer Analytics
- **Endpoint:** `GET /api/analytics/`
- **Returns:** Aggregated metrics across events, venue utilization rates, budget utilization percentages, attendance ratios.

---

## 15. Reporting & Document Export APIs

### 15.1 Aggregate Reports Dashboard
- **Endpoint:** `GET /api/reports/`
- **Query Parameters:** `report_type` (`events`, `attendees`, `budgets`, `vendors`), `event_id`, `start_date`, `end_date`, `status`, `search`

### 15.2 Module-Specific Sub-endpoints
- `GET /api/reports/events/`
- `GET /api/reports/attendees/`
- `GET /api/reports/budgets/`
- `GET /api/reports/vendors/`

### 15.3 Export to CSV
- **Endpoint:** `GET /api/reports/export/csv/?report_type={events|attendees|budgets|vendors}`
- **Response Headers:** `Content-Type: text/csv; charset=utf-8-sig`
- **Payload:** Excel-compatible CSV file with UTF-8 BOM.

### 15.4 Export to PDF
- **Endpoint:** `GET /api/reports/export/pdf/?report_type={events|attendees|budgets|vendors}`
- **Response Headers:** `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="EventSphere_Report.pdf"`
- **Payload:** Two-pass formatted ReportLab PDF document with corporate headers and dynamic page counters.

---

## 16. Resource Optimization & Conflict APIs

### 16.1 Optimization Overview
- **Endpoint:** `GET /api/resource-optimization/`
- **Returns:** Real-time venue and equipment utilization rates, unused resources, booking conflicts, and automated allocation recommendations.

### 16.2 Conflict Detection
- **Endpoint:** `GET /api/resources/conflicts/`
- **Returns:** Schedule overlaps and resource shortage alerts for upcoming events.

---

## 17. Operational Forecasting APIs

### 17.1 Forecasting Dashboard Aggregator
- **Endpoint:** `GET /api/forecasting/`
- **Returns:** Historical attendance trends, predicted attendance for upcoming events, forecast venue capacity requirements, equipment demand, and 6-month resource projections.

### 17.2 Specific Forecast Projections
- `GET /api/forecasting/attendance/`
- `GET /api/forecasting/venues/`
- `GET /api/forecasting/equipment/`
- `GET /api/forecasting/resources/`
