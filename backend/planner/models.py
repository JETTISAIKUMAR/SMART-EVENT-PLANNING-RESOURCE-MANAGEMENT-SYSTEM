from decimal import Decimal
from django.db import models
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.contrib.auth.models import User
from django.utils import timezone
from datetime import timedelta


class Venue(models.Model):
    AVAILABILITY_CHOICES = [
        ('Available', 'Available'),
        ('Booked', 'Booked'),
        ('Maintenance', 'Maintenance'),
        ('Under Maintenance', 'Under Maintenance'),
        ('Inactive', 'Inactive'),
    ]

    name = models.CharField(max_length=200, unique=True)
    location = models.CharField(max_length=255)
    capacity = models.PositiveIntegerField(help_text="Maximum seating/standing capacity")
    cost_per_day = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    availability_status = models.CharField(
        max_length=50, 
        choices=AVAILABILITY_CHOICES, 
        default='Available'
    )
    description = models.TextField(blank=True, default='', help_text="Venue facilities and description")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def availability(self):
        return self.availability_status

    @availability.setter
    def availability(self, value):
        self.availability_status = value

    class Meta:
        ordering = ['name']
        verbose_name = 'Venue'
        verbose_name_plural = 'Venues'

    def __str__(self):
        return f"{self.name} ({self.location}) - Cap: {self.capacity}"

    def is_available(self, start_at, end_at, exclude_event_id=None):
        if self.availability_status not in ['Available', 'Booked']:
            return False

        overlapping_events = self.events.filter(
            start_at__lt=end_at,
            end_at__gt=start_at
        )
        if exclude_event_id:
            overlapping_events = overlapping_events.exclude(id=exclude_event_id)

        return not overlapping_events.exists()


class Event(models.Model):
    EVENT_TYPE_CHOICES = [
        ('Conference', 'Conference'),
        ('Business', 'Business'),
        ('Internal', 'Internal'),
        ('Education', 'Education'),
        ('Welfare', 'Welfare'),
        ('Workshop', 'Workshop'),
        ('Seminar', 'Seminar'),
        ('Hackathon', 'Hackathon'),
        ('Cultural Fest', 'Cultural Fest'),
        ('Sports Meet', 'Sports Meet'),
        ('Tech Symposium', 'Tech Symposium'),
        ('Other', 'Other'),
    ]

    STATUS_CHOICES = [
        ('Scheduled', 'Scheduled'),
        ('Confirmed', 'Confirmed'),
        ('Pending', 'Pending'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    ]

    name = models.CharField(max_length=200)
    event_type = models.CharField(max_length=100, choices=EVENT_TYPE_CHOICES, default='Conference')
    description = models.TextField(blank=True, default='')
    start_at = models.DateTimeField()
    end_at = models.DateTimeField()
    expected_attendees = models.PositiveIntegerField(default=1)
    budget = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    venue = models.ForeignKey(
        Venue,
        on_delete=models.PROTECT,
        related_name='events',
        null=True,
        blank=True
    )
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Scheduled')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['start_at']
        verbose_name = 'Event'
        verbose_name_plural = 'Events'

    def __str__(self):
        return f"{self.name} [{self.event_type}] ({self.start_at.strftime('%Y-%m-%d %H:%M')})"

    def clean(self):
        super().clean()
        if self.start_at and self.end_at:
            if self.end_at <= self.start_at:
                raise ValidationError({"end_at": "End date and time must be strictly after start date and time."})

        if self.venue:
            if self.expected_attendees > self.venue.capacity:
                raise ValidationError({
                    "venue": "Selected venue does not have sufficient capacity."
                })

            overlapping = Event.objects.filter(
                venue=self.venue,
                start_at__lt=self.end_at,
                end_at__gt=self.start_at
            )
            if self.pk:
                overlapping = overlapping.exclude(pk=self.pk)

            if overlapping.exists():
                raise ValidationError({
                    "venue": f"Venue Conflict: {self.venue.name} is already booked during this time."
                })


class Resource(models.Model):
    RESOURCE_TYPE_CHOICES = [
        ('AV Equipment', 'AV Equipment'),
        ('Audio-Visual', 'Audio-Visual'),
        ('IT Equipment', 'IT Equipment'),
        ('Furniture', 'Furniture'),
        ('Stationery', 'Stationery'),
        ('Equipment', 'Equipment'),
        ('Staff', 'Staff'),
        ('Transportation', 'Transportation'),
        ('Other', 'Other'),
    ]

    STATUS_CHOICES = [
        ('Available', 'Available'),
        ('In Use', 'In Use'),
        ('Unavailable', 'Unavailable'),
        ('Maintenance', 'Maintenance'),
        ('Active', 'Active'),
        ('Under Maintenance', 'Under Maintenance'),
        ('Depleted', 'Depleted'),
    ]

    name = models.CharField(max_length=200)
    resource_type = models.CharField(max_length=50, choices=RESOURCE_TYPE_CHOICES, default='Equipment')
    quantity = models.PositiveIntegerField(help_text="Total physical quantity")
    available_quantity = models.PositiveIntegerField(help_text="Currently available quantity")
    description = models.TextField(blank=True, default='', help_text="Resource details and notes")
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Available')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']
        verbose_name = 'Resource'
        verbose_name_plural = 'Resources'

    def __str__(self):
        return f"{self.name} ({self.resource_type}) - Avail: {self.available_quantity}/{self.quantity}"

    @property
    def total_quantity(self):
        return self.quantity

    @total_quantity.setter
    def total_quantity(self, value):
        self.quantity = value

    def clean(self):
        super().clean()
        if self.available_quantity > self.quantity:
            raise ValidationError({"available_quantity": "Available quantity cannot exceed total quantity."})


class ResourceAllocation(models.Model):
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='allocations')
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name='allocations')
    quantity = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        unique_together = ('event', 'resource')
        verbose_name = 'Resource Allocation'
        verbose_name_plural = 'Resource Allocations'

    def __str__(self):
        return f"{self.quantity}x {self.resource.name} for {self.event.name}"


class Attendee(models.Model):
    CATEGORY_CHOICES = [
        ('VIP', 'VIP'),
        ('Guest', 'Guest'),
        ('Speaker', 'Speaker'),
        ('Sponsor', 'Sponsor'),
        ('Volunteer', 'Volunteer'),
        ('General', 'General'),
    ]

    TICKET_CHOICES = [
        ('General Admission', 'General Admission'),
        ('VIP Pass', 'VIP Pass'),
        ('Keynote Speaker', 'Keynote Speaker'),
        ('Early Bird', 'Early Bird'),
        ('General', 'General'),
        ('VIP', 'VIP'),
        ('Speaker', 'Speaker'),
        ('Guest', 'Guest'),
        ('Sponsor', 'Sponsor'),
        ('Volunteer', 'Volunteer'),
        ('Student', 'Student'),
        ('Delegate', 'Delegate'),
    ]

    STATUS_CHOICES = [
        ('Checked In', 'Checked In'),
        ('Confirmed', 'Confirmed'),
        ('Pending', 'Pending'),
        ('Cancelled', 'Cancelled'),
        ('Registered', 'Registered'),
        ('Attended', 'Attended'),
    ]

    name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True, default='')
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='General')
    ticket_type = models.CharField(max_length=50, choices=TICKET_CHOICES, default='General')
    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name='attendees',
        null=True,
        blank=True
    )
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Confirmed')
    check_in_status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Confirmed')
    checked_in_at = models.DateTimeField(null=True, blank=True)
    check_in_location = models.CharField(max_length=150, blank=True, default='')
    dietary_requirements = models.TextField(blank=True, default='', help_text="Dietary or accessibility notes")
    ticket_number = models.CharField(max_length=50, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Attendee'
        verbose_name_plural = 'Attendees'
        constraints = [
            models.UniqueConstraint(
                fields=['event', 'email'],
                name='unique_event_attendee_email'
            )
        ]

    def __str__(self):
        return f"{self.name} ({self.category}) - {self.email}"

    @property
    def full_name(self):
        return self.name

    @full_name.setter
    def full_name(self, value):
        self.name = value

    @property
    def registration_date(self):
        return self.created_at

    def clean(self):
        super().clean()
        if self.email:
            self.email = self.email.strip().lower()
        if self.name:
            self.name = self.name.strip()
        if self.phone:
            self.phone = self.phone.strip()

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        if self.name:
            self.name = self.name.strip()
        if self.phone:
            self.phone = self.phone.strip()

        # Synchronize category and ticket_type
        if self.category and not self.ticket_type:
            self.ticket_type = self.category
        elif self.ticket_type and (not self.category or self.category == 'General'):
            valid_categories = ['VIP', 'Guest', 'Speaker', 'Sponsor', 'Volunteer', 'General']
            matched = next((c for c in valid_categories if c.lower() in self.ticket_type.lower()), 'General')
            self.category = matched

        if not self.ticket_number:
            import random
            rand_code = random.randint(1000, 9999)
            self.ticket_number = f"ES-ATT-{rand_code}"
        if not self.check_in_status:
            self.check_in_status = self.status
        super().save(*args, **kwargs)

    def check_in(self, location='Main Auditorium Gate 1'):
        from django.utils import timezone
        self.check_in_status = 'Checked In'
        self.status = 'Checked In'
        self.checked_in_at = timezone.now()
        if location:
            self.check_in_location = location
        self.save(update_fields=['check_in_status', 'status', 'checked_in_at', 'check_in_location', 'updated_at'])


class Vendor(models.Model):
    SERVICE_CATEGORY_CHOICES = [
        ('Catering', 'Catering'),
        ('Decoration', 'Decoration'),
        ('Photography', 'Photography'),
        ('Videography', 'Videography'),
        ('Sound System', 'Sound System'),
        ('Lighting', 'Lighting'),
        ('Transportation', 'Transportation'),
        ('Event Equipment', 'Event Equipment'),
        ('Security Services', 'Security Services'),
        ('Entertainment', 'Entertainment'),
        ('Audio-Visual', 'Audio-Visual'),
        ('Security', 'Security'),
        ('Decor & Staging', 'Decor & Staging'),
        ('Stationery & Printing', 'Stationery & Printing'),
        ('Other', 'Other'),
    ]

    APPROVAL_STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
    ]

    STATUS_CHOICES = [
        ('Active', 'Active'),
        ('Contracted', 'Contracted'),
        ('Pending Review', 'Pending Review'),
        ('Pending', 'Pending'),
        ('Inactive', 'Inactive'),
    ]

    vendor_name = models.CharField(max_length=200, blank=True, default='')
    company_name = models.CharField(max_length=200, blank=True, default='')
    email = models.EmailField(blank=True, default='')
    phone = models.CharField(max_length=25, blank=True, default='')
    address = models.CharField(max_length=255, blank=True, default='')
    service_category = models.CharField(max_length=100, choices=SERVICE_CATEGORY_CHOICES, default='Catering')
    service_description = models.TextField(blank=True, default='')
    service_location = models.CharField(max_length=255, blank=True, default='')
    approval_status = models.CharField(max_length=50, choices=APPROVAL_STATUS_CHOICES, default='Pending')

    # Backward-compatible fields
    name = models.CharField(max_length=200, blank=True, default='')
    service_type = models.CharField(max_length=50, choices=SERVICE_CATEGORY_CHOICES, default='Catering')
    contact_person = models.CharField(max_length=150, blank=True, default='')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Active')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['company_name', 'name']
        verbose_name = 'Vendor'
        verbose_name_plural = 'Vendors'

    def __str__(self):
        display_name = self.company_name or self.name or self.vendor_name
        return f"{display_name} ({self.service_category})"

    def clean(self):
        super().clean()
        if self.email:
            self.email = self.email.strip().lower()
        if self.phone:
            self.phone = self.phone.strip()
        if self.vendor_name:
            self.vendor_name = self.vendor_name.strip()
        if self.company_name:
            self.company_name = self.company_name.strip()

    def save(self, *args, **kwargs):
        if not self.vendor_name:
            if self.contact_person:
                self.vendor_name = self.contact_person
            elif self.name:
                self.vendor_name = self.name
        if not self.company_name:
            if self.name:
                self.company_name = self.name
            elif self.vendor_name:
                self.company_name = self.vendor_name
        if not self.name:
            self.name = self.company_name or self.vendor_name or "Vendor"
        if not self.contact_person:
            self.contact_person = self.vendor_name or self.name

        if self.service_category and not self.service_type:
            self.service_type = self.service_category[:50]
        elif self.service_type and not self.service_category:
            self.service_category = self.service_type

        # Synchronize status with approval_status
        if self.approval_status == 'Approved':
            if self.status in ['Pending Review', 'Pending', 'Inactive']:
                self.status = 'Active'
        elif self.approval_status == 'Rejected':
            self.status = 'Inactive'
        elif self.approval_status == 'Pending':
            self.status = 'Pending Review'

        super().save(*args, **kwargs)


class VendorContract(models.Model):
    STATUS_CHOICES = [
        ('Draft', 'Draft'),
        ('Pending', 'Pending'),
        ('Active', 'Active'),
        ('Expired', 'Expired'),
        ('Terminated', 'Terminated'),
    ]

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='contracts')
    contract_start_date = models.DateField()
    contract_end_date = models.DateField()
    contract_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    payment_terms = models.CharField(max_length=255, blank=True, default='Net 30')
    contract_status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Active')
    renewal_date = models.DateField(null=True, blank=True)
    document = models.FileField(upload_to='vendor_documents/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-contract_start_date', '-created_at']
        verbose_name = 'Vendor Contract'
        verbose_name_plural = 'Vendor Contracts'

    def __str__(self):
        return f"Contract for {self.vendor.company_name or self.vendor.name} ({self.contract_status})"

    def clean(self):
        super().clean()
        if self.contract_start_date and self.contract_end_date:
            if self.contract_end_date < self.contract_start_date:
                raise ValidationError({"contract_end_date": "Contract end date must not be earlier than contract start date."})
        if self.contract_amount is not None and self.contract_amount < 0:
            raise ValidationError({"contract_amount": "Contract amount cannot be negative."})

    @property
    def is_expiring_soon(self):
        if not self.contract_end_date or self.contract_status not in ['Active', 'Pending']:
            return False
        today = timezone.localdate()
        return today <= self.contract_end_date <= (today + timedelta(days=30))

    @property
    def days_until_expiry(self):
        if not self.contract_end_date:
            return None
        today = timezone.localdate()
        return (self.contract_end_date - today).days


class VendorAssignment(models.Model):
    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Confirmed', 'Confirmed'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    ]

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='assignments')
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='vendor_assignments')
    service_category = models.CharField(max_length=100, choices=Vendor.SERVICE_CATEGORY_CHOICES, default='Catering')
    assignment_date = models.DateField(default=timezone.localdate)
    service_start_date = models.DateField()
    service_end_date = models.DateField()
    agreed_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    assignment_notes = models.TextField(blank=True, default='')
    assignment_status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-assignment_date', '-created_at']
        verbose_name = 'Vendor Assignment'
        verbose_name_plural = 'Vendor Assignments'
        constraints = [
            models.UniqueConstraint(
                fields=['vendor', 'event', 'service_category'],
                name='unique_vendor_event_service'
            )
        ]

    def __str__(self):
        return f"{self.vendor.company_name or self.vendor.name} assigned to {self.event.name} ({self.assignment_status})"

    def clean(self):
        super().clean()
        if self.vendor and self.vendor.approval_status != 'Approved':
            raise ValidationError({"vendor": "Only approved vendors can be assigned to events."})
        if self.service_start_date and self.service_end_date:
            if self.service_end_date < self.service_start_date:
                raise ValidationError({"service_end_date": "Service end date must not be earlier than start date."})
        if self.agreed_amount is not None and self.agreed_amount < 0:
            raise ValidationError({"agreed_amount": "Agreed amount cannot be negative."})


class VendorNotification(models.Model):
    TYPE_CHOICES = [
        ('Assignment', 'Assignment'),
        ('Confirmation', 'Confirmation'),
        ('Schedule Change', 'Schedule Change'),
        ('Contract Expiry', 'Contract Expiry'),
        ('Contract Update', 'Contract Update'),
        ('Payment Reminder', 'Payment Reminder'),
        ('General', 'General'),
    ]

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, choices=TYPE_CHOICES, default='General')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Vendor Notification'
        verbose_name_plural = 'Vendor Notifications'

    def __str__(self):
        return f"[{self.notification_type}] {self.title} for {self.vendor.company_name or self.vendor.name}"


class Ticket(models.Model):
    STATUS_CHOICES = [
        ('VALID', 'VALID'),
        ('USED', 'USED'),
        ('CANCELLED', 'CANCELLED'),
    ]

    ticket_id = models.CharField(max_length=50, unique=True, db_index=True)
    attendee = models.OneToOneField(
        Attendee,
        on_delete=models.CASCADE,
        related_name='ticket'
    )
    qr_token = models.CharField(max_length=128, unique=True, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='VALID')
    generated_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-generated_at']
        verbose_name = 'Ticket'
        verbose_name_plural = 'Tickets'

    def __str__(self):
        return f"{self.ticket_id} [{self.status}] - {self.attendee.name}"


class Attendance(models.Model):
    STATUS_CHOICES = [
        ('PRESENT', 'Present'),
        ('ABSENT', 'Absent'),
    ]

    attendee = models.ForeignKey(
        Attendee,
        on_delete=models.CASCADE,
        related_name='attendances'
    )
    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name='attendances'
    )
    ticket = models.ForeignKey(
        Ticket,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='attendances'
    )
    check_in_date = models.DateField(default=timezone.now)
    check_in_time = models.TimeField(default=timezone.now)
    checked_in_at = models.DateTimeField(default=timezone.now)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PRESENT')
    check_in_location = models.CharField(max_length=150, blank=True, default='Main Auditorium Gate 1')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-checked_in_at']
        verbose_name = 'Attendance'
        verbose_name_plural = 'Attendance Records'
        constraints = [
            models.UniqueConstraint(
                fields=['attendee', 'event'],
                name='unique_attendee_event_attendance'
            )
        ]

    def __str__(self):
        return f"{self.attendee.name} - {self.event.name} [{self.status}]"


class Budget(models.Model):
    event = models.OneToOneField(
        Event,
        on_delete=models.CASCADE,
        related_name='budget_record',
        help_text="Event this budget belongs to"
    )
    total_budget = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text="Total allocated budget amount in INR"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Budget'
        verbose_name_plural = 'Budgets'

    def __str__(self):
        return f"Budget for {self.event.name}: ₹{self.total_budget}"

    def clean(self):
        super().clean()
        if self.total_budget is not None and self.total_budget <= 0:
            raise ValidationError({"total_budget": "Total budget must be strictly greater than zero."})

    def save(self, *args, **kwargs):
        self.clean()
        super().save(*args, **kwargs)
        # Keep Event.budget in sync
        if self.event and self.event.budget != self.total_budget:
            Event.objects.filter(id=self.event.id).update(budget=self.total_budget)


class Expense(models.Model):
    CATEGORY_CHOICES = [
        ('Venue', 'Venue'),
        ('Catering', 'Catering'),
        ('Staffing', 'Staffing'),
        ('Marketing', 'Marketing'),
        ('Logistics', 'Logistics'),
        ('Equipment', 'Equipment'),
    ]

    APPROVAL_STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
    ]

    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name='expenses',
        help_text="Event this expense belongs to"
    )
    title = models.CharField(max_length=200, help_text="Expense Title")
    description = models.TextField(blank=True, default='', help_text="Expense Description")
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, help_text="Expense Category")
    amount = models.DecimalField(max_digits=12, decimal_places=2, help_text="Expense Amount in INR")
    expense_date = models.DateField(default=timezone.localdate, help_text="Date expense incurred")
    
    # Day 4: Approval Workflow Fields
    approval_status = models.CharField(
        max_length=20,
        choices=APPROVAL_STATUS_CHOICES,
        default='Pending',
        help_text="Expense approval status (Pending, Approved, Rejected)"
    )
    requested_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='requested_expenses',
        help_text="User who submitted this expense request"
    )
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_expenses',
        help_text="Organizer or administrator who reviewed this request"
    )
    approval_remarks = models.TextField(
        blank=True,
        default='',
        help_text="Remarks/notes provided during review"
    )
    request_date = models.DateField(
        default=timezone.localdate,
        help_text="Date expense request was submitted"
    )
    review_date = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Timestamp when expense was approved or rejected"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Aliases
    @property
    def expense_title(self):
        return self.title

    @expense_title.setter
    def expense_title(self, value):
        self.title = value

    @property
    def expense_category(self):
        return self.category

    @expense_category.setter
    def expense_category(self, value):
        self.category = value

    @property
    def expense_amount(self):
        return self.amount

    @expense_amount.setter
    def expense_amount(self, value):
        self.amount = value

    class Meta:
        ordering = ['-expense_date', '-created_at']
        verbose_name = 'Expense'
        verbose_name_plural = 'Expenses'

    def __str__(self):
        return f"{self.title} ({self.category} - {self.approval_status}): ₹{self.amount} for {self.event.name}"

    def clean(self):
        super().clean()
        if not self.title or not str(self.title).strip():
            raise ValidationError({"title": "Expense title is required."})
        if self.amount is not None and self.amount <= 0:
            raise ValidationError({"amount": "Expense amount must be strictly greater than zero."})
        valid_cats = [c[0] for c in self.CATEGORY_CHOICES]
        if self.category:
            matched = next((c for c in valid_cats if c.lower() == str(self.category).strip().lower()), None)
            if matched:
                self.category = matched
            else:
                raise ValidationError({"category": f"Invalid category '{self.category}'. Allowed categories: {', '.join(valid_cats)}."})
        else:
            raise ValidationError({"category": "Expense category is required."})

        valid_statuses = [s[0] for s in self.APPROVAL_STATUS_CHOICES]
        if self.approval_status:
            matched_s = next((s for s in valid_statuses if s.lower() == str(self.approval_status).strip().lower()), None)
            if matched_s:
                self.approval_status = matched_s
            else:
                raise ValidationError({"approval_status": f"Invalid approval status '{self.approval_status}'. Allowed: {', '.join(valid_statuses)}."})

    def save(self, *args, **kwargs):
        self.clean()
        super().save(*args, **kwargs)


class Sponsorship(models.Model):
    CATEGORY_CHOICES = [
        ('Title Sponsor', 'Title Sponsor'),
        ('Platinum Sponsor', 'Platinum Sponsor'),
        ('Gold Sponsor', 'Gold Sponsor'),
        ('Silver Sponsor', 'Silver Sponsor'),
        ('Bronze Sponsor', 'Bronze Sponsor'),
        ('General Sponsor', 'General Sponsor'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Partially Paid', 'Partially Paid'),
        ('Received', 'Received'),
    ]

    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name='sponsorships',
        help_text="Event associated with this sponsorship"
    )
    sponsor_name = models.CharField(max_length=200, help_text="Sponsor Organization or Individual Name")
    contact_person = models.CharField(max_length=150, blank=True, default='', help_text="Primary Contact Person")
    email = models.EmailField(blank=True, default='', help_text="Contact Email Address")
    phone = models.CharField(max_length=30, blank=True, default='', help_text="Contact Phone Number")
    sponsorship_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text="Committed Sponsorship Amount in INR"
    )
    sponsorship_category = models.CharField(
        max_length=50,
        choices=CATEGORY_CHOICES,
        default='General Sponsor',
        help_text="Sponsorship Tier/Category"
    )
    amount_received = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Actual Revenue Received from Sponsor to Date"
    )
    payment_status = models.CharField(
        max_length=30,
        choices=PAYMENT_STATUS_CHOICES,
        default='Pending',
        help_text="Payment Status (Pending, Partially Paid, Received)"
    )
    sponsorship_date = models.DateField(default=timezone.localdate, help_text="Agreement or Sponsorship Date")
    notes = models.TextField(blank=True, default='', help_text="Internal notes or deliverables agreement")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-sponsorship_amount', '-created_at']
        verbose_name = 'Sponsorship'
        verbose_name_plural = 'Sponsorships'

    def __str__(self):
        return f"{self.sponsor_name} - {self.sponsorship_category} (₹{self.sponsorship_amount}) for {self.event.name}"

    @property
    def pending_amount(self):
        amount = Decimal(str(self.sponsorship_amount or 0))
        received = Decimal(str(self.amount_received or 0))
        return max(Decimal('0.00'), amount - received)

    def clean(self):
        super().clean()
        if not self.sponsor_name or not str(self.sponsor_name).strip():
            raise ValidationError({"sponsor_name": "Sponsor name is required."})

        if self.sponsorship_amount is not None and self.sponsorship_amount <= 0:
            raise ValidationError({"sponsorship_amount": "Sponsorship amount must be strictly greater than zero."})

        if self.amount_received is not None and self.amount_received < 0:
            raise ValidationError({"amount_received": "Amount received cannot be negative."})

        if self.sponsorship_amount is not None and self.amount_received is not None:
            if Decimal(str(self.amount_received)) > Decimal(str(self.sponsorship_amount)):
                raise ValidationError({"amount_received": "Amount received cannot exceed the promised sponsorship amount."})

        valid_cats = [c[0] for c in self.CATEGORY_CHOICES]
        if self.sponsorship_category:
            matched_c = next((c for c in valid_cats if c.lower() == str(self.sponsorship_category).strip().lower()), None)
            if matched_c:
                self.sponsorship_category = matched_c
            else:
                raise ValidationError({"sponsorship_category": f"Invalid category '{self.sponsorship_category}'. Allowed: {', '.join(valid_cats)}."})

        # Calculate payment_status automatically based on amounts
        if self.sponsorship_amount is not None and self.amount_received is not None:
            amt = Decimal(str(self.sponsorship_amount))
            rec = Decimal(str(self.amount_received))
            if rec <= 0:
                self.payment_status = 'Pending'
            elif rec >= amt:
                self.payment_status = 'Received'
            else:
                self.payment_status = 'Partially Paid'

    def save(self, *args, **kwargs):
        self.clean()
        super().save(*args, **kwargs)


class Notification(models.Model):
    TYPE_CHOICES = [
        ('Attendee Registration', 'Attendee Registration'),
        ('Event Reminder', 'Event Reminder'),
        ('Expense Approved', 'Expense Approved'),
        ('Expense Rejected', 'Expense Rejected'),
        ('General Event Notification', 'General Event Notification'),
    ]

    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Sent', 'Sent'),
        ('Failed', 'Failed'),
    ]

    recipient_email = models.EmailField(help_text="Email address of the notification recipient")
    recipient_name = models.CharField(max_length=200, blank=True, default='', help_text="Name of recipient")
    recipient_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
        help_text="Optional associated user account"
    )
    notification_type = models.CharField(
        max_length=50,
        choices=TYPE_CHOICES,
        default='General Event Notification',
        help_text="Type/category of notification"
    )
    subject = models.CharField(max_length=255, help_text="Email/notification subject")
    message = models.TextField(help_text="Plain-text notification content")
    html_message = models.TextField(blank=True, default='', help_text="Optional HTML formatted message")

    # Optional relationships
    event = models.ForeignKey(
        Event,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
        help_text="Associated event if applicable"
    )
    attendee = models.ForeignKey(
        Attendee,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
        help_text="Associated attendee/registration if applicable"
    )
    expense = models.ForeignKey(
        Expense,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
        help_text="Associated expense if applicable"
    )

    delivery_status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='Pending',
        help_text="Current delivery status (Pending, Sent, Failed)"
    )
    error_message = models.TextField(blank=True, default='', help_text="Error message if delivery failed")
    sent_date = models.DateTimeField(null=True, blank=True, help_text="Timestamp when email was sent")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Notification'
        verbose_name_plural = 'Notifications'

    def __str__(self):
        return f"[{self.delivery_status}] {self.notification_type}: '{self.subject}' to {self.recipient_email}"




