from django.core.management.base import BaseCommand
from planner.notifications import send_upcoming_event_reminders


class Command(BaseCommand):
    help = "Dispatches automated event reminder notifications to registered attendees for upcoming events (e.g. 7 days, 3 days, 1 day prior)."

    def add_arguments(self, parser):
        parser.add_argument(
            '--days',
            nargs='+',
            type=int,
            default=[7, 3, 1],
            help="Days prior to event date to send reminders for (default: 7 3 1)",
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help="Simulate reminder run without actually dispatching emails or saving notification records.",
        )
        parser.add_argument(
            '--force',
            action='store_true',
            help="Force sending reminders even if a reminder was already sent today for this event & attendee.",
        )

    def handle(self, *args, **options):
        days = options['days']
        dry_run = options['dry_run']
        force = options['force']

        mode_str = "[DRY RUN] " if dry_run else ""
        self.stdout.write(self.style.NOTICE(f"{mode_str}Starting automated event reminder process for days: {days}..."))

        results = send_upcoming_event_reminders(target_days=days, dry_run=dry_run, force=force)

        self.stdout.write(
            f"Run Summary ({results['run_date']}): "
            f"Sent: {results['reminders_sent']} | "
            f"Skipped: {results['reminders_skipped']} | "
            f"Failed: {results['reminders_failed']}"
        )

        for item in results['details']:
            if item.get('status') == 'Sent':
                self.stdout.write(self.style.SUCCESS(f"  [SENT] {item['event']} -> {item['attendee']} ({item['days_left']}d remaining)"))
            elif item.get('status') == 'Skipped':
                self.stdout.write(self.style.WARNING(f"  [SKIPPED] {item['event']} -> {item['attendee']} ({item.get('reason', 'N/A')})"))
            elif item.get('status') == 'Dry-run simulated':
                self.stdout.write(self.style.NOTICE(f"  [SIMULATED] {item['event']} -> {item['attendee']} ({item['days_left']}d remaining)"))
            else:
                self.stdout.write(self.style.ERROR(f"  [FAILED] {item['event']} -> {item['attendee']} ({item.get('error', 'Unknown error')})"))

        if results['reminders_failed'] > 0:
            self.stdout.write(self.style.WARNING(f"Completed with {results['reminders_failed']} failure(s)."))
        else:
            self.stdout.write(self.style.SUCCESS("Automated event reminder processing finished successfully."))

