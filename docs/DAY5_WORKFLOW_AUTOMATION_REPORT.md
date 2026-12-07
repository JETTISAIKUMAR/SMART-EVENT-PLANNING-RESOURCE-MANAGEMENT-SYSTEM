# Day 5 – Workflow Automation: Notifications & Reminders Deliverable Report

**Project Name:** Smart Event Planning Platform with Resource Coordination System  
**Application Name:** EventSphere  
**Date:** November 14, 2026  
**Status:** Completed & 100% Verified  

---

## 1. Executive Summary

Day 5 implementation introduces end-to-end workflow automation and multi-channel notification services for EventSphere. The system now provides:
- **Centralized Email & Notification Service:** Environment-configured SMTP/Console dispatch with zero exposed credentials in source code.
- **MySQL-Backed Notification Ledger:** Complete historical auditing in `planner_notification` recording delivery status (`Pending`, `Sent`, `Failed`), retry count, sent timestamps, and error messages.
- **Fail-Safe Dispatch Architecture:** Failures in email transport never block attendee registrations or expense approval workflows.
- **Responsive HTML & Plain-Text Templates:** Modern, dark-themed responsive templates for Registration Confirmations, Upcoming Event Reminders, Expense Approvals, and Expense Rejections.
- **Automated Event Reminder Scheduling:** Configurable management command `send_event_reminders` with duplicate prevention, cancellation checks, dry-run simulation, and OS scheduler support (Windows Task Scheduler and Linux cron).
- **Comprehensive REST APIs & React Dashboard:** Full CRUD, delivery statistics, batch trigger, and retry APIs coupled with a React management UI.

---

## 2. Notification Service Configuration & Environment Setup

### Environment Variables
Environment variables are configured in `.env` (with documentation in `.env.example` and `backend/.env.example`):
```bash
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_HOST_USER=your_email@gmail.com
EMAIL_HOST_PASSWORD=your_app_specific_password
EMAIL_USE_TLS=True
DEFAULT_FROM_EMAIL=EventSphere <noreply@eventsphere.local>
```
*For local development and testing, `django.core.mail.backends.console.EmailBackend` safely outputs full email streams to stdout without sending live external emails.*

---

## 3. Database Model Architecture (`Notification`)

Defined in `backend/planner/models.py` and mapped to table `planner_notification`:

| Field | Type | Description |
|---|---|---|
| `id` | BigAutoField | Primary Key |
| `recipient_email` | EmailField | Recipient target address |
| `recipient_name` | CharField(200) | Recipient display name |
| `recipient_user` | ForeignKey(User) | Associated Django user (optional) |
| `notification_type` | CharField(50) | `Attendee Registration`, `Event Reminder`, `Expense Approved`, `Expense Rejected`, `General Event Notification` |
| `subject` | CharField(255) | Email/notification subject line |
| `message` | TextField | Plain-text content |
| `html_message` | TextField | Formatted HTML content with responsive styling |
| `event` | ForeignKey(Event) | Associated event (optional) |
| `attendee` | ForeignKey(Attendee) | Associated attendee (optional) |
| `expense` | ForeignKey(Expense) | Associated expense record (optional) |
| `delivery_status` | CharField(20) | `Pending`, `Sent`, `Failed` |
| `error_message` | TextField | Stacktrace / reason if failed |
| `sent_date` | DateTimeField | Timestamp of successful dispatch |
| `created_at` | DateTimeField | Creation timestamp |
| `updated_at` | DateTimeField | Last update timestamp |

---

## 4. Reusable Email Templates

All email messages generate dual-format (Plain-text and HTML) payloads:
1. **Attendee Registration Confirmation:**
   - Subject: `Registration Confirmed: {event.name} - EventSphere`
   - Content: Attendee Name, Email, Ticket ID (`EVT-XXXXX`), Ticket Category, Event Date, Start/End Time, Venue Location, Check-in instructions.
2. **Upcoming Event Reminder:**
   - Subject: `Reminder: {event.name} is happening in {days} days! - EventSphere`
   - Content: Countdown badge, Agenda/Description, Venue details, Arrival & Check-in instructions.
3. **Expense Approval Notification:**
   - Subject: `Expense Request Approved: {expense.title} (₹{expense.amount}) - EventSphere`
   - Content: Expense details, Event name, Category, Amount in INR (`₹`), Reviewer username, Reviewer remarks callout.
4. **Expense Rejection Notification:**
   - Subject: `Expense Request Rejected: {expense.title} (₹{expense.amount}) - EventSphere`
   - Content: Expense details, Category, Amount in INR (`₹`), Rejection reason callout.

---

## 5. Event Reminder Scheduling Guide

### Django Management Command
```bash
# Run reminders for default intervals (7 days, 3 days, 1 day prior):
python backend/manage.py send_event_reminders

# Run reminders with custom day intervals:
python backend/manage.py send_event_reminders --days 14 7 3 1

# Simulate without dispatching emails or saving notification records:
python backend/manage.py send_event_reminders --dry-run

# Force send (bypasses same-day duplicate check):
python backend/manage.py send_event_reminders --force
```

### Windows Task Scheduler Setup
1. Open **Task Scheduler** (`taskschd.msc`).
2. Click **Create Basic Task...** and name it `EventSphere_Daily_Reminders`.
3. Set Trigger to **Daily** at `08:00 AM`.
4. Set Action to **Start a program**:
   - **Program/script:** `python.exe` (or full path `C:\Users\SAIKUMAR\AppData\Local\Programs\Python\Python310\python.exe`)
   - **Add arguments:** `backend\manage.py send_event_reminders`
   - **Start in:** `C:\Users\SAIKUMAR\OneDrive\Desktop\Smart Event Planning & Resource Management System`
5. Click **Finish**.

### Linux / Unix Cron Configuration
Add the following entry to `crontab -e` to run every morning at 8:00 AM:
```bash
0 8 * * * cd /path/to/project && /path/to/venv/bin/python backend/manage.py send_event_reminders >> /var/log/eventsphere_reminders.log 2>&1
```

---

## 6. REST API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/notifications/` | View all notifications (supports `?type=`, `?status=`, `?event=`, `?search=`) |
| `GET` | `/api/notifications/{id}/` | Retrieve single notification detail with HTML content |
| `POST` | `/api/notifications/` | Dispatch custom/manual notification |
| `GET` | `/api/notifications/status/` | Overall delivery KPI summary (total, sent, pending, failed, rates) |
| `POST` | `/api/notifications/{id}/retry/` | Retry transmission of pending or failed notification |
| `POST` | `/api/notifications/trigger-reminders/` | Programmatically run upcoming event reminder runner |

---

## 7. Frontend Integration

1. **New Page `frontend/src/pages/Notifications.jsx`:**
   - 4 KPI metric cards (Total Dispatches, Delivered/Sent, Queued/Pending, Failed Attempts).
   - Real-time search by subject, recipient email, name, message body.
   - Dropdown filtering by notification type, status, and event.
   - Interactive Detail View Modal with dual HTML rendering (`iframe` sandbox) and Plain-Text preview tabs.
   - Schedule Reminders Modal with configurable day offsets, dry-run toggle, and force send switch.
   - Compose Notification Modal for manual organizer dispatches.
   - Direct inline Retry action for failed or pending records.
2. **Navigation Updates:**
   - Added `Notifications & Alerts` with `Bell` icon to `Sidebar.jsx`.
   - Wired Topbar notification bell icon to navigate directly to the Notification Center.
   - Added Quick Action shortcut button on `Dashboard.jsx`.
   - Added routes in `App.jsx` (`notifications`, `notification`, `reminders`).
   - Production bundle compiled successfully with Vite (`✓ built in 4.34s`).

---

## 8. Test Verification & Results

All 5 project test suites were executed against the live system and achieved a **100% pass rate**:
- **Day 1 (Event Management):** 7 / 7 Passed (100%)
- **Day 2 (Attendee Registration):** 11 / 11 Passed (100%)
- **Day 3 (Budget & Expenses):** 16 / 16 Passed (100%)
- **Day 4 (Sponsorship & Approvals):** 17 / 17 Passed (100%)
- **Day 5 (Workflow Automation & Notifications):** 28 / 28 Passed (100%)
- **Total Combined Test Coverage:** 79 / 79 Test Assertions Passed (100%)

