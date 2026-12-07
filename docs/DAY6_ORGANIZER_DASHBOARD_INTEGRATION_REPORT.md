# Day 6 – Organizer Dashboard & Milestone 3 Integration Testing Report

**Project Name:** Smart Event Planning Platform with Resource Coordination System  
**Application Name:** EventSphere  
**Platform Architecture:** React.js + Django REST Framework + MySQL  
**Date:** November 14, 2026  
**Status:** Completed & 100% Verified  

---

## 1. Executive Summary

Milestone 3 integration has been completed successfully. All sub-modules developed across Days 1 through 5—**Event Management, Attendee Registration, Budget Tracking, Expense Approval Workflow, Sponsorship Management, and Workflow Automation/Notifications**—are now unified into a single, cohesive **Organizer Dashboard**.

### Key Achievements
- **Centralized Operational Dashboard:** Real-time visibility across all event operations, financial metrics, approval queues, and notification dispatch audits.
- **Dynamic Aggregation API:** `GET /api/dashboard/organizer-summary/` with live MySQL calculations, zero hardcoded values, and optional `?event_id=` portfolio filtering.
- **Strict Financial Formulas:**
  - $\text{Total Approved Expenses} = \sum \text{Approved Expenses}$ (Pending & Rejected strictly excluded)
  - $\text{Remaining Budget} = \text{Total Budget} - \text{Total Approved Expenses}$
  - $\text{Budget Utilization (\%)} = \left(\frac{\text{Total Approved Expenses}}{\text{Total Budget}}\right) \times 100$
  - $\text{Total Sponsorship Revenue} = \sum \text{Amount Received}$ (Committed unpaid strictly excluded)
  - $\text{Pending Sponsorship} = \text{Total Sponsorship Value} - \text{Total Sponsorship Revenue}$
- **End-to-End Test Suite:** Automated integration test suite (`test_day6_integration_scenarios.py`) verified all 14 required integration test cases with a **100% pass rate**.

---

## 2. Milestone 3 Integration Test Report (Task 12)

| S.No. | Module | Test Case | Expected Result | Actual Result | Status |
|:---:|---|---|---|---|:---:|
| **1** | **Event** | Create Event | Event saved in MySQL with HTTP 201 | Event #130 'Day 6 Integration Summit' saved successfully with HTTP 201 | **PASS** |
| **2** | **Attendee** | Register Attendee | Registration saved with ticket in MySQL | Attendee #3018 registered with Ticket EVT1023 (HTTP 201) | **PASS** |
| **3** | **Attendee** | Cancel Registration | Registration cancelled and excluded from active | Attendee #3019 cancelled successfully (Status=Cancelled, HTTP 200) | **PASS** |
| **4** | **Budget** | Assign Budget | Budget saved and linked to Event | Budget #10 assigned with ₹200,000 for Event #130 (HTTP 201) | **PASS** |
| **5** | **Expense** | Add Expense | Expense saved in Pending status | Expense #27 saved with ₹45,000 in Pending status (HTTP 201) | **PASS** |
| **6** | **Expense** | Approve Expense | Status updated to Approved; spending counted | Expense #27 Approved with remarks; counts toward official spending | **PASS** |
| **7** | **Expense** | Reject Expense | Status updated to Rejected; spending excluded | Expense #28 Rejected with remarks; excluded from official spending | **PASS** |
| **8** | **Sponsorship** | Register Sponsor | Sponsor saved with committed amount | Sponsor #7 'Infosys Tech Global' committed ₹80,000 as Platinum Sponsor | **PASS** |
| **9** | **Sponsorship** | Record Payment | Revenue updated in MySQL | Payment of ₹50,000 recorded. Total Received=₹50,000, Status=Partially Paid | **PASS** |
| **10** | **Notification** | Registration Email | Confirmation notification generated | Notification #30 generated and dispatched with ticket details to attendee | **PASS** |
| **11** | **Notification** | Event Reminder | Automated reminders dispatched | Upcoming reminder runner executed; 6 reminders dispatched successfully | **PASS** |
| **12** | **Notification** | Approval & Rejection Emails | Decision notifications generated | Approval Notif #32 and Rejection Notif #33 generated with remarks | **PASS** |
| **13** | **Dashboard** | Summary Information | Correct values displayed dynamically | Dashboard updated: Events=9, Attendees=24, Budget=₹10.15L, Exp=₹1.50L, SponsRev=₹2.45L | **PASS** |
| **14** | **Integration** | Module Integration | All modules operate together harmoniously | Event #130 isolated summary verified: Budget=₹200k, Exp=₹45k, Remaining=₹155k (22.5%) | **PASS** |

---

## 3. Organizer Dashboard Architecture & API Specification

### Endpoint
`GET /api/dashboard/organizer-summary/`  
*Supports optional query parameter: `?event_id=<id>` for single-event filtering.*

### JSON Response Schema
```json
{
  "total_events": 9,
  "total_registered_attendees": 24,
  "total_budget": 1015000.0,
  "total_approved_expenses": 150000.0,
  "remaining_budget": 865000.0,
  "budget_utilization": 14.78,
  "total_sponsors": 7,
  "total_sponsorship_value": 375000.0,
  "total_sponsorship_revenue": 245000.0,
  "pending_sponsorship_amount": 130000.0,
  "pending_expense_approvals": 3,
  "approved_expense_requests": 6,
  "rejected_expense_requests": 2,
  "total_notifications": 33,
  "sent_notifications": 33,
  "pending_notifications": 0,
  "failed_notifications": 0,
  "active_registrations": 22,
  "cancelled_registrations": 2,
  "checked_in_attendees": 7,
  "is_over_budget": false,
  "expenses_by_category": {
    "Venue": 12000.0,
    "Catering": 8000.0,
    "Staffing": 0.0,
    "Marketing": 0.0,
    "Logistics": 0.0,
    "Equipment": 70000.0
  },
  "sponsorships_by_category": { ... },
  "events_overview": [ ... ],
  "recent_attendees": [ ... ],
  "recent_expenses": [ ... ],
  "recent_notifications": [ ... ]
}
```

---

## 4. Dashboard UI Sections Overview (React Frontend)

The Organizer Dashboard in [frontend/src/pages/Dashboard.jsx](file:///c:/Users/SAIKUMAR/OneDrive/Desktop/Smart Event Planning %26 Resource Management System/frontend/src/pages/Dashboard.jsx) is structured into 8 operational panels:

1. **Header & Portfolio Filter:** Event selector (`All Events` vs individual event) and live MySQL status badge with sync trigger.
2. **8 Core Summary Cards:**
   - Total Events
   - Registered Attendees (with active registration badge)
   - Total Event Budget (in `₹`)
   - Total Approved Expenses (in `₹`)
   - Remaining Budget (in `₹`, with utilization percentage)
   - Total Sponsorship Revenue Received (in `₹`, with pending note)
   - Pending Expense Approvals (Orange indicator)
   - Approved Expense Requests (Green indicator)
3. **Event Operations Portfolio Table:** Full table displaying Event Name, Schedule, Venue, Status, Active/Total Attendees, Budget, Approved Spending, Remaining Balance, and Sponsorship Revenue with navigation buttons.
4. **Budget & Expense Utilization Panel:** Interactive progress bar, metric callouts in `₹`, and approved spending category breakdown (`Venue`, `Catering`, `Staffing`, `Marketing`, `Logistics`, `Equipment`).
5. **Sponsorship Revenue Management Panel:** 4 metric cards (Total Sponsors, Committed Value, Revenue Received, Pending Amount) and tier-by-tier revenue breakdown (`Title`, `Platinum`, `Gold`, `Silver`, `Bronze`, `General`).
6. **Expense Approval Queue Panel:** Color-coded status pills (Pending: Orange, Approved: Green, Rejected: Red) and recent requests queue with title, category, amount in `₹`, and reviewer remarks.
7. **Attendee Registration & Entry Panel:** Active vs Checked-in vs Cancelled registrations counter and recent attendee list with ticket IDs and entry status.
8. **Workflow Automation & Notification Audit:** Real-time dispatch counts (Sent, Pending, Failed) and live audit log table.
9. **Interactive Calendar & System Diagnostics:** Monthly calendar with event indicator dots and infrastructure health diagnostics (Database, Payment Gateway, Email Dispatcher, File Storage).

---

## 5. Milestone 3 Demonstration Guide (Task 14)

### Demonstration Step-by-Step Script

| Step | Action | Expected Demonstration Behavior |
|:---:|---|---|
| **1** | Open Application | Open `http://localhost:5173/` in browser. Vite frontend connects to Django backend (`http://127.0.0.1:8000`). |
| **2** | Organizer Login | Ensure organizer credentials (`admin:admin123`) are active in session. |
| **3** | Display Organizer Dashboard | Navigate to Dashboard tab. Point out the 8 Summary Cards displaying live MySQL data in Indian Rupees (`₹`). |
| **4** | Event Portfolio Overview | Show the Event Operations table displaying individual event attendee counts, budgets, expenses, and sponsorship revenues. |
| **5** | Register New Attendee | Click "Register Attendee" quick action or navigate to `Attendees & Attendance` -> Register `Aarav Sharma` for an upcoming event. |
| **6** | Show Attendee Information | Verify new attendee registration appears with ticket ID `EVT-XXXXX` and active status. Demonstrate search and filter. |
| **7** | Assign Budget to Event | Navigate to `Budget & Expenses` -> Select an event and assign or update its budget (e.g. ₹2,00,000). |
| **8** | Add an Expense Request | Submit an expense request (e.g. `Stage Rigging`, `Equipment`, ₹45,000) under the event. Status starts as `Pending`. |
| **9** | Expense Approval Workflow | Log in as organizer -> Navigate to `Sponsors & Approvals` -> Approve the ₹45,000 request with remarks. Reject an out-of-policy request. |
| **10** | Register a Sponsor | In `Sponsors & Approvals` -> Register `Infosys Tech Global` under Platinum tier for ₹80,000. |
| **11** | Record Sponsorship Payment | Open Record Payment modal -> Enter ₹50,000 payment. Payment status transitions to `Partially Paid`. |
| **12** | Display Sponsorship Revenue | Show Sponsorship Revenue card updating from ₹0 to ₹50,000 (actual cash received), with ₹30,000 pending. |
| **13** | Updated Budget & Remaining Balance | Verify approved ₹45,000 expense is deducted from the ₹2,00,000 budget, leaving exactly ₹1,55,000 remaining (22.5% utilization). |
| **14** | Attendee Confirmation Email | Navigate to `Notifications & Alerts` -> Show attendee registration confirmation email recorded in `Sent` status with ticket ID. |
| **15** | Trigger Event Reminders | Click "Schedule Reminders" -> Run reminders runner -> Show upcoming event reminder emails dispatched for confirmed attendees. |
| **16** | Expense Approval Notification | Show automated notification sent to the expense requester containing the reviewer's approval remarks. |
| **17** | Return to Organizer Dashboard | Click "Dashboard" in sidebar. |
| **18** | Verify Synchronized Values | Verify all 8 Summary Cards and operational tables instantly display the updated database values without page reload. |

---

## 6. Comprehensive Test Suite Summary

All 6 test suites were executed against the live system and achieved a **100% pass rate**:

- **Day 1: Event Management REST APIs:** 7 / 7 Passed (100%)
- **Day 2: Attendee Registration & Ticketing:** 11 / 11 Passed (100%)
- **Day 3: Budget Tracking & Expenses:** 16 / 16 Passed (100%)
- **Day 4: Sponsorships & Approval Workflow:** 17 / 17 Passed (100%)
- **Day 5: Workflow Automation & Notifications:** 28 / 28 Passed (100%)
- **Day 6: Milestone 3 Integration & Dashboard:** 14 / 14 Passed (100%)
- **Total Combined Test Coverage:** **93 / 93 Test Cases Passed (100%)**

