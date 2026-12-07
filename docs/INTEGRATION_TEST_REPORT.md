# EventSphere — Integration Test Report (Milestone 2)

**Project Name:** Smart Event Planning Platform with Resource Coordination System  
**Application Name:** EventSphere  
**Internship Program:** Infosys Internship / B.Tech AIML Project  
**Date:** November 1, 2026 (Day 5 – Integration and Testing)  
**Status:** PASSED (100% Verified on MySQL Database)  

---

## 1. Objective of Integration Testing

The primary objective of Day 5 Integration Testing is to verify that all independently developed subsystems—**Attendee Registration**, **Digital Ticket Generation and QR Code Verification**, **Attendance Tracking**, and **Vendor Management & Assignment**—operate coherently as a unified, enterprise-grade system.

Specific testing goals include:
1. **End-to-End Workflow Validation:** Ensuring data flows seamlessly from registration through ticket generation, QR verification, attendance recording, and dashboard reporting.
2. **Data Consistency & Relational Integrity:** Enforcing database foreign-key constraints, unique constraints, and atomic transactions in MySQL.
3. **Double-Action Prevention:** Blocking duplicate attendee registrations for the same event, duplicate ticket check-ins, over-allocations, and duplicate vendor assignments.
4. **Resilience & Safe Rollbacks:** Guaranteeing that failed ticket generation does not create orphaned attendees, and cancelled registrations cannot check in.
5. **User-Friendly Error Handling:** Eliminating technical tracebacks and raw SQL errors in favor of clear, actionable user feedback.

---

## 2. Modules Integrated

| Module | Primary Endpoints | Database Tables Integrated |
|---|---|---|
| **1. Attendee Registration** | `/api/attendees/` | `planner_attendee`, `planner_event` |
| **2. Digital Ticket Generation & QR Code** | `/api/tickets/`, `/api/tickets/verify/`, `/api/tickets/check-in/` | `planner_ticket`, `planner_attendee`, `planner_event` |
| **3. Attendance Tracking** | `/api/attendance/`, `/api/attendance/confirm-check-in/`, `/api/attendance/statistics/` | `planner_attendance`, `planner_ticket`, `planner_attendee`, `planner_event` |
| **4. Vendor Management & Assignment** | `/api/vendors/`, `/api/vendor-contracts/`, `/api/vendor-assignments/` | `planner_vendor`, `planner_vendorcontract`, `planner_vendorassignment`, `planner_vendornotification` |
| **5. Executive Dashboard & Metrics** | `/api/dashboard/`, `/api/reports/` | Aggregated queries across all MySQL tables |

---

## 3. Technology Stack

- **Frontend:** React 18, HTML5, Vanilla CSS3, JavaScript (ES6+), Vite, Lucide Icons, html5-qrcode
- **Backend:** Python 3.10+, Django 5.2, Django REST Framework 3.15
- **Database:** MySQL 8.0 (InnoDB Storage Engine, `utf8mb4` encoding)
- **Database Connector:** PyMySQL / mysqlclient
- **Security & Concurrency:** Django `transaction.atomic()`, `select_for_update()`, cryptographically secure QR tokens via `secrets.token_urlsafe(32)`

---

## 4. Integration Test Results (TASK 6 Test Suite)

All 13 test cases were executed against live MySQL database records.

| Test Case ID | Test Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|:---:|
| **TEST 1** | **Valid Registration**<br>Register attendee for existing event | Attendee saved in MySQL; exactly one unique digital ticket (`EVT...`) generated with secure QR token. | HTTP 201 Created. Attendee #2986 and Ticket `EVT1004` saved in MySQL with status `VALID`. | **PASS** |
| **TEST 2** | **Duplicate Registration**<br>Register same email for same event | Registration rejected; clear, friendly error message displayed; no duplicate attendee or ticket created. | HTTP 400 Bad Request. Error: `"You are already registered for this event with this email address."` | **PASS** |
| **TEST 3** | **Invalid Email**<br>Submit invalid email string | Validation error displayed on frontend and enforced by backend serializer. | HTTP 400 Bad Request. Error: `{"email": ["Enter a valid email address."]}`. | **PASS** |
| **TEST 4** | **Empty Required Fields**<br>Submit form with missing required fields | Form submission prevented with field-level validation messages. | HTTP 400 Bad Request. Missing fields flagged: `['name', 'email', 'event', 'category']`. | **PASS** |
| **TEST 5** | **Valid QR Verification**<br>Verify ticket using its secure QR token | Ticket verified successfully without exposing private attendee data; returns `valid: True` and status `VALID`. | HTTP 200 OK. `valid: True`, `status: "VALID"`, `ticket_id: "EVT1004"`, attendee details returned. | **PASS** |
| **TEST 6** | **Invalid Ticket**<br>Verify non-existent ticket ID (`EVT999999`) | Verification rejected with clear error message; returns `valid: False`. | HTTP 404 Not Found. `valid: False`, `status: "INVALID"`, `"The ticket ID you entered does not exist."` | **PASS** |
| **TEST 7** | **Successful Check-in**<br>Check in valid ticket for event entry | Attendance recorded in MySQL Attendance table; ticket status updated from `VALID` to `USED`. | HTTP 200 OK. Ticket status transitioned to `USED`. `Attendance` record stored in MySQL (`status="PRESENT"`). | **PASS** |
| **TEST 8** | **Duplicate Check-in**<br>Attempt second check-in on USED ticket | Second check-in firmly rejected; database prevents duplicate check-in. | HTTP 400 Bad Request. Error: `"This ticket has already been verified for entry."` No duplicate attendance created. | **PASS** |
| **TEST 9** | **Cancelled Registration**<br>Attempt check-in on cancelled attendee | Cancelled attendee cannot check in; entry rejected with cancellation notice. | HTTP 400 Bad Request. Error: `"This ticket has been cancelled and cannot be used for entry."` Check-in blocked. | **PASS** |
| **TEST 10** | **Vendor Registration**<br>Register new vendor with contract | Vendor and contract details saved in MySQL database. | HTTP 201 Created. Vendor #88 saved in MySQL with service category `Catering`, approval status `Approved`. | **PASS** |
| **TEST 11** | **Vendor Assignment**<br>Assign approved vendor to existing event | Approved vendor linked to the event with dates, category, and agreed budget; notification created. | HTTP 201 Created. Assignment #5 linked Vendor #88 to Event #115 (`planner_vendorassignment` populated). | **PASS** |
| **TEST 12** | **Invalid Vendor Assignment**<br>Assign unapproved/rejected vendor | Assignment rejected with clear message stating only approved vendors may be assigned. | HTTP 400 Bad Request. Error: `"Vendor 'Pending Stage Co' is currently Rejected. Only approved vendors can be assigned."` | **PASS** |
| **TEST 13** | **Dashboard Statistics**<br>Fetch executive KPI metrics | Dashboard KPIs dynamically reflect real-time counts from MySQL tables. | HTTP 200 OK. `total_events: 4`, `total_attendees: 5`, `total_vendors: 13`, `total_venues: 3`, `total_resources: 12`. | **PASS** |

**Summary of Unit & Subsystem Tests Executed:**
- `manage.py test planner`: **28 passed out of 28**
- `test_milestone2_integration.py`: **13 passed out of 13**
- `test_day3_attendance_scenarios.py`: **16 passed out of 16**
- `test_day4_vendor_scenarios.py`: **18 passed out of 18**
- Frontend Production Compilation (`npm run build`): **0 errors, 1978 modules transformed successfully**

---

## 5. Bugs Identified and Fixes Implemented

### Bug 1: Missing MySQL Attendance Record in `TicketViewSet.check_in`
- **Symptom:** When check-in was triggered through `/api/tickets/check-in/` (used by the digital ticket verification screen), the ticket status was updated to `USED`, but no corresponding record was inserted into the `Attendance` table in MySQL.
- **Root Cause:** `TicketViewSet.check_in` only updated `ticket.status` and `attendee.check_in_status` without executing `Attendance.objects.update_or_create(...)`.
- **Fix:** Integrated `Attendance.objects.update_or_create(attendee=attendee, event=event, defaults={'ticket': ticket, 'status': 'PRESENT', ...})` inside the atomic transaction block in `TicketViewSet.check_in`.

### Bug 2: Cancelled Attendee Registration Bypass
- **Symptom:** If an attendee registration was marked as `Cancelled`, but the ticket record remained with status `VALID`, `/api/tickets/check-in/` allowed the check-in to succeed.
- **Root Cause:** Check-in logic only validated `ticket.status == 'CANCELLED'` and did not inspect `ticket.attendee.status == 'Cancelled'`.
- **Fix:** Added validation checks in both `TicketViewSet.verify` and `TicketViewSet.check_in` to verify `if attendee and attendee.status == 'Cancelled': return 400 Bad Request` with message `"This ticket has been cancelled and cannot be used for entry."`

### Bug 3: Verification Disparity between QR Tokens and Manual Ticket IDs
- **Symptom:** Physical QR code scanners or camera input passing the scanned token into the `ticket_id` parameter caused a 404 error if the backend only filtered by `ticket_id__iexact=ticket_id`.
- **Root Cause:** QR scanners output raw tokens without distinguishing whether it is a ticket number or a QR token.
- **Fix:** Updated the query filter in `TicketViewSet.verify` and `TicketViewSet.check_in` to evaluate `Q(ticket_id__iexact=query) | Q(qr_token=query)`, ensuring seamless verification for both manual text input and QR scanner payloads.

### Bug 4: Desynchronized Cancellation between Ticket and Attendee
- **Symptom:** Cancelling a ticket via `/api/tickets/{id}/cancel/` did not update `attendee.status`, causing UI discrepancies between the Ticket Directory and Attendee Directory.
- **Root Cause:** Ticket cancellation only updated `Ticket.status`.
- **Fix:** Wrapped ticket cancellation in `transaction.atomic()` and updated `ticket.attendee.status = 'Cancelled'`.

### Bug 5: Client-side API Error Formatting Masking Field Validation Errors
- **Symptom:** In certain edge cases, frontend toast messages displayed `[object Object]` or generic fallback strings instead of the server's specific validation message.
- **Root Cause:** `formatApiError` in `frontend/src/api/api.js` did not unwrap `err.data` when receiving an `Error` instance.
- **Fix:** Enhanced `formatApiError` to recursively unwrap `errorData.data`, extracting field arrays, nested strings, and DRF error details.

### Bug 6: Potential Unhandled `IntegrityError` in Vendor Assignment
- **Symptom:** Submitting a duplicate vendor assignment under high concurrency could trigger a Django technical 500 error due to database unique constraint violation (`unique_vendor_event_service`).
- **Root Cause:** `VendorAssignmentViewSet` lacked an explicit `create` override to handle DB `IntegrityError`.
- **Fix:** Implemented an explicit `create` method catching `IntegrityError` and returning a clean HTTP 400 response with `"This vendor is already assigned to this event for this service category."`

---

## 6. Database Relationships & Constraints Verification

The MySQL database schema was audited and verified for relational consistency:
1. **Attendee -> Event Relationship:** Enforced by foreign key `event_id` in `planner_attendee` referencing `planner_event(id)`. Verified zero orphan records.
2. **Ticket -> Attendee Relationship:** Enforced by `OneToOneField` in `planner_ticket` referencing `planner_attendee(id)`. Guaranteed exactly one ticket per registration.
3. **Attendance -> Attendee & Event Relationship:** Enforced by foreign keys in `planner_attendance`. Enforced unique constraint `unique_attendee_event_attendance`.
4. **Vendor Assignment -> Vendor & Event:** Enforced by foreign keys referencing `planner_vendor(id)` and `planner_event(id)`. Enforced unique constraint `unique_vendor_event_service`.
5. **Atomic Transactions:** All combined write operations (Attendee + Ticket, Attendance + Ticket Status) are wrapped in `with transaction.atomic()` with `select_for_update()` to prevent race conditions during concurrent check-ins.

---

## 7. Milestone 2 Live Demonstration Workflow

The application is fully prepared for the live milestone presentation following the 14-step demonstration workflow:

1. **Open EventSphere Dashboard (`/?tab=dashboard`):** Show the executive KPI cards (Total Events, Venues, Resources, Attendees), the live upcoming events schedule table, and the dynamic interactive calendar.
2. **Select an Existing Event:** Navigate to the Events page or choose an event from the dropdown selector.
3. **Register a New Attendee:** Navigate to Attendee Registration, input name, email, phone number, category, and select the event.
4. **Show Successful Registration:** Form confirms with a green alert banner and saves records in MySQL.
5. **Display Digital Ticket:** The automatically generated digital ticket card renders with attendee details, ticket number, and ticket tier.
6. **Show Generated QR Code:** Display the rendered QR code encoding the cryptographically secure token.
7. **Verify the QR Code / Ticket ID:** Open Ticket Verification (`/?tab=ticket-verification`), enter the ticket number or scan the QR code. The verified status card renders in green with attendee details.
8. **Record Attendance:** Click "Confirm Entry & Check-In" to execute check-in.
9. **Show Updated Attendance Status:** The ticket transitions to `USED`, attendee check-in status updates to `Checked In`, and the attendance statistics counters update live.
10. **Add a New Vendor:** Navigate to the Vendors page, open "Add Vendor", enter company name, contact info, and contract details, and submit.
11. **Assign Vendor to Existing Event:** Open "Assign Vendor to Event", select the approved vendor and event, specify agreed amount, and submit.
12. **Display Vendor Assignment:** Show the assignment card under "Vendor Assignments" with service dates and confirmed status.
13. **Show Updated Dashboard Statistics:** Return to Dashboard to demonstrate that Total Attendees and Total Vendors counts reflect the new MySQL records.
14. **Demonstrate Error Handling:** 
    - Attempt duplicate attendee registration with the same email to show the rejection message.
    - Attempt verification of an invalid ticket ID (`EVT999999`) to show the red error card.
    - Attempt duplicate check-in on the already checked-in ticket to show the warning card.

---

## 8. Final Project Status

**Milestone 2 Integration and Testing Status:** **COMPLETE & VERIFIED**  
- Backend REST APIs: **Operational & Validated**  
- Database Integrity: **Enforced & Persistent in MySQL 8.0**  
- Frontend User Interface: **Responsive, Polished & Compliant with Design Tokens**  
- Automated Test Suite: **100% Pass Rate (28 Unit/Integration Tests + 13 Milestone 2 Scenarios)**  
- Ready for Live Examiner / Evaluator Demonstration.
