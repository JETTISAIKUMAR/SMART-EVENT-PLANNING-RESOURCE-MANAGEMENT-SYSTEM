from decimal import Decimal
from rest_framework import serializers
from django.db import transaction
from django.utils import timezone
from datetime import timedelta
from .models import (
    Venue, Event, Resource, ResourceAllocation, Attendee, 
    Vendor, VendorContract, VendorAssignment, VendorNotification, 
    Ticket, Attendance, Budget, Expense, Sponsorship, Notification
)


class VenueSerializer(serializers.ModelSerializer):
    events_count = serializers.SerializerMethodField()
    is_currently_booked = serializers.SerializerMethodField()
    availability = serializers.CharField(source='availability_status', required=False)

    class Meta:
        model = Venue
        fields = [
            'id',
            'name',
            'location',
            'capacity',
            'cost_per_day',
            'availability_status',
            'availability',
            'description',
            'events_count',
            'is_currently_booked',
            'created_at',
            'updated_at',
        ]

    def to_internal_value(self, data):
        # Support both 'availability' and 'availability_status' keys in payloads
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'availability' in mutable_data and 'availability_status' not in mutable_data:
            mutable_data['availability_status'] = mutable_data['availability']
        return super().to_internal_value(mutable_data)

    def get_events_count(self, obj):
        return obj.events.count()

    def get_is_currently_booked(self, obj):
        now = timezone.now()
        return obj.events.filter(start_at__lte=now, end_at__gte=now).exists()

    def validate_capacity(self, value):
        if value <= 0:
            raise serializers.ValidationError("Capacity must be greater than zero.")
        return value

    def validate_cost_per_day(self, value):
        if value < 0:
            raise serializers.ValidationError("Cost per day cannot be negative.")
        return value


class ResourceAllocationMiniSerializer(serializers.ModelSerializer):
    resource_name = serializers.ReadOnlyField(source='resource.name')
    resource_type = serializers.ReadOnlyField(source='resource.resource_type')

    class Meta:
        model = ResourceAllocation
        fields = ['id', 'resource', 'resource_name', 'resource_type', 'quantity', 'created_at']


class EventSerializer(serializers.ModelSerializer):
    venue_details = VenueSerializer(source='venue', read_only=True)
    venue_name = serializers.CharField(source='venue.name', read_only=True, default=None)
    location = serializers.CharField(source='venue.location', read_only=True, default=None)
    allocations = ResourceAllocationMiniSerializer(many=True, read_only=True)
    event_date = serializers.SerializerMethodField()
    start_time = serializers.SerializerMethodField()
    end_time = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            'id',
            'name',
            'event_type',
            'description',
            'start_at',
            'end_at',
            'event_date',
            'start_time',
            'end_time',
            'expected_attendees',
            'budget',
            'venue',
            'venue_name',
            'location',
            'venue_details',
            'status',
            'allocations',
            'created_at',
            'updated_at',
        ]

    def get_event_date(self, obj):
        if obj.start_at:
            return obj.start_at.strftime('%Y-%m-%d')
        return None

    def get_start_time(self, obj):
        if obj.start_at:
            return obj.start_at.strftime('%H:%M')
        return None

    def get_end_time(self, obj):
        if obj.end_at:
            return obj.end_at.strftime('%H:%M')
        return None

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)

        # Support 'event_date' or 'date' combined with 'start_time' and 'end_time'
        date_str = mutable_data.get('event_date') or mutable_data.get('date')
        start_time_str = mutable_data.get('start_time')
        end_time_str = mutable_data.get('end_time')

        if date_str and start_time_str and not mutable_data.get('start_at'):
            try:
                s_time = str(start_time_str).strip()
                if len(s_time) == 5:
                    s_time += ":00"
                mutable_data['start_at'] = f"{str(date_str).strip()}T{s_time}"
            except Exception:
                pass

        if date_str and end_time_str and not mutable_data.get('end_at'):
            try:
                e_time = str(end_time_str).strip()
                if len(e_time) == 5:
                    e_time += ":00"
                mutable_data['end_at'] = f"{str(date_str).strip()}T{e_time}"
            except Exception:
                pass

        # Support venue passed as dictionary { "id": ... }
        if 'venue' in mutable_data and isinstance(mutable_data['venue'], dict):
            mutable_data['venue'] = mutable_data['venue'].get('id')

        # Clean budget formatting if given as string
        if 'budget' in mutable_data and isinstance(mutable_data['budget'], str):
            cleaned_b = mutable_data['budget'].replace('$', '').replace('₹', '').replace(',', '').strip()
            mutable_data['budget'] = cleaned_b

        return super().to_internal_value(mutable_data)

    def validate_name(self, value):
        if not value or not str(value).strip():
            raise serializers.ValidationError("Event name cannot be blank or whitespace.")
        if len(str(value).strip()) < 2:
            raise serializers.ValidationError("Event name must be at least 2 characters long.")
        return str(value).strip()

    def validate_status(self, value):
        valid_statuses = [c[0] for c in Event.STATUS_CHOICES]
        if value:
            matched = next((s for s in valid_statuses if s.lower() == str(value).strip().lower()), None)
            if matched:
                return matched
            raise serializers.ValidationError(
                f"Invalid event status '{value}'. Allowed choices: {', '.join(valid_statuses)}."
            )
        return value

    def validate_event_type(self, value):
        valid_types = [c[0] for c in Event.EVENT_TYPE_CHOICES]
        if value:
            matched = next((t for t in valid_types if t.lower() == str(value).strip().lower()), None)
            if matched:
                return matched
            raise serializers.ValidationError(
                f"Invalid event type '{value}'. Allowed types: {', '.join(valid_types)}."
            )
        return value

    def validate_budget(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Planned budget cannot be negative.")
        return value

    def validate_expected_attendees(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Expected attendees must be at least 1.")
        return value

    def validate(self, attrs):
        start_at = attrs.get('start_at') or (self.instance.start_at if self.instance else None)
        end_at = attrs.get('end_at') or (self.instance.end_at if self.instance else None)
        venue = attrs.get('venue', self.instance.venue if self.instance else None)
        expected_attendees = attrs.get('expected_attendees') or (self.instance.expected_attendees if self.instance else None)

        # 1. Date/time ordering
        if start_at and end_at:
            if end_at <= start_at:
                raise serializers.ValidationError({
                    'end_at': "End date and time must be strictly after start date and time."
                })

        # 2. Capacity and venue conflict validations
        if venue and expected_attendees is not None:
            if expected_attendees > venue.capacity:
                raise serializers.ValidationError({
                    'venue': "Selected venue does not have sufficient capacity."
                })

        if venue and start_at and end_at:
            # Overlapping bookings query
            conflicts = Event.objects.filter(
                venue=venue,
                start_at__lt=end_at,
                end_at__gt=start_at
            )
            if self.instance:
                conflicts = conflicts.exclude(pk=self.instance.pk)

            if conflicts.exists():
                first_conflict = conflicts.first()
                start_str = first_conflict.start_at.strftime('%d %b %Y %H:%M')
                end_str = first_conflict.end_at.strftime('%H:%M')
                raise serializers.ValidationError({
                    'venue': f"Venue Conflict: {venue.name} is already booked during this time (Conflicting Event: '{first_conflict.name}' from {start_str} to {end_str})."
                })

        return attrs


class ResourceSerializer(serializers.ModelSerializer):
    allocated_quantity = serializers.SerializerMethodField()
    total_quantity = serializers.IntegerField(source='quantity', required=False)

    class Meta:
        model = Resource
        fields = [
            'id',
            'name',
            'resource_type',
            'quantity',
            'total_quantity',
            'available_quantity',
            'allocated_quantity',
            'description',
            'status',
            'created_at',
            'updated_at',
        ]

    def to_internal_value(self, data):
        mutable = data.copy() if hasattr(data, 'copy') else dict(data)
        # Support aliases
        if 'type' in mutable and 'resource_type' not in mutable:
            mutable['resource_type'] = mutable['type']
        if 'total_quantity' in mutable and 'quantity' not in mutable:
            mutable['quantity'] = mutable['total_quantity']
        if 'availability_status' in mutable and 'status' not in mutable:
            mutable['status'] = mutable['availability_status']
        return super().to_internal_value(mutable)

    def get_allocated_quantity(self, obj):
        return max(0, obj.quantity - obj.available_quantity)

    def validate_quantity(self, value):
        if value <= 0:
            raise serializers.ValidationError("Total quantity must be greater than zero.")
        return value

    def validate(self, attrs):
        quantity = attrs.get('quantity', self.instance.quantity if self.instance else None)
        available_quantity = attrs.get('available_quantity', None)

        if self.instance is None and available_quantity is None and quantity is not None:
            attrs['available_quantity'] = quantity
        elif self.instance and quantity is not None and available_quantity is None:
            # Preserve existing allocated quantity when total quantity is adjusted
            old_allocated = max(0, self.instance.quantity - self.instance.available_quantity)
            if quantity < old_allocated:
                raise serializers.ValidationError({
                    'quantity': f"Total quantity cannot be less than currently allocated quantity ({old_allocated})."
                })
            attrs['available_quantity'] = quantity - old_allocated
        elif available_quantity is not None and quantity is not None:
            if available_quantity > quantity:
                raise serializers.ValidationError({
                    'available_quantity': "Available quantity cannot exceed total quantity."
                })
            if available_quantity < 0:
                raise serializers.ValidationError({
                    'available_quantity': "Available quantity cannot be negative."
                })

        return attrs


class ResourceAllocationSerializer(serializers.ModelSerializer):
    event_name = serializers.ReadOnlyField(source='event.name')
    resource_name = serializers.ReadOnlyField(source='resource.name')
    resource_type = serializers.ReadOnlyField(source='resource.resource_type')
    resource_available = serializers.ReadOnlyField(source='resource.available_quantity')
    status = serializers.SerializerMethodField()

    class Meta:
        model = ResourceAllocation
        fields = [
            'id',
            'event',
            'event_name',
            'resource',
            'resource_name',
            'resource_type',
            'resource_available',
            'quantity',
            'status',
            'created_at',
            'updated_at',
        ]

    def get_status(self, obj):
        return 'In Use'

    def validate_quantity(self, value):
        if value <= 0:
            raise serializers.ValidationError("Allocation quantity must be greater than zero.")
        return value

    def validate(self, attrs):
        resource = attrs.get('resource') or (self.instance.resource if self.instance else None)
        quantity = attrs.get('quantity') or (self.instance.quantity if self.instance else 0)

        if not resource:
            raise serializers.ValidationError({'resource': "Resource is required."})

        # Check existing allocation for same event & resource when creating
        event = attrs.get('event') or (self.instance.event if self.instance else None)
        if not self.instance and event:
            if ResourceAllocation.objects.filter(event=event, resource=resource).exists():
                raise serializers.ValidationError(
                    f"Resource '{resource.name}' is already allocated to this event. Please update the existing allocation instead."
                )

        if self.instance:
            # Updating an existing allocation
            delta = quantity - self.instance.quantity
            if delta > 0 and delta > resource.available_quantity:
                raise serializers.ValidationError({
                    'quantity': f"Resource Allocation Conflict: Cannot increase allocation by {delta}. Only {resource.available_quantity} available for '{resource.name}'."
                })
        else:
            # Creating a new allocation
            if quantity > resource.available_quantity:
                raise serializers.ValidationError({
                    'quantity': f"Resource Allocation Conflict: Requested {quantity} of '{resource.name}', but only {resource.available_quantity} is currently available."
                })

        return attrs

    def create(self, validated_data):
        with transaction.atomic():
            resource = Resource.objects.select_for_update().get(id=validated_data['resource'].id)
            quantity = validated_data['quantity']

            if quantity > resource.available_quantity:
                raise serializers.ValidationError({
                    'quantity': f"Resource Allocation Conflict: Requested {quantity} exceeds available quantity of {resource.available_quantity}."
                })

            resource.available_quantity -= quantity
            if resource.available_quantity == 0:
                resource.status = 'Depleted'
            resource.save(update_fields=['available_quantity', 'status'])

            allocation = ResourceAllocation.objects.create(**validated_data)
            return allocation

    def update(self, instance, validated_data):
        with transaction.atomic():
            resource = Resource.objects.select_for_update().get(id=instance.resource.id)
            new_quantity = validated_data.get('quantity', instance.quantity)
            delta = new_quantity - instance.quantity

            if delta > 0 and delta > resource.available_quantity:
                raise serializers.ValidationError({
                    'quantity': f"Resource Allocation Conflict: Cannot allocate {delta} more units. Only {resource.available_quantity} available."
                })

            resource.available_quantity -= delta
            if resource.available_quantity == 0:
                resource.status = 'Depleted'
            elif resource.status == 'Depleted' and resource.available_quantity > 0:
                resource.status = 'Active'
            resource.save(update_fields=['available_quantity', 'status'])

            for attr, value in validated_data.items():
                setattr(instance, attr, value)
            instance.save()
            return instance


class AttendeeSerializer(serializers.ModelSerializer):
    event_name = serializers.ReadOnlyField(source='event.name')
    event_details = serializers.SerializerMethodField()
    full_name = serializers.CharField(source='name', required=False)
    ticket_tier = serializers.CharField(source='ticket_type', required=False)
    registration_date = serializers.DateTimeField(source='created_at', read_only=True)
    ticket_id = serializers.SerializerMethodField()
    ticket_details = serializers.SerializerMethodField()

    class Meta:
        model = Attendee
        fields = [
            'id',
            'name',
            'full_name',
            'email',
            'phone',
            'category',
            'ticket_type',
            'ticket_tier',
            'event',
            'event_name',
            'event_details',
            'status',
            'check_in_status',
            'checked_in_at',
            'check_in_location',
            'dietary_requirements',
            'ticket_number',
            'ticket_id',
            'ticket_details',
            'registration_date',
            'created_at',
            'updated_at',
        ]
        validators = []

    def get_event_details(self, obj):
        if obj.event:
            return {
                'id': obj.event.id,
                'name': obj.event.name,
                'event_type': obj.event.event_type,
                'start_at': obj.event.start_at,
                'end_at': obj.event.end_at,
                'venue_name': obj.event.venue.name if obj.event.venue else None,
                'location': obj.event.venue.location if obj.event.venue else None,
            }
        return None

    def get_ticket_id(self, obj):
        if hasattr(obj, 'ticket') and obj.ticket:
            return obj.ticket.ticket_id
        return obj.ticket_number or ''

    def get_ticket_details(self, obj):
        if hasattr(obj, 'ticket') and obj.ticket:
            return {
                'id': obj.ticket.id,
                'ticket_id': obj.ticket.ticket_id,
                'status': obj.ticket.status,
                'qr_token': obj.ticket.qr_token,
                'generated_at': obj.ticket.generated_at,
                'verified_at': obj.ticket.verified_at,
            }
        return None

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'full_name' in mutable_data and 'name' not in mutable_data:
            mutable_data['name'] = mutable_data['full_name']

        valid_categories = ['VIP', 'Guest', 'Speaker', 'Sponsor', 'Volunteer', 'General']
        if 'category' in mutable_data:
            cat_val = mutable_data['category']
            matched = next((c for c in valid_categories if c.lower() in str(cat_val).lower()), None)
            if matched:
                mutable_data['category'] = matched
            if 'ticket_type' not in mutable_data:
                mutable_data['ticket_type'] = mutable_data['category']
        elif 'ticket_type' in mutable_data:
            tt_val = mutable_data['ticket_type']
            matched = next((c for c in valid_categories if c.lower() in str(tt_val).lower()), 'General')
            mutable_data['category'] = matched

        if 'ticket_tier' in mutable_data:
            if 'ticket_type' not in mutable_data:
                mutable_data['ticket_type'] = mutable_data['ticket_tier']
            if 'category' not in mutable_data:
                matched = next((c for c in valid_categories if c.lower() in str(mutable_data['ticket_tier']).lower()), 'General')
                mutable_data['category'] = matched

        # Support 'event_id' and 'event_name'
        if 'event_id' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_id']
        elif 'event_name' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_name']

        if 'event' in mutable_data:
            ev_val = mutable_data['event']
            if isinstance(ev_val, str) and not ev_val.isdigit():
                ev_obj = Event.objects.filter(name__iexact=ev_val.strip()).first()
                if ev_obj:
                    mutable_data['event'] = ev_obj.id

        return super().to_internal_value(mutable_data)

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        ret['full_name'] = instance.name
        ret['category'] = instance.category or instance.ticket_type
        return ret

    def validate_name(self, value):
        val = (value or '').strip()
        if not val:
            raise serializers.ValidationError("Full name is required.")
        return val

    def validate_email(self, value):
        val = (value or '').strip().lower()
        if not val:
            raise serializers.ValidationError("Please enter a valid email address.")
        import re
        email_pattern = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'
        if not re.match(email_pattern, val):
            raise serializers.ValidationError("Please enter a valid email address.")
        return val

    def validate_phone(self, value):
        val = (value or '').strip()
        if not val:
            return ''
        import re
        # Validate 10-digit mobile number optionally prefixed by +91 or 0
        cleaned = re.sub(r'[\s\-]', '', val)
        phone_pattern = r'^(?:\+91|0)?[6-9]\d{9}$'
        if not re.match(phone_pattern, cleaned):
            raise serializers.ValidationError("Please enter a valid 10-digit mobile number.")
        return val

    def validate_category(self, value):
        val = (value or '').strip()
        allowed = ['VIP', 'Guest', 'Speaker', 'Sponsor', 'Volunteer', 'General']
        if not val or val not in allowed:
            raise serializers.ValidationError("Please select an attendee category.")
        return val

    def validate(self, attrs):
        # Ensure full_name / name is present
        name = attrs.get('name', '').strip() if attrs.get('name') else ''
        if not name and not self.instance:
            raise serializers.ValidationError({'full_name': "Full name is required."})

        # Ensure event is selected
        event = attrs.get('event') or (self.instance.event if self.instance else None)
        if not event:
            raise serializers.ValidationError({'event': "Please select an event."})

        # Normalize email
        email = attrs.get('email') or (self.instance.email if self.instance else None)
        if email:
            email = email.strip().lower()
            attrs['email'] = email

        # Duplicate check on create: case-insensitive for same event
        if not self.instance and email and event:
            if Attendee.objects.filter(email=email, event=event).exists():
                raise serializers.ValidationError({
                    'email': "You are already registered for this event with this email address."
                })

        # Duplicate check on update: prevent changing email to an email already registered for same event
        if self.instance and email and event:
            if Attendee.objects.filter(email=email, event=event).exclude(pk=self.instance.pk).exists():
                raise serializers.ValidationError({
                    'email': "Another attendee is already registered for this event with this email address."
                })

        return attrs

    def update(self, instance, validated_data):
        with transaction.atomic():
            instance = super().update(instance, validated_data)
            # If status transitioned to Cancelled, synchronize linked ticket
            if instance.status == 'Cancelled':
                Ticket.objects.filter(attendee=instance).update(status='CANCELLED')
                if instance.check_in_status != 'Cancelled':
                    instance.check_in_status = 'Cancelled'
                    instance.save(update_fields=['check_in_status'])
            return instance


import re


class VendorSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(required=False, allow_blank=True)
    vendor_name = serializers.CharField(required=False, allow_blank=True)
    service_category = serializers.CharField(required=False, allow_blank=True)
    code = serializers.SerializerMethodField()
    contract_status = serializers.SerializerMethodField()
    active_contract = serializers.SerializerMethodField()
    assigned_events = serializers.SerializerMethodField()
    assigned_events_count = serializers.SerializerMethodField()
    expiring_contract_warning = serializers.SerializerMethodField()

    # Optional initial contract fields for registration
    contract_start_date = serializers.DateField(write_only=True, required=False, allow_null=True)
    contract_end_date = serializers.DateField(write_only=True, required=False, allow_null=True)
    contract_amount = serializers.DecimalField(write_only=True, max_digits=12, decimal_places=2, required=False, default=0.00)
    payment_terms = serializers.CharField(write_only=True, required=False, allow_blank=True, default='Net 30')
    initial_contract_status = serializers.CharField(write_only=True, required=False, default='Active')
    document = serializers.FileField(write_only=True, required=False, allow_null=True)

    # Legacy fields
    name = serializers.CharField(required=False, allow_blank=True)
    service_type = serializers.CharField(required=False, allow_blank=True)
    category = serializers.CharField(source='service_category', required=False, allow_blank=True)
    contact_person = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = Vendor
        fields = [
            'id',
            'code',
            'vendor_name',
            'company_name',
            'email',
            'phone',
            'address',
            'service_category',
            'service_description',
            'service_location',
            'approval_status',
            'status',
            'contract_status',
            'active_contract',
            'assigned_events',
            'assigned_events_count',
            'expiring_contract_warning',
            # Registration contract fields
            'contract_start_date',
            'contract_end_date',
            'contract_amount',
            'payment_terms',
            'initial_contract_status',
            'document',
            # Legacy fields
            'name',
            'service_type',
            'category',
            'contact_person',
            'created_at',
            'updated_at',
        ]

    def get_code(self, obj):
        return f"#{obj.id:03d}"

    def get_contract_status(self, obj):
        contract = obj.contracts.order_by('-contract_start_date', '-created_at').first()
        return contract.contract_status if contract else 'No Contract'

    def get_active_contract(self, obj):
        contract = obj.contracts.order_by('-contract_start_date', '-created_at').first()
        if not contract:
            return None
        doc_url = contract.document.url if contract.document else None
        return {
            'id': contract.id,
            'contract_start_date': contract.contract_start_date,
            'contract_end_date': contract.contract_end_date,
            'contract_amount': str(contract.contract_amount),
            'payment_terms': contract.payment_terms,
            'contract_status': contract.contract_status,
            'is_expiring_soon': contract.is_expiring_soon,
            'days_until_expiry': contract.days_until_expiry,
            'document': doc_url,
        }

    def get_assigned_events(self, obj):
        return [
            {
                'id': a.id,
                'event_id': a.event.id,
                'event_name': a.event.name,
                'service_category': a.service_category,
                'assignment_date': a.assignment_date,
                'agreed_amount': str(a.agreed_amount),
                'assignment_status': a.assignment_status,
            }
            for a in obj.assignments.select_related('event').all()
        ]

    def get_assigned_events_count(self, obj):
        return obj.assignments.count()

    def get_expiring_contract_warning(self, obj):
        contract = obj.contracts.filter(contract_status__in=['Active', 'Pending']).order_by('contract_end_date').first()
        if contract and contract.days_until_expiry is not None:
            days = contract.days_until_expiry
            if days < 0:
                return f"Vendor contract expired {abs(days)} days ago."
            elif days == 0:
                return "Vendor contract expires today."
            elif days <= 30:
                return f"Vendor contract expires in {days} days."
        return None

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)
        # Normalize vendor_name and company_name
        if not mutable_data.get('vendor_name') and mutable_data.get('name'):
            mutable_data['vendor_name'] = mutable_data['name']
        if not mutable_data.get('company_name') and mutable_data.get('name'):
            mutable_data['company_name'] = mutable_data['name']
        if not mutable_data.get('service_category') and mutable_data.get('service_type'):
            mutable_data['service_category'] = mutable_data['service_type']
        if not mutable_data.get('service_category') and mutable_data.get('category'):
            mutable_data['service_category'] = mutable_data['category']
        return super().to_internal_value(mutable_data)

    def validate(self, attrs):
        vendor_name = attrs.get('vendor_name') or (self.instance.vendor_name if self.instance else '')
        company_name = attrs.get('company_name') or (self.instance.company_name if self.instance else '')
        email = attrs.get('email') or (self.instance.email if self.instance else '')
        phone = attrs.get('phone') or (self.instance.phone if self.instance else '')
        category = attrs.get('service_category') or (self.instance.service_category if self.instance else '')

        if not str(vendor_name).strip() and not str(attrs.get('name', '')).strip():
            raise serializers.ValidationError({'vendor_name': 'Vendor name is required.'})

        if not str(company_name).strip():
            raise serializers.ValidationError({'company_name': 'Company name is required.'})

        if not str(category).strip():
            raise serializers.ValidationError({'service_category': 'Service category is required.'})

        if not str(email).strip():
            raise serializers.ValidationError({'email': 'A valid email address is required.'})

        # Validate phone
        clean_phone = re.sub(r'[\s\-\(\)\+]', '', str(phone).strip())
        if not clean_phone or len(clean_phone) < 7:
            raise serializers.ValidationError({'phone': 'Please enter a valid phone number (minimum 7 digits).'})

        # Validate contract dates if provided
        start_date = attrs.get('contract_start_date')
        end_date = attrs.get('contract_end_date')
        amount = attrs.get('contract_amount')

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({'contract_end_date': 'Contract end date must not be earlier than contract start date.'})

        if amount is not None and amount < 0:
            raise serializers.ValidationError({'contract_amount': 'Contract amount cannot be negative.'})

        return attrs

    def create(self, validated_data):
        contract_start_date = validated_data.pop('contract_start_date', None)
        contract_end_date = validated_data.pop('contract_end_date', None)
        contract_amount = validated_data.pop('contract_amount', 0.00)
        payment_terms = validated_data.pop('payment_terms', 'Net 30')
        contract_status = validated_data.pop('initial_contract_status', 'Active')
        document = validated_data.pop('document', None)

        vendor = super().create(validated_data)

        if contract_start_date and contract_end_date:
            VendorContract.objects.create(
                vendor=vendor,
                contract_start_date=contract_start_date,
                contract_end_date=contract_end_date,
                contract_amount=contract_amount,
                payment_terms=payment_terms or 'Net 30',
                contract_status=contract_status or 'Active',
                document=document
            )

        return vendor


class VendorContractSerializer(serializers.ModelSerializer):
    vendor_name = serializers.ReadOnlyField(source='vendor.vendor_name')
    company_name = serializers.ReadOnlyField(source='vendor.company_name')
    is_expiring_soon = serializers.BooleanField(read_only=True)
    days_until_expiry = serializers.IntegerField(read_only=True)
    expiry_warning = serializers.SerializerMethodField()

    class Meta:
        model = VendorContract
        fields = [
            'id',
            'vendor',
            'vendor_name',
            'company_name',
            'contract_start_date',
            'contract_end_date',
            'contract_amount',
            'payment_terms',
            'contract_status',
            'renewal_date',
            'document',
            'is_expiring_soon',
            'days_until_expiry',
            'expiry_warning',
            'created_at',
            'updated_at',
        ]

    def get_expiry_warning(self, obj):
        days = obj.days_until_expiry
        if days is not None and obj.contract_status in ['Active', 'Pending']:
            if days < 0:
                return f"Vendor contract expired {abs(days)} day(s) ago."
            elif days == 0:
                return "Vendor contract expires today."
            elif days <= 30:
                return f"Vendor contract expires in {days} day(s)."
        return None

    def validate(self, attrs):
        start = attrs.get('contract_start_date') or (self.instance.contract_start_date if self.instance else None)
        end = attrs.get('contract_end_date') or (self.instance.contract_end_date if self.instance else None)
        amount = attrs.get('contract_amount')

        if start and end and end < start:
            raise serializers.ValidationError({
                'contract_end_date': "Contract end date must not be earlier than contract start date."
            })
        if amount is not None and amount < 0:
            raise serializers.ValidationError({
                'contract_amount': "Contract amount cannot be negative."
            })
        return attrs


class VendorAssignmentSerializer(serializers.ModelSerializer):
    vendor_name = serializers.ReadOnlyField(source='vendor.vendor_name')
    company_name = serializers.ReadOnlyField(source='vendor.company_name')
    event_name = serializers.ReadOnlyField(source='event.name')
    contract_status = serializers.SerializerMethodField()

    class Meta:
        model = VendorAssignment
        fields = [
            'id',
            'vendor',
            'vendor_name',
            'company_name',
            'event',
            'event_name',
            'service_category',
            'assignment_date',
            'service_start_date',
            'service_end_date',
            'agreed_amount',
            'assignment_notes',
            'assignment_status',
            'contract_status',
            'created_at',
            'updated_at',
        ]

    def get_contract_status(self, obj):
        latest = obj.vendor.contracts.order_by('-contract_start_date', '-created_at').first()
        return latest.contract_status if latest else 'No Contract'

    def validate(self, attrs):
        vendor = attrs.get('vendor') or (self.instance.vendor if self.instance else None)
        event = attrs.get('event') or (self.instance.event if self.instance else None)
        category = attrs.get('service_category') or (self.instance.service_category if self.instance else None)
        start_date = attrs.get('service_start_date') or (self.instance.service_start_date if self.instance else None)
        end_date = attrs.get('service_end_date') or (self.instance.service_end_date if self.instance else None)
        agreed_amount = attrs.get('agreed_amount')

        if vendor and vendor.approval_status != 'Approved':
            raise serializers.ValidationError({
                'vendor': f"Vendor '{vendor.company_name or vendor.vendor_name}' is currently {vendor.approval_status}. Only approved vendors can be assigned to events."
            })

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                'service_end_date': "Service end date must not be earlier than service start date."
            })

        if agreed_amount is not None and agreed_amount < 0:
            raise serializers.ValidationError({
                'agreed_amount': "Agreed amount cannot be negative."
            })

        # Prevent duplicate assignments for the same vendor, event, and service category
        if vendor and event and category:
            existing = VendorAssignment.objects.filter(vendor=vendor, event=event, service_category=category)
            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)
            if existing.exists():
                raise serializers.ValidationError({
                    'non_field_errors': f"Vendor '{vendor.company_name}' is already assigned to event '{event.name}' for {category}."
                })

        return attrs


class VendorNotificationSerializer(serializers.ModelSerializer):
    vendor_name = serializers.ReadOnlyField(source='vendor.vendor_name')
    company_name = serializers.ReadOnlyField(source='vendor.company_name')

    class Meta:
        model = VendorNotification
        fields = [
            'id',
            'vendor',
            'vendor_name',
            'company_name',
            'title',
            'message',
            'notification_type',
            'is_read',
            'created_at',
        ]


class TicketSerializer(serializers.ModelSerializer):
    attendee_name = serializers.ReadOnlyField(source='attendee.name')
    attendee_email = serializers.ReadOnlyField(source='attendee.email')
    attendee_phone = serializers.ReadOnlyField(source='attendee.phone')
    attendee_id = serializers.ReadOnlyField(source='attendee.id')
    event_id = serializers.ReadOnlyField(source='attendee.event.id')
    event_name = serializers.ReadOnlyField(source='attendee.event.name')
    category = serializers.ReadOnlyField(source='attendee.category')
    ticket_type = serializers.ReadOnlyField(source='attendee.ticket_type')
    venue_name = serializers.SerializerMethodField()
    event_start_at = serializers.SerializerMethodField()
    event_end_at = serializers.SerializerMethodField()
    registration_date = serializers.DateTimeField(source='generated_at', read_only=True)

    class Meta:
        model = Ticket
        fields = [
            'id',
            'ticket_id',
            'attendee',
            'attendee_id',
            'attendee_name',
            'attendee_email',
            'attendee_phone',
            'event_id',
            'event_name',
            'venue_name',
            'event_start_at',
            'event_end_at',
            'category',
            'ticket_type',
            'qr_token',
            'status',
            'generated_at',
            'verified_at',
            'registration_date',
        ]

    def get_venue_name(self, obj):
        if obj.attendee and obj.attendee.event and obj.attendee.event.venue:
            return obj.attendee.event.venue.name
        return 'Campus Auditorium'

    def get_event_start_at(self, obj):
        if obj.attendee and obj.attendee.event:
            return obj.attendee.event.start_at
        return None

    def get_event_end_at(self, obj):
        if obj.attendee and obj.attendee.event:
            return obj.attendee.event.end_at
        return None


class AttendanceSerializer(serializers.ModelSerializer):
    attendee_name = serializers.ReadOnlyField(source='attendee.name')
    attendee_email = serializers.ReadOnlyField(source='attendee.email')
    category = serializers.SerializerMethodField()
    ticket_type = serializers.SerializerMethodField()
    event_name = serializers.ReadOnlyField(source='event.name')
    ticket_id = serializers.SerializerMethodField()
    display_status = serializers.SerializerMethodField()

    class Meta:
        model = Attendance
        fields = [
            'id',
            'attendee',
            'attendee_name',
            'attendee_email',
            'event',
            'event_name',
            'ticket',
            'ticket_id',
            'category',
            'ticket_type',
            'check_in_date',
            'check_in_time',
            'checked_in_at',
            'status',
            'display_status',
            'check_in_location',
            'created_at',
        ]

    def get_category(self, obj):
        if obj.attendee:
            return obj.attendee.category or obj.attendee.ticket_type or 'General'
        return 'General'

    def get_ticket_type(self, obj):
        if obj.attendee:
            return obj.attendee.ticket_type or 'General Admission'
        return 'General Admission'

    def get_ticket_id(self, obj):
        if obj.ticket:
            return obj.ticket.ticket_id
        if obj.attendee:
            return obj.attendee.ticket_number or f"EVT{obj.attendee.id + 1000}"
        return ''

    def get_display_status(self, obj):
        if obj.status == 'PRESENT':
            return 'Present'
        elif obj.status == 'ABSENT':
            return 'Absent'
        return obj.status


class BudgetSerializer(serializers.ModelSerializer):
    event_name = serializers.ReadOnlyField(source='event.name')
    event_details = serializers.SerializerMethodField()
    total_expenses = serializers.SerializerMethodField()
    remaining_budget = serializers.SerializerMethodField()
    budget_utilization = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = [
            'id',
            'event',
            'event_name',
            'event_details',
            'total_budget',
            'total_expenses',
            'remaining_budget',
            'budget_utilization',
            'created_at',
            'updated_at',
        ]

    def get_event_details(self, obj):
        if obj.event:
            return {
                'id': obj.event.id,
                'name': obj.event.name,
                'event_type': obj.event.event_type,
                'start_at': obj.event.start_at,
                'venue_name': obj.event.venue.name if obj.event.venue else None,
            }
        return None

    def get_total_expenses(self, obj):
        if obj.event:
            from django.db.models import Sum
            total = obj.event.expenses.aggregate(total=Sum('amount'))['total']
            return float(total or 0.0)
        return 0.0

    def get_remaining_budget(self, obj):
        total_exp = self.get_total_expenses(obj)
        budget = float(obj.total_budget or 0.0)
        return round(budget - total_exp, 2)

    def get_budget_utilization(self, obj):
        total_exp = self.get_total_expenses(obj)
        budget = float(obj.total_budget or 0.0)
        if budget > 0:
            return round((total_exp / budget) * 100, 2)
        return 0.0

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'event_id' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_id']
        elif 'event_name' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_name']

        if 'event' in mutable_data:
            ev_val = mutable_data['event']
            if isinstance(ev_val, str) and not ev_val.isdigit():
                ev_obj = Event.objects.filter(name__iexact=ev_val.strip()).first()
                if ev_obj:
                    mutable_data['event'] = ev_obj.id

        if 'amount' in mutable_data and 'total_budget' not in mutable_data:
            mutable_data['total_budget'] = mutable_data['amount']
        if 'budget' in mutable_data and 'total_budget' not in mutable_data:
            mutable_data['total_budget'] = mutable_data['budget']

        return super().to_internal_value(mutable_data)

    def validate_total_budget(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Total budget must be strictly greater than zero.")
        return value

    def validate(self, attrs):
        event = attrs.get('event') or (self.instance.event if self.instance else None)
        if not event:
            raise serializers.ValidationError({'event': "Please select a valid event."})

        # Prevent duplicate budget assignments
        if not self.instance and Budget.objects.filter(event=event).exists():
            raise serializers.ValidationError({
                'event': f"A budget has already been assigned to event '{event.name}'. Please update the existing budget instead."
            })

        total_budget = attrs.get('total_budget') or (self.instance.total_budget if self.instance else None)
        if total_budget is not None and total_budget <= 0:
            raise serializers.ValidationError({'total_budget': "Total budget must be strictly greater than zero."})

        return attrs


class ExpenseSerializer(serializers.ModelSerializer):
    event_name = serializers.ReadOnlyField(source='event.name')
    expense_title = serializers.CharField(source='title', required=False)
    expense_category = serializers.CharField(source='category', required=False)
    expense_amount = serializers.DecimalField(source='amount', max_digits=12, decimal_places=2, required=False)
    requested_by_username = serializers.ReadOnlyField(source='requested_by.username')
    reviewed_by_username = serializers.ReadOnlyField(source='reviewed_by.username')

    class Meta:
        model = Expense
        fields = [
            'id',
            'event',
            'event_name',
            'title',
            'expense_title',
            'description',
            'category',
            'expense_category',
            'amount',
            'expense_amount',
            'expense_date',
            'approval_status',
            'requested_by',
            'requested_by_username',
            'reviewed_by',
            'reviewed_by_username',
            'approval_remarks',
            'request_date',
            'review_date',
            'created_at',
            'updated_at',
        ]

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)

        # Aliases
        if 'expense_title' in mutable_data and 'title' not in mutable_data:
            mutable_data['title'] = mutable_data['expense_title']
        if 'expense_category' in mutable_data and 'category' not in mutable_data:
            mutable_data['category'] = mutable_data['expense_category']
        if 'expense_amount' in mutable_data and 'amount' not in mutable_data:
            mutable_data['amount'] = mutable_data['expense_amount']
        if 'date' in mutable_data and 'expense_date' not in mutable_data:
            mutable_data['expense_date'] = mutable_data['date']
        if 'remarks' in mutable_data and 'approval_remarks' not in mutable_data:
            mutable_data['approval_remarks'] = mutable_data['remarks']
        if 'status' in mutable_data and 'approval_status' not in mutable_data:
            mutable_data['approval_status'] = mutable_data['status']

        # Event aliases
        if 'event_id' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_id']
        elif 'event_name' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_name']

        if 'event' in mutable_data:
            ev_val = mutable_data['event']
            if isinstance(ev_val, str) and not ev_val.isdigit():
                ev_obj = Event.objects.filter(name__iexact=ev_val.strip()).first()
                if ev_obj:
                    mutable_data['event'] = ev_obj.id

        # Normalize category
        valid_cats = [c[0] for c in Expense.CATEGORY_CHOICES]
        if 'category' in mutable_data and mutable_data['category']:
            cat_input = str(mutable_data['category']).strip().lower()
            matched = next((c for c in valid_cats if c.lower() == cat_input), None)
            if matched:
                mutable_data['category'] = matched

        # Normalize approval_status
        valid_statuses = [s[0] for s in Expense.APPROVAL_STATUS_CHOICES]
        if 'approval_status' in mutable_data and mutable_data['approval_status']:
            status_input = str(mutable_data['approval_status']).strip().lower()
            matched_s = next((s for s in valid_statuses if s.lower() == status_input), None)
            if matched_s:
                mutable_data['approval_status'] = matched_s

        return super().to_internal_value(mutable_data)

    def validate_title(self, value):
        val = (value or '').strip()
        if not val:
            raise serializers.ValidationError("Expense title is required.")
        return val

    def validate_amount(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Expense amount must be strictly greater than zero.")
        return value

    def validate_category(self, value):
        valid_cats = [c[0] for c in Expense.CATEGORY_CHOICES]
        if not value:
            raise serializers.ValidationError("Expense category is required.")
        matched = next((c for c in valid_cats if c.lower() == str(value).strip().lower()), None)
        if not matched:
            raise serializers.ValidationError(
                f"Invalid category '{value}'. Allowed categories: {', '.join(valid_cats)}."
            )
        return matched

    def validate(self, attrs):
        event = attrs.get('event') or (self.instance.event if self.instance else None)
        if not event:
            raise serializers.ValidationError({'event': "Please select a valid event."})

        title = attrs.get('title', self.instance.title if self.instance else '')
        if not str(title).strip():
            raise serializers.ValidationError({'title': "Expense title is required."})

        amount = attrs.get('amount', self.instance.amount if self.instance else None)
        if amount is not None and amount <= 0:
            raise serializers.ValidationError({'amount': "Expense amount must be strictly greater than zero."})

        return attrs


class SponsorshipSerializer(serializers.ModelSerializer):
    event_name = serializers.ReadOnlyField(source='event.name')
    event_details = serializers.SerializerMethodField()
    pending_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Sponsorship
        fields = [
            'id',
            'event',
            'event_name',
            'event_details',
            'sponsor_name',
            'contact_person',
            'email',
            'phone',
            'sponsorship_amount',
            'sponsorship_category',
            'amount_received',
            'pending_amount',
            'payment_status',
            'sponsorship_date',
            'notes',
            'created_at',
            'updated_at',
        ]

    def get_event_details(self, obj):
        if not obj.event:
            return None
        return {
            'id': obj.event.id,
            'name': obj.event.name,
            'event_type': getattr(obj.event, 'event_type', ''),
            'start_at': obj.event.start_at,
            'venue_name': obj.event.venue.name if obj.event.venue else 'TBD'
        }

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)

        # Aliases
        if 'name' in mutable_data and 'sponsor_name' not in mutable_data:
            mutable_data['sponsor_name'] = mutable_data['name']
        if 'amount' in mutable_data and 'sponsorship_amount' not in mutable_data:
            mutable_data['sponsorship_amount'] = mutable_data['amount']
        if 'category' in mutable_data and 'sponsorship_category' not in mutable_data:
            mutable_data['sponsorship_category'] = mutable_data['category']
        if 'received_amount' in mutable_data and 'amount_received' not in mutable_data:
            mutable_data['amount_received'] = mutable_data['received_amount']

        # Event aliases
        if 'event_id' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_id']
        elif 'event_name' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_name']

        if 'event' in mutable_data:
            ev_val = mutable_data['event']
            if isinstance(ev_val, str) and not ev_val.isdigit():
                ev_obj = Event.objects.filter(name__iexact=ev_val.strip()).first()
                if ev_obj:
                    mutable_data['event'] = ev_obj.id

        # Normalize category
        valid_cats = [c[0] for c in Sponsorship.CATEGORY_CHOICES]
        if 'sponsorship_category' in mutable_data and mutable_data['sponsorship_category']:
            cat_input = str(mutable_data['sponsorship_category']).strip().lower()
            matched = next((c for c in valid_cats if c.lower() == cat_input), None)
            if matched:
                mutable_data['sponsorship_category'] = matched

        return super().to_internal_value(mutable_data)

    def validate_sponsor_name(self, value):
        val = (value or '').strip()
        if not val:
            raise serializers.ValidationError("Sponsor name is required.")
        return val

    def validate_sponsorship_amount(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError("Sponsorship amount must be strictly greater than zero.")
        return value

    def validate_amount_received(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Amount received cannot be negative.")
        return value

    def validate_sponsorship_category(self, value):
        valid_cats = [c[0] for c in Sponsorship.CATEGORY_CHOICES]
        if not value:
            raise serializers.ValidationError("Sponsorship category is required.")
        matched = next((c for c in valid_cats if c.lower() == str(value).strip().lower()), None)
        if not matched:
            raise serializers.ValidationError(
                f"Invalid sponsorship category '{value}'. Allowed categories: {', '.join(valid_cats)}."
            )
        return matched

    def validate(self, attrs):
        event = attrs.get('event') or (self.instance.event if self.instance else None)
        if not event:
            raise serializers.ValidationError({'event': "Please select a valid event."})

        sponsor_name = attrs.get('sponsor_name', self.instance.sponsor_name if self.instance else '')
        if not str(sponsor_name).strip():
            raise serializers.ValidationError({'sponsor_name': "Sponsor name is required."})

        sponsorship_amount = attrs.get('sponsorship_amount', self.instance.sponsorship_amount if self.instance else None)
        if sponsorship_amount is not None and sponsorship_amount <= 0:
            raise serializers.ValidationError({'sponsorship_amount': "Sponsorship amount must be strictly greater than zero."})

        amount_received = attrs.get('amount_received', self.instance.amount_received if self.instance else Decimal('0.00'))
        if amount_received is not None and amount_received < 0:
            raise serializers.ValidationError({'amount_received': "Amount received cannot be negative."})

        if sponsorship_amount is not None and amount_received is not None:
            if Decimal(str(amount_received)) > Decimal(str(sponsorship_amount)):
                raise serializers.ValidationError({
                    'amount_received': f"Amount received (₹{amount_received}) cannot exceed promised sponsorship amount (₹{sponsorship_amount})."
                })

        return attrs


class NotificationSerializer(serializers.ModelSerializer):
    event_name = serializers.ReadOnlyField(source='event.name')
    attendee_name = serializers.ReadOnlyField(source='attendee.name')
    expense_title = serializers.ReadOnlyField(source='expense.title')
    recipient_username = serializers.ReadOnlyField(source='recipient_user.username')
    status = serializers.CharField(source='delivery_status', required=False)

    class Meta:
        model = Notification
        fields = [
            'id',
            'recipient_email',
            'recipient_name',
            'recipient_user',
            'recipient_username',
            'notification_type',
            'subject',
            'message',
            'html_message',
            'event',
            'event_name',
            'attendee',
            'attendee_name',
            'expense',
            'expense_title',
            'delivery_status',
            'status',
            'error_message',
            'sent_date',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'sent_date', 'error_message']

    def to_internal_value(self, data):
        mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'status' in mutable_data and 'delivery_status' not in mutable_data:
            mutable_data['delivery_status'] = mutable_data['status']
        if 'email' in mutable_data and 'recipient_email' not in mutable_data:
            mutable_data['recipient_email'] = mutable_data['email']
        if 'type' in mutable_data and 'notification_type' not in mutable_data:
            mutable_data['notification_type'] = mutable_data['type']
        if 'event_id' in mutable_data and 'event' not in mutable_data:
            mutable_data['event'] = mutable_data['event_id']
        if 'attendee_id' in mutable_data and 'attendee' not in mutable_data:
            mutable_data['attendee'] = mutable_data['attendee_id']
        if 'expense_id' in mutable_data and 'expense' not in mutable_data:
            mutable_data['expense'] = mutable_data['expense_id']
        return super().to_internal_value(mutable_data)

    def validate_recipient_email(self, value):
        val = (value or '').strip()
        if not val:
            raise serializers.ValidationError("Recipient email address is required.")
        return val

    def validate_subject(self, value):
        val = (value or '').strip()
        if not val:
            raise serializers.ValidationError("Notification subject is required.")
        return val

    def validate_message(self, value):
        val = (value or '').strip()
        if not val:
            raise serializers.ValidationError("Notification message body is required.")
        return val





