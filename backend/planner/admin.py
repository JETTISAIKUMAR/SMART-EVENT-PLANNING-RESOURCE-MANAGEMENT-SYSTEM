from django.contrib import admin
from .models import (
    Venue, Event, Resource, ResourceAllocation, Attendee, 
    Vendor, VendorContract, VendorAssignment, VendorNotification, 
    Ticket, Attendance
)


@admin.register(Venue)
class VenueAdmin(admin.ModelAdmin):
    list_display = ('name', 'location', 'capacity', 'cost_per_day', 'availability_status', 'created_at')
    search_fields = ('name', 'location')
    list_filter = ('availability_status',)


class ResourceAllocationInline(admin.TabularInline):
    model = ResourceAllocation
    extra = 1


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ('name', 'event_type', 'venue', 'start_at', 'end_at', 'expected_attendees', 'budget', 'status')
    search_fields = ('name', 'description')
    list_filter = ('event_type', 'status', 'venue')
    inlines = [ResourceAllocationInline]


@admin.register(Resource)
class ResourceAdmin(admin.ModelAdmin):
    list_display = ('name', 'resource_type', 'quantity', 'available_quantity', 'status', 'created_at')
    search_fields = ('name',)
    list_filter = ('resource_type', 'status')


@admin.register(ResourceAllocation)
class ResourceAllocationAdmin(admin.ModelAdmin):
    list_display = ('event', 'resource', 'quantity', 'created_at')
    search_fields = ('event__name', 'resource__name')
    list_filter = ('resource__resource_type',)


@admin.register(Attendee)
class AttendeeAdmin(admin.ModelAdmin):
    list_display = ('name', 'email', 'phone', 'ticket_type', 'event', 'status', 'ticket_number', 'created_at')
    search_fields = ('name', 'email', 'ticket_number')
    list_filter = ('ticket_type', 'status')


@admin.register(Vendor)
class VendorAdmin(admin.ModelAdmin):
    list_display = ('company_name', 'vendor_name', 'service_category', 'phone', 'email', 'approval_status', 'created_at')
    search_fields = ('company_name', 'vendor_name', 'email', 'phone')
    list_filter = ('service_category', 'approval_status')


@admin.register(VendorContract)
class VendorContractAdmin(admin.ModelAdmin):
    list_display = ('vendor', 'contract_start_date', 'contract_end_date', 'contract_amount', 'contract_status', 'created_at')
    search_fields = ('vendor__company_name', 'vendor__vendor_name')
    list_filter = ('contract_status',)


@admin.register(VendorAssignment)
class VendorAssignmentAdmin(admin.ModelAdmin):
    list_display = ('vendor', 'event', 'service_category', 'assignment_date', 'agreed_amount', 'assignment_status')
    search_fields = ('vendor__company_name', 'event__name')
    list_filter = ('service_category', 'assignment_status')


@admin.register(VendorNotification)
class VendorNotificationAdmin(admin.ModelAdmin):
    list_display = ('vendor', 'title', 'notification_type', 'is_read', 'created_at')
    search_fields = ('vendor__company_name', 'title')
    list_filter = ('notification_type', 'is_read')


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ('ticket_id', 'attendee', 'status', 'generated_at', 'verified_at')
    search_fields = ('ticket_id', 'attendee__name', 'attendee__email')
    list_filter = ('status',)


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ('attendee', 'event', 'ticket', 'status', 'check_in_date', 'check_in_time', 'checked_in_at')
    search_fields = ('attendee__name', 'ticket__ticket_id', 'event__name')
    list_filter = ('status', 'event', 'check_in_date')

