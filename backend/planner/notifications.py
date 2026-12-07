import logging
from datetime import timedelta
from decimal import Decimal
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone
from django.utils.html import strip_tags

logger = logging.getLogger(__name__)


def _get_base_html_template(title_text, headline, body_html, badge_text=None, badge_color="#3b82f6"):
    badge_html = f'''
        <span style="display:inline-block; padding:4px 12px; font-size:12px; font-weight:600; color:#ffffff; background-color:{badge_color}; border-radius:9999px; margin-bottom:12px; text-transform:uppercase; letter-spacing:0.5px;">
            {badge_text}
        </span>
    ''' if badge_text else ''

    return f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title_text}</title>
</head>
<body style="margin:0; padding:0; background-color:#0f172a; font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color:#e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a; padding:40px 10px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" style="max-width:600px; background-color:#1e293b; border-radius:12px; overflow:hidden; border:1px solid #334155; box-shadow:0 10px 25px rgba(0,0,0,0.5);" cellspacing="0" cellpadding="0">
                    <!-- Brand Header -->
                    <tr>
                        <td style="padding:28px 36px; background:linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); text-align:center;">
                            <h1 style="margin:0; color:#ffffff; font-size:24px; font-weight:700; letter-spacing:1px;">
                                EventSphere
                            </h1>
                            <p style="margin:6px 0 0; color:#93c5fd; font-size:13px;">
                                Smart Event Planning Platform & Resource Management
                            </p>
                        </td>
                    </tr>

                    <!-- Body Content -->
                    <tr>
                        <td style="padding:36px 36px 28px;">
                            {badge_html}
                            <h2 style="margin:0 0 16px; color:#f8fafc; font-size:20px; font-weight:600; line-height:1.4;">
                                {headline}
                            </h2>
                            <div style="color:#cbd5e1; font-size:15px; line-height:1.6;">
                                {body_html}
                            </div>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="padding:24px 36px; background-color:#0f172a; border-top:1px solid #334155; text-align:center;">
                            <p style="margin:0; color:#64748b; font-size:12px; line-height:1.5;">
                                This is an automated notification from <strong>EventSphere</strong>.<br>
                                If you have questions regarding this message, please contact your event organizers.
                            </p>
                            <p style="margin:8px 0 0; color:#475569; font-size:11px;">
                                &copy; {timezone.now().year} EventSphere Platform. All rights reserved.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>"""


def send_notification(
    recipient_email,
    subject,
    message,
    recipient_name='',
    notification_type='General Event Notification',
    html_message=None,
    event=None,
    attendee=None,
    expense=None,
    recipient_user=None,
    fail_silently=True,
):
    """
    Core notification dispatcher that records notification records in MySQL
    and dispatches via Django's configured email backend.
    Failures do not raise exceptions if fail_silently=True.
    """
    from .models import Notification

    clean_email = (recipient_email or '').strip()
    clean_name = (recipient_name or '').strip()

    # Create notification record in Pending status
    notification = Notification.objects.create(
        recipient_email=clean_email,
        recipient_name=clean_name,
        recipient_user=recipient_user,
        notification_type=notification_type,
        subject=subject,
        message=message,
        html_message=html_message or '',
        event=event,
        attendee=attendee,
        expense=expense,
        delivery_status='Pending',
    )

    if not clean_email:
        notification.delivery_status = 'Failed'
        notification.error_message = 'Recipient email address is missing or blank.'
        notification.save(update_fields=['delivery_status', 'error_message', 'updated_at'])
        logger.warning(f"Notification {notification.id} failed: No recipient email.")
        return notification

    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'EventSphere <noreply@eventsphere.local>')

    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=message,
            from_email=from_email,
            to=[clean_email],
        )
        if html_message:
            msg.attach_alternative(html_message, 'text/html')

        msg.send(fail_silently=False)

        notification.delivery_status = 'Sent'
        notification.sent_date = timezone.now()
        notification.error_message = ''
        notification.save(update_fields=['delivery_status', 'sent_date', 'error_message', 'updated_at'])
        logger.info(f"Notification {notification.id} successfully sent to {clean_email}.")

    except Exception as exc:
        err_str = str(exc)
        logger.error(f"Failed to dispatch email for notification {notification.id} to {clean_email}: {err_str}")
        notification.delivery_status = 'Failed'
        notification.error_message = err_str
        notification.save(update_fields=['delivery_status', 'error_message', 'updated_at'])
        if not fail_silently:
            raise exc

    return notification


def retry_notification(notification_id, fail_silently=True):
    """
    Retries sending an existing notification record.
    """
    from .models import Notification
    try:
        notification = Notification.objects.get(id=notification_id)
    except Notification.DoesNotExist:
        return None

    if not notification.recipient_email:
        notification.delivery_status = 'Failed'
        notification.error_message = 'Cannot retry: recipient email is missing.'
        notification.save(update_fields=['delivery_status', 'error_message', 'updated_at'])
        return notification

    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'EventSphere <noreply@eventsphere.local>')
    try:
        msg = EmailMultiAlternatives(
            subject=notification.subject,
            body=notification.message,
            from_email=from_email,
            to=[notification.recipient_email],
        )
        if notification.html_message:
            msg.attach_alternative(notification.html_message, 'text/html')

        msg.send(fail_silently=False)

        notification.delivery_status = 'Sent'
        notification.sent_date = timezone.now()
        notification.error_message = ''
        notification.save(update_fields=['delivery_status', 'sent_date', 'error_message', 'updated_at'])
        logger.info(f"Notification {notification.id} retry successful to {notification.recipient_email}.")
    except Exception as exc:
        err_str = str(exc)
        logger.error(f"Notification {notification.id} retry failed: {err_str}")
        notification.delivery_status = 'Failed'
        notification.error_message = err_str
        notification.save(update_fields=['delivery_status', 'error_message', 'updated_at'])
        if not fail_silently:
            raise exc

    return notification


# ============================================================================
# TEMPLATE BUILDERS & TRIGGER HELPERS
# ============================================================================

def build_registration_confirmation_content(attendee, event):
    """
    Builds plain-text and HTML content for Attendee Registration Confirmation.
    """
    attendee_name = attendee.full_name or attendee.name or "Attendee"
    event_name = event.name if event else "Event"
    event_date = event.start_at.strftime('%B %d, %Y') if (event and event.start_at) else "TBD"
    event_time = f"{event.start_at.strftime('%I:%M %p')} - {event.end_at.strftime('%I:%M %p')}" if (event and event.start_at and event.end_at) else (event.start_at.strftime('%I:%M %p') if (event and event.start_at) else "TBD")
    venue = f"{event.venue.name} ({event.venue.location})" if (event and event.venue) else "Main Auditorium"
    ticket_category = attendee.category or attendee.ticket_type or "General"
    ticket_code = getattr(attendee, 'ticket_id', '') or getattr(attendee, 'ticket_code', '') or f"EVT-{attendee.id:05d}"
    status = attendee.status or "Confirmed"

    subject = f"Registration Confirmed: {event_name} - EventSphere"

    plain_message = f"""Dear {attendee_name},

Thank you for registering for {event_name}! Your registration has been confirmed successfully.

Registration Details:
- Attendee Name: {attendee_name}
- Email: {attendee.email}
- Ticket ID: {ticket_code}
- Category: {ticket_category}
- Status: {status}

Event Information:
- Event: {event_name}
- Date: {event_date}
- Time: {event_time}
- Venue: {venue}

Please present your Ticket ID or this confirmation upon arrival at the venue.
We look forward to seeing you there!

Best regards,
The EventSphere Organizing Team
"""

    body_html = f"""
        <p>Dear <strong>{attendee_name}</strong>,</p>
        <p>Thank you for registering for <strong>{event_name}</strong>! Your registration is confirmed and we are excited to have you join us.</p>
        
        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:20px 0; background-color:#0f172a; border-radius:8px; border:1px solid #334155; font-size:14px;">
            <tr>
                <td style="color:#94a3b8; width:35%;">Ticket ID:</td>
                <td style="color:#38bdf8; font-weight:600; font-family:monospace; font-size:15px;">{ticket_code}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Ticket Category:</td>
                <td style="color:#f1f5f9; font-weight:500;">{ticket_category}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Event Date:</td>
                <td style="color:#f1f5f9; font-weight:500;">{event_date}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Time:</td>
                <td style="color:#f1f5f9; font-weight:500;">{event_time}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Venue / Location:</td>
                <td style="color:#f1f5f9; font-weight:500;">{venue}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Registration Status:</td>
                <td style="color:#22c55e; font-weight:600;">{status}</td>
            </tr>
        </table>

        <p style="margin-top:16px;">Please present your Ticket ID or this email at the check-in desk upon arrival.</p>
    """

    html_message = _get_base_html_template(
        title_text=subject,
        headline=f"You're Registered for {event_name}!",
        body_html=body_html,
        badge_text="Registration Confirmed",
        badge_color="#16a34a"
    )

    return subject, plain_message, html_message


def notify_attendee_registration(attendee, event=None):
    """
    Helper to trigger attendee registration confirmation email.
    """
    if not event and attendee.event:
        event = attendee.event

    subject, plain_msg, html_msg = build_registration_confirmation_content(attendee, event)
    attendee_name = attendee.full_name or attendee.name or "Attendee"

    return send_notification(
        recipient_email=attendee.email,
        recipient_name=attendee_name,
        notification_type='Attendee Registration',
        subject=subject,
        message=plain_msg,
        html_message=html_msg,
        event=event,
        attendee=attendee,
        fail_silently=True
    )


def build_event_reminder_content(attendee, event, days_left):
    """
    Builds plain-text and HTML content for Upcoming Event Reminder.
    """
    attendee_name = attendee.full_name or attendee.name or "Attendee"
    event_name = event.name if event else "Event"
    event_date = event.start_at.strftime('%B %d, %Y') if (event and event.start_at) else "TBD"
    event_time = f"{event.start_at.strftime('%I:%M %p')} - {event.end_at.strftime('%I:%M %p')}" if (event and event.start_at and event.end_at) else (event.start_at.strftime('%I:%M %p') if (event and event.start_at) else "TBD")
    venue = f"{event.venue.name} ({event.venue.location})" if (event and event.venue) else "Main Auditorium"

    timeframe_text = "Tomorrow" if days_left == 1 else f"in {days_left} days"
    subject = f"Reminder: {event_name} is happening {timeframe_text}! - EventSphere"

    plain_message = f"""Dear {attendee_name},

This is a friendly reminder that {event_name} is scheduled to take place {timeframe_text} on {event_date}.

Event Details:
- Event: {event_name}
- Date: {event_date}
- Time: {event_time}
- Venue: {venue}

Description & Overview:
{event.description if event and event.description else 'We have an exciting session planned for you.'}

Check-in instructions:
Please arrive at least 15 minutes before the scheduled start time and have your registration details ready.

We look forward to welcoming you!

Best regards,
The EventSphere Organizing Team
"""

    body_html = f"""
        <p>Dear <strong>{attendee_name}</strong>,</p>
        <p>This is a quick reminder that <strong>{event_name}</strong> is happening <strong>{timeframe_text}</strong>!</p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:20px 0; background-color:#0f172a; border-radius:8px; border:1px solid #334155; font-size:14px;">
            <tr>
                <td style="color:#94a3b8; width:35%;">Date:</td>
                <td style="color:#f1f5f9; font-weight:600;">{event_date}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Time:</td>
                <td style="color:#f1f5f9; font-weight:500;">{event_time}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Venue:</td>
                <td style="color:#f1f5f9; font-weight:500;">{venue}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Countdown:</td>
                <td style="color:#f59e0b; font-weight:600;">{days_left} day{'s' if days_left != 1 else ''} to go</td>
            </tr>
        </table>

        <div style="background-color:#1e293b; border-left:4px solid #3b82f6; padding:12px 16px; margin:16px 0; border-radius:0 6px 6px 0;">
            <strong style="color:#60a5fa; font-size:13px; text-transform:uppercase; letter-spacing:0.5px;">Arrival Note:</strong>
            <p style="margin:4px 0 0; font-size:14px; color:#cbd5e1;">Please arrive at least 15 minutes prior to the start time with your registration details for seamless check-in.</p>
        </div>
    """

    html_message = _get_base_html_template(
        title_text=subject,
        headline=f"Upcoming Event Reminder: {event_name}",
        body_html=body_html,
        badge_text=f"{days_left} Day{'s' if days_left != 1 else ''} Reminder",
        badge_color="#f59e0b"
    )

    return subject, plain_message, html_message


def build_expense_decision_content(expense, decision, reviewer_notes='', reviewer=None):
    """
    Builds plain-text and HTML content for Expense Approval or Rejection notifications.
    decision: 'Approved' or 'Rejected'
    """
    is_approved = decision.strip().lower() == 'approved'
    status_label = "Approved" if is_approved else "Rejected"
    badge_color = "#16a34a" if is_approved else "#dc2626"
    event_name = expense.event.name if expense.event else "Event"
    reviewer_name = (reviewer.get_full_name() or reviewer.username) if reviewer else "Finance / Event Administrator"

    subject = f"Expense Request {status_label}: {expense.title} (₹{expense.amount}) - EventSphere"

    plain_message = f"""Dear Team Member,

Your expense request has been {status_label.upper()} by {reviewer_name}.

Expense Summary:
- Expense Title: {expense.title}
- Event: {event_name}
- Category: {expense.category}
- Amount: ₹{expense.amount}
- Decision: {status_label}
- Reviewer: {reviewer_name}
{f'- Reviewer Remarks: {reviewer_notes}' if reviewer_notes else ''}

Please refer to the EventSphere Budget & Expense Dashboard for complete financial records.

Best regards,
EventSphere Finance & Resource Coordination System
"""

    notes_html = f"""
        <div style="background-color:#0f172a; border-left:4px solid {'#16a34a' if is_approved else '#dc2626'}; padding:12px 16px; margin:16px 0; border-radius:0 6px 6px 0;">
            <strong style="color:#94a3b8; font-size:13px; text-transform:uppercase;">Reviewer Remarks:</strong>
            <p style="margin:4px 0 0; font-size:14px; color:#f1f5f9;">{reviewer_notes}</p>
        </div>
    """ if reviewer_notes else ''

    body_html = f"""
        <p>Your expense request has been reviewed and marked as <strong style="color:{badge_color};">{status_label.upper()}</strong>.</p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="margin:20px 0; background-color:#0f172a; border-radius:8px; border:1px solid #334155; font-size:14px;">
            <tr>
                <td style="color:#94a3b8; width:35%;">Expense Item:</td>
                <td style="color:#f1f5f9; font-weight:600;">{expense.title}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Associated Event:</td>
                <td style="color:#f1f5f9; font-weight:500;">{event_name}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Category:</td>
                <td style="color:#f1f5f9; font-weight:500;">{expense.category}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Amount:</td>
                <td style="color:#38bdf8; font-weight:700; font-size:16px;">₹{expense.amount}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Status:</td>
                <td style="color:{badge_color}; font-weight:700;">{status_label}</td>
            </tr>
            <tr>
                <td style="color:#94a3b8;">Reviewed By:</td>
                <td style="color:#f1f5f9; font-weight:500;">{reviewer_name}</td>
            </tr>
        </table>
        {notes_html}
    """

    html_message = _get_base_html_template(
        title_text=subject,
        headline=f"Expense Request {status_label}",
        body_html=body_html,
        badge_text=f"Expense {status_label}",
        badge_color=badge_color
    )

    return subject, plain_message, html_message


def notify_expense_decision(expense, decision, reviewer_notes='', reviewer=None):
    """
    Helper to trigger expense approval or rejection notification.
    Sends notification to the requester's email if available, or event organizer.
    """
    recipient_email = ''
    recipient_name = ''
    recipient_user = None

    if expense.requested_by:
        recipient_user = expense.requested_by
        recipient_email = expense.requested_by.email
        recipient_name = expense.requested_by.get_full_name() or expense.requested_by.username

    # Fallback to event organizer or fallback email if no requester email
    if not recipient_email and expense.event and expense.event.organizer:
        recipient_user = expense.event.organizer
        recipient_email = expense.event.organizer.email
        recipient_name = expense.event.organizer.get_full_name() or expense.event.organizer.username

    if not recipient_email:
        # Default fallback to settings DEFAULT_FROM_EMAIL or admin email
        recipient_email = getattr(settings, 'NOTIFICATION_DEFAULT_FALLBACK_EMAIL', 'organizer@eventsphere.local')
        recipient_name = "Event Organizer"

    notification_type = 'Expense Approved' if decision.lower() == 'approved' else 'Expense Rejected'
    subject, plain_msg, html_msg = build_expense_decision_content(expense, decision, reviewer_notes, reviewer)

    return send_notification(
        recipient_email=recipient_email,
        recipient_name=recipient_name,
        notification_type=notification_type,
        subject=subject,
        message=plain_msg,
        html_message=html_msg,
        event=expense.event,
        expense=expense,
        recipient_user=recipient_user,
        fail_silently=True
    )


# ============================================================================
# AUTOMATED REMINDER BATCH RUNNER
# ============================================================================

def send_upcoming_event_reminders(target_days=(7, 3, 1), dry_run=False, force=False):
    """
    Finds events scheduled in `target_days` days from today,
    identifies confirmed registered attendees, and dispatches reminder notifications.
    Skips attendees who have already received a reminder for this target day today
    unless force=True.
    """
    from .models import Event, Notification

    today = timezone.localdate()
    results = {
        'run_date': str(today),
        'dry_run': dry_run,
        'force': force,
        'target_days': list(target_days),
        'reminders_sent': 0,
        'reminders_skipped': 0,
        'reminders_failed': 0,
        'details': [],
    }

    for days in target_days:
        target_date = today + timedelta(days=days)
        events = Event.objects.filter(start_at__date=target_date).exclude(status__in=['Cancelled', 'Completed'])

        for event in events:
            attendees = event.attendees.exclude(status='Cancelled')

            for attendee in attendees:
                if not attendee.email or not attendee.email.strip():
                    results['reminders_skipped'] += 1
                    results['details'].append({
                        'event': event.name,
                        'attendee': attendee.name,
                        'reason': 'No email address',
                        'status': 'Skipped'
                    })
                    continue

                # Check if reminder already sent today for this event & attendee
                already_sent = Notification.objects.filter(
                    event=event,
                    attendee=attendee,
                    notification_type='Event Reminder',
                    delivery_status='Sent',
                    created_at__date=today,
                ).exists()

                if already_sent and not force:
                    results['reminders_skipped'] += 1
                    results['details'].append({
                        'event': event.name,
                        'attendee': attendee.name,
                        'email': attendee.email,
                        'days_left': days,
                        'reason': 'Already sent today',
                        'status': 'Skipped'
                    })
                    continue

                if dry_run:
                    results['reminders_sent'] += 1
                    results['details'].append({
                        'event': event.name,
                        'attendee': attendee.name,
                        'email': attendee.email,
                        'days_left': days,
                        'status': 'Dry-run simulated'
                    })
                    continue

                subject, plain_msg, html_msg = build_event_reminder_content(attendee, event, days)
                notif = send_notification(
                    recipient_email=attendee.email,
                    recipient_name=attendee.full_name or attendee.name or "Attendee",
                    notification_type='Event Reminder',
                    subject=subject,
                    message=plain_msg,
                    html_message=html_msg,
                    event=event,
                    attendee=attendee,
                    fail_silently=True,
                )

                if notif.delivery_status == 'Sent':
                    results['reminders_sent'] += 1
                    results['details'].append({
                        'event': event.name,
                        'attendee': attendee.name,
                        'email': attendee.email,
                        'days_left': days,
                        'notification_id': notif.id,
                        'status': 'Sent'
                    })
                else:
                    results['reminders_failed'] += 1
                    results['details'].append({
                        'event': event.name,
                        'attendee': attendee.name,
                        'email': attendee.email,
                        'days_left': days,
                        'notification_id': notif.id,
                        'error': notif.error_message,
                        'status': 'Failed'
                    })

    return results
