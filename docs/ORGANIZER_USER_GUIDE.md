# EventSphere — Organizer User Guide

**System Name:** EventSphere (Smart Event Planning & Resource Management System)  
**Target Audience:** Event Organizers, Event Directors, Operations Managers, Gate Staff  
**Version:** Milestone 4 Final Release  

---

## Welcome to EventSphere

EventSphere is an all-in-one smart event planning and resource management platform. Whether you are organizing a small technical workshop or a major global conference with thousands of attendees, EventSphere provides an intuitive, integrated workflow covering scheduling, venues, resources, badges, ticketing, budgets, sponsorships, and AI-assisted operational forecasting.

---

## Table of Contents
1. [Logging into EventSphere](#1-logging-into-eventsphere)
2. [Navigating the Organizer Dashboard](#2-navigating-the-organizer-dashboard)
3. [Event Creation & Scheduling](#3-event-creation--scheduling)
4. [Attendee Management & QR Code Check-In](#4-attendee-management--qr-code-check-in)
5. [Vendor & Contract Management](#5-vendor--contract-management)
6. [Budgeting & Expense Approvals](#6-budgeting--expense-approvals)
7. [Sponsorship & Funding Tracking](#7-sponsorship--funding-tracking)
8. [Analytics & Dynamic Reporting](#8-analytics--dynamic-reporting)
9. [Resource Optimization & Conflict Detection](#9-resource-optimization--conflict-detection)
10. [Operational Forecasting & Demand Planning](#10-operational-forecasting--demand-planning)

---

## 1. Logging into EventSphere

### How to Access the Application
1. Open your web browser (Chrome, Edge, Safari, or Firefox).
2. Navigate to the application URL:
   - **Local Environment:** `http://localhost:5173`
   - **Docker / Production:** `http://localhost` or `https://yourdomain.com`
3. The EventSphere login page will appear.

### Credentials
- **Admin / Organizer Account:**
  - Username: `admin`
  - Password: `admin123`
- Click the **Log In** button. Upon authentication, you will be redirected to the **Organizer Dashboard**.

### Logging Out
To log out securely, click your user avatar or the **Sign Out** button located in the top-right corner of the top navigation bar.

---

## 2. Navigating the Organizer Dashboard

The dashboard is your central operational overview:

- **Executive KPI Cards (Top Banner):**
  - **Total Events:** Active and upcoming scheduled events.
  - **Total Registrations:** Across all categories (VIP, General, Speakers).
  - **Total Budget & Expenses:** Approved spending and budget balance.
  - **Active Venues & Vendors:** Real-time contracted partners.
- **Interactive Visualizations:**
  - **Registration Trajectory:** Daily registration trends over time.
  - **Budget vs. Expense Comparison:** Spend percentages per event.
  - **Category Breakdown:** Pie charts representing attendees by pass tier.
- **Quick Actions Menu:** One-click shortcuts to create an event, register an attendee, or view resource conflicts.

---

## 3. Event Creation & Scheduling

### Creating a New Event
1. Click **Events** in the left sidebar navigation.
2. Click the **+ Create New Event** button in the top-right corner.
3. Fill in the event details form:
   - **Event Name:** e.g., *"National AI Summit 2026"*
   - **Event Type / Category:** Conference, Workshop, Seminar, Hackathon, or Gala.
   - **Start & End Date/Time:** Select the scheduled event timeline.
     > **Note:** The end timestamp must always be later than the start timestamp.
   - **Venue Selection:** Choose an available venue from the dropdown.
     > **Smart Collision Prevention:** If another event is already booked at that venue during your selected time window, EventSphere will notify you of the conflict and prevent double-booking.
   - **Expected Attendees:** Target capacity (e.g., 250).
   - **Allocated Budget:** e.g., `₹300,000`.
4. Click **Save Event**. The event will appear immediately across all system modules.

### Updating or Editing Events
1. In the **Events** directory, locate the event card or row.
2. Click the **Edit (Pencil)** icon.
3. Modify any details (expected attendees, description, dates) and click **Update Event**.

---

## 4. Attendee Management & QR Code Check-In

### Registering New Attendees
1. Navigate to **Attendees** from the sidebar.
2. Click **+ Register Attendee**.
3. Enter attendee information:
   - Full Name, Email Address, and Phone Number.
   - Select the target **Event**.
   - Select **Category** (`VIP`, `Speaker`, `Guest`, `General`, `Volunteer`).
   - Select **Ticket Tier** (`VIP Pass`, `General Admission`, `Delegate`).
4. Click **Submit Registration**.
5. EventSphere automatically generates:
   - A sequential ticket number with the format `EVT...` (e.g., `EVT1001`).
   - A secure, cryptographically unique QR token.
   - A printable digital badge with a scannable QR code.

### Scanning & Verifying QR Badges at the Event Gate
1. Navigate to **Attendee Attendance** from the sidebar.
2. You can verify entry in two ways:
   - **Live Camera Scanner:** Click **Open Camera Scanner** and point the webcam or mobile camera at the attendee's badge.
   - **Manual Search:** Enter the ticket number or email in the search field.
3. **Instant Validation Results:**
   - **Green (VALID):** Badge is genuine and registration is active. Click **Confirm Check-In** to mark the attendee as `PRESENT`.
   - **Yellow (ALREADY CHECKED IN):** Alerts gate staff that this badge was already used, showing the exact check-in time and terminal gate.
   - **Red (INVALID / CANCELLED):** Forged, expired, or cancelled tickets are blocked immediately.

---

## 5. Vendor & Contract Management

1. Click **Vendors** in the sidebar.
2. **Adding a New Vendor:** Click **+ Add Vendor**. Enter company name, contact person, email, phone, and service category (e.g., Catering, Audio/Visual, Security, Photography).
3. **Assigning Vendors to Events:**
   - Open the **Vendor Assignments** tab.
   - Click **Assign Vendor**.
   - Select the vendor, target event, agreed contract amount (e.g., `₹45,000`), and service dates.
   - Click **Confirm Assignment**.

---

## 6. Budgeting & Expense Approvals

EventSphere enforces strict financial controls to ensure event budgets are never unknowingly exceeded.

### Setting an Event Budget
1. Navigate to **Budgets & Expenses**.
2. Select your event and enter the total allocated budget amount.

### Submitting an Expense
1. Click **+ Add Expense**.
2. Provide expense title (e.g., *"Stage Sound Rigging"*), category (Equipment, Marketing, Catering, Venue), amount, and payment status.
3. The expense is created in **Pending** status.

### Approving or Rejecting Expenses
- As an authorized organizer, review pending expenses in the table.
- Click **Approve (Checkmark)**: The expense is approved and deducted from the remaining budget.
- Click **Reject (X)**: Enter rejection remarks (e.g., *"Not covered under contract"*).
- **Automated Formula Verification:**
  $$\text{Remaining Budget} = \text{Total Allocated Budget} - \text{Approved Expenses}$$
  *(Pending and rejected expenses are strictly excluded from spent calculations).*

---

## 7. Sponsorship & Funding Tracking

1. Navigate to **Sponsorships** in the sidebar.
2. **Adding a Sponsor:** Click **+ Add Sponsor**.
   - Enter sponsor organization, contact person, committed amount (e.g., `₹100,000`), and category (Title Sponsor, Platinum, Gold, Silver).
3. **Recording Payments:**
   - When a sponsorship milestone installment is received, click **Record Payment**.
   - Enter the payment amount (e.g., `₹50,000`).
   - The status updates automatically from *Pledged* to *Partially Paid* or *Fully Paid*.

---

## 8. Analytics & Dynamic Reporting

The **Reports & Data Visualization** page allows organizers to generate live reports, filter data, and export official documents:

### Available Reports
1. **Event Performance Report:** Displays status, registered attendees, check-in count, total budget, approved spend, remaining balance, and utilization percentage.
2. **Attendee Registration Report:** Detailed registry of all participants, ticket types, contact info, and check-in timestamps.
3. **Budget & Financial Report:** Itemized financial breakdown by category and event.
4. **Vendor Performance Report:** Active vendor assignments, contract values, and service delivery records.

### Filtering Data
- Use the **Event Dropdown** to view single-event or organization-wide data.
- Set **Start Date** and **End Date** filters.
- Filter by status (`Upcoming`, `In Progress`, `Completed`, `Cancelled`).

### Exporting Documents
- **Download CSV:** Click **Export to CSV**. Generates an Excel-ready UTF-8 BOM spreadsheet.
- **Download PDF:** Click **Download PDF Report**. Generates a branded, two-pass corporate PDF report featuring page numbers, summary KPI tables, and organized data grids.

---

## 9. Resource Optimization & Conflict Detection

1. Click **Resource Optimization** in the sidebar.
2. **Resource Overview:** Review current inventory levels for AV equipment, projectors, chairs, microphones, and staging.
3. **Utilization Ratios:** Gauge whether resources are over-utilized or sitting idle.
4. **Booking Conflicts:** If multiple organizers request the same equipment for overlapping events, the conflict detection card flags the shortage and proposes alternative available resources.
5. **Smart Recommendations:** Provides automated suggestions for right-sizing venue choices based on expected attendance vs. room capacity.

---

## 10. Operational Forecasting & Demand Planning

1. Click **Operational Forecasting** in the sidebar.
2. **Attendance Forecasting:** Analyzes historical check-in rates and category interest to project estimated attendance for upcoming events.
3. **Venue Requirements:** Predicts venue capacity requirements to prevent overcrowding.
4. **Equipment Demand Forecast:** Anticipates audio, visual, and seating requirements for future dates.
5. **6-Month Planning Timeline:** Displays forecasted resource demand curves to guide procurement and vendor contracting well in advance.

---

## Technical Support & Questions

For questions or assistance regarding EventSphere operations, consult the [API Documentation](file:///c:/Users/SAIKUMAR/OneDrive/Desktop/Smart%20Event%20Planning%20%26%20Resource%20Management%20System/docs/API_DOCUMENTATION.md) or contact your platform administrator.
