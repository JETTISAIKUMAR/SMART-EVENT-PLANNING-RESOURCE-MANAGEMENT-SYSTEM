import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  Calendar, 
  Tag, 
  ArrowLeft, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  UserPlus,
  ShieldCheck,
  Sparkles,
  MapPin,
  Clock,
  Ticket as TicketIcon
} from 'lucide-react';
import { api } from '../api/api';
import DigitalTicketCard from '../components/DigitalTicketCard';

const ATTENDEE_CATEGORIES = [
  { value: 'VIP', label: 'VIP', desc: 'Priority access, executive seating & speaker lounge' },
  { value: 'Guest', label: 'Guest', desc: 'Invited special delegate & distinguished guest' },
  { value: 'Speaker', label: 'Speaker', desc: 'Keynote & panel presenter with backstage access' },
  { value: 'Sponsor', label: 'Sponsor', desc: 'Corporate sponsor & partner organization delegate' },
  { value: 'Volunteer', label: 'Volunteer', desc: 'Event coordination & operational support team' },
  { value: 'General', label: 'General', desc: 'Standard delegate admission & general sessions' },
];

export default function AttendeeRegistration({ setActiveTab, onRegistrationSuccess }) {
  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    event: '',
    category: '',
  });

  // Validation Errors (Field-level)
  const [fieldErrors, setFieldErrors] = useState({});

  // Status & Feedback State
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [serverError, setServerError] = useState(null);

  // Fetch Events on Mount
  useEffect(() => {
    let isMounted = true;
    const fetchEvents = async () => {
      try {
        setLoadingEvents(true);
        const res = await api.getEvents();
        if (isMounted) {
          if (Array.isArray(res) && res.length > 0) {
            setEvents(res);
          } else {
            setEvents([]);
          }
        }
      } catch (err) {
        if (isMounted) {
          setServerError('Unable to fetch events list. Please verify the backend connection.');
        }
      } finally {
        if (isMounted) setLoadingEvents(false);
      }
    };

    fetchEvents();
    return () => { isMounted = false; };
  }, []);

  // Validation Functions
  const validateField = (name, value) => {
    switch (name) {
      case 'fullName':
        if (!value || !value.trim()) {
          return 'Full name is required.';
        }
        return '';

      case 'email': {
        const trimmed = (value || '').trim();
        if (!trimmed) {
          return 'Please enter a valid email address.';
        }
        const emailRegex = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;
        if (!emailRegex.test(trimmed)) {
          return 'Please enter a valid email address.';
        }
        return '';
      }

      case 'phone': {
        const trimmed = (value || '').trim();
        if (!trimmed) {
          return 'Please enter a valid 10-digit mobile number.';
        }
        const cleaned = trimmed.replace(/[\s\-\(\)]/g, '');
        const phoneRegex = /^(?:\+91|0)?[6-9]\d{9}$/;
        if (!phoneRegex.test(cleaned)) {
          return 'Please enter a valid 10-digit mobile number.';
        }
        return '';
      }

      case 'event':
        if (!value) {
          return 'Please select an event.';
        }
        return '';

      case 'category':
        if (!value) {
          return 'Please select an attendee category.';
        }
        if (!ATTENDEE_CATEGORIES.some(c => c.value === value)) {
          return 'Please select a valid attendee category.';
        }
        return '';

      default:
        return '';
    }
  };

  // Handle Input Changes with immediate field error clearing
  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear server error banner upon user correction
    if (serverError) setServerError(null);

    // Validate and update or clear field-level error
    const error = validateField(field, value);
    setFieldErrors(prev => {
      const updated = { ...prev };
      if (!error) {
        delete updated[field];
      } else {
        updated[field] = error;
      }
      return updated;
    });
  };

  // Full Form Validation before submit
  const validateEntireForm = () => {
    const errors = {};
    const fullNameErr = validateField('fullName', formData.fullName);
    if (fullNameErr) errors.fullName = fullNameErr;

    const emailErr = validateField('email', formData.email);
    if (emailErr) errors.email = emailErr;

    const phoneErr = validateField('phone', formData.phone);
    if (phoneErr) errors.phone = phoneErr;

    const eventErr = validateField('event', formData.event);
    if (eventErr) errors.event = eventErr;

    const categoryErr = validateField('category', formData.category);
    if (categoryErr) errors.category = categoryErr;

    return errors;
  };

  // Form Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    setSuccessData(null);

    // 1. Run client-side validations
    const errors = validateEntireForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    // 2. Prepare normalized payload
    const normalizedEmail = formData.email.trim().toLowerCase();
    const normalizedName = formData.fullName.trim();
    const normalizedPhone = formData.phone.trim();
    const selectedEventId = Number(formData.event);
    const selectedCategory = formData.category;

    const payload = {
      full_name: normalizedName,
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      event: selectedEventId,
      category: selectedCategory,
      ticket_type: selectedCategory,
      status: 'Confirmed'
    };

    setIsSubmitting(true);

    try {
      const response = await api.createAttendee(payload);
      
      // Successful registration
      const registeredAttendee = response.attendee || response;
      const ticketData = response.ticket || {
        ticket_id: response.ticket_id || registeredAttendee.ticket_number || registeredAttendee.ticket_id || 'EVT1001',
        attendee_name: registeredAttendee.name || registeredAttendee.full_name,
        attendee_email: registeredAttendee.email,
        attendee_phone: registeredAttendee.phone,
        event_name: events.find(ev => ev.id === selectedEventId)?.name || 'Event',
        venue_name: events.find(ev => ev.id === selectedEventId)?.venue_details?.name || 'Campus Auditorium',
        category: registeredAttendee.category || selectedCategory,
        status: 'VALID',
        generated_at: new Date().toISOString()
      };

      setSuccessData({
        message: response.message || 'Attendee registered successfully.',
        attendee: registeredAttendee,
        ticket: ticketData,
        event: events.find(ev => ev.id === selectedEventId)
      });

      // Clear form on success
      setFormData({
        fullName: '',
        email: '',
        phone: '',
        event: '',
        category: '',
      });
      setFieldErrors({});

      if (onRegistrationSuccess) {
        onRegistrationSuccess(registeredAttendee);
      }
    } catch (err) {
      const errData = err.data || {};
      let customMsg = null;

      // Duplicate registration detection from backend
      if (
        (errData.email && String(errData.email).includes('already registered')) ||
        (errData.non_field_errors && String(errData.non_field_errors).includes('already registered')) ||
        (errData.error && String(errData.error).includes('already registered')) ||
        (err.message && err.message.includes('already registered'))
      ) {
        customMsg = 'You are already registered for this event with this email address.';
        setFieldErrors(prev => ({
          ...prev,
          email: 'You are already registered for this event with this email address.'
        }));
      } else if (errData.phone) {
        const pErr = Array.isArray(errData.phone) ? errData.phone[0] : errData.phone;
        setFieldErrors(prev => ({ ...prev, phone: pErr }));
        customMsg = pErr;
      } else if (errData.event) {
        const evErr = Array.isArray(errData.event) ? errData.event[0] : errData.event;
        setFieldErrors(prev => ({ ...prev, event: evErr }));
        customMsg = evErr;
      } else if (errData.category) {
        const catErr = Array.isArray(errData.category) ? errData.category[0] : errData.category;
        setFieldErrors(prev => ({ ...prev, category: catErr }));
        customMsg = catErr;
      } else {
        customMsg = err.message || 'Registration failed. Please check your inputs and try again.';
      }

      setServerError(customMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedEventDetails = events.find(ev => String(ev.id) === String(formData.event));

  return (
    <div className="attendee-registration-page">
      {/* Top Header Row with Back Button */}
      <div className="registration-page-header">
        <div className="registration-header-left">
          {setActiveTab && (
            <button 
              type="button" 
              className="btn-back-attendees"
              onClick={() => setActiveTab('attendance')}
              title="Return to Attendee Directory"
            >
              <ArrowLeft size={16} />
              <span>Back to Attendees</span>
            </button>
          )}
          <h1 className="registration-title">Attendee Registration</h1>
          <p className="registration-subtitle">
            Register attendees for events and manage participant information efficiently.
          </p>
        </div>

        <div className="registration-header-badge">
          <ShieldCheck size={16} className="badge-icon-verified" />
          <span>Real-time MySQL Sync</span>
        </div>
      </div>

      {/* Main Container Layout */}
      {successData && successData.ticket ? (
        <div className="registration-success-ticket-view">
          <div className="registration-alert-banner success" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div className="alert-banner-icon">
                <CheckCircle2 size={24} />
              </div>
              <div className="alert-banner-content">
                <h3 className="alert-banner-title">Registration Successful! Digital Ticket Generated</h3>
                <p className="alert-banner-desc">
                  Participant <strong>{successData.attendee.full_name || successData.attendee.name}</strong> is registered with Ticket ID <strong>{successData.ticket.ticket_id}</strong>.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setSuccessData(null);
                  setFormData({ fullName: '', email: '', phone: '', event: '', category: '' });
                }}
              >
                <UserPlus size={15} />
                <span>Register Another</span>
              </button>
              {setActiveTab && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    window.history.pushState({}, '', `/?tab=ticket-verification&ticket_id=${successData.ticket.ticket_id}`);
                    setActiveTab('ticket-verification');
                  }}
                >
                  <ShieldCheck size={15} />
                  <span>Verify at Gate</span>
                </button>
              )}
            </div>
          </div>

          <DigitalTicketCard
            ticket={successData.ticket}
            onBack={() => {
              setSuccessData(null);
              setFormData({ fullName: '', email: '', phone: '', event: '', category: '' });
            }}
            onVerify={(tid) => {
              window.history.pushState({}, '', `/?tab=ticket-verification&ticket_id=${tid}`);
              if (setActiveTab) setActiveTab('ticket-verification');
            }}
          />
        </div>
      ) : (
        <div className="registration-layout-grid">
        {/* Registration Form Card */}
        <div className="registration-form-card">
          <div className="form-card-header">
            <div className="form-card-title-group">
              <div className="form-icon-circle">
                <UserPlus size={20} />
              </div>
              <div>
                <h2 className="form-card-heading">Participant Information</h2>
                <p className="form-card-subheading">All fields marked with an asterisk are required.</p>
              </div>
            </div>
          </div>

          {/* Success Banner */}
          {successData && (
            <div className="registration-alert-banner success">
              <div className="alert-banner-icon">
                <CheckCircle2 size={20} />
              </div>
              <div className="alert-banner-content">
                <h4 className="alert-banner-title">{successData.message}</h4>
                <p className="alert-banner-desc">
                  Participant <strong>{successData.attendee.full_name || successData.attendee.name}</strong> has been confirmed for <strong>{successData.event?.name || 'the event'}</strong>.
                </p>
                {successData.attendee.ticket_number && (
                  <div className="ticket-code-pill">
                    Ticket Code: <strong>{successData.attendee.ticket_number}</strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error Banner */}
          {serverError && (
            <div className="registration-alert-banner error">
              <div className="alert-banner-icon">
                <AlertCircle size={20} />
              </div>
              <div className="alert-banner-content">
                <h4 className="alert-banner-title">Registration Could Not Be Completed</h4>
                <p className="alert-banner-desc">{serverError}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="registration-form">
            {/* 1. Full Name */}
            <div className={`form-field-group ${fieldErrors.fullName ? 'has-error' : ''}`}>
              <label htmlFor="reg-full-name" className="field-label">
                Full Name <span className="label-required">*</span>
              </label>
              <div className="input-with-icon-wrapper">
                <User size={18} className="field-leading-icon" />
                <input
                  id="reg-full-name"
                  type="text"
                  name="fullName"
                  placeholder="e.g. Sai Kumar"
                  value={formData.fullName}
                  onChange={(e) => handleInputChange('fullName', e.target.value)}
                  className="registration-input"
                  autoComplete="name"
                  disabled={isSubmitting}
                />
              </div>
              {fieldErrors.fullName && (
                <div className="field-error-message">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.fullName}</span>
                </div>
              )}
            </div>

            {/* 2. Email Address */}
            <div className={`form-field-group ${fieldErrors.email ? 'has-error' : ''}`}>
              <label htmlFor="reg-email" className="field-label">
                Email Address <span className="label-required">*</span>
              </label>
              <div className="input-with-icon-wrapper">
                <Mail size={18} className="field-leading-icon" />
                <input
                  id="reg-email"
                  type="email"
                  name="email"
                  placeholder="e.g. sai@example.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="registration-input"
                  autoComplete="email"
                  disabled={isSubmitting}
                />
              </div>
              {fieldErrors.email && (
                <div className="field-error-message">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.email}</span>
                </div>
              )}
            </div>

            {/* 3. Phone Number */}
            <div className={`form-field-group ${fieldErrors.phone ? 'has-error' : ''}`}>
              <label htmlFor="reg-phone" className="field-label">
                Phone Number <span className="label-required">*</span>
              </label>
              <div className="input-with-icon-wrapper">
                <Phone size={18} className="field-leading-icon" />
                <input
                  id="reg-phone"
                  type="tel"
                  name="phone"
                  placeholder="e.g. 9876543210 or +91 9876543210"
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  className="registration-input"
                  autoComplete="tel"
                  disabled={isSubmitting}
                />
              </div>
              <span className="field-helper-text">
                Accepts 10-digit Indian mobile numbers (with optional +91 code).
              </span>
              {fieldErrors.phone && (
                <div className="field-error-message">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.phone}</span>
                </div>
              )}
            </div>

            {/* 4. Event Selection */}
            <div className={`form-field-group ${fieldErrors.event ? 'has-error' : ''}`}>
              <label htmlFor="reg-event" className="field-label">
                Event <span className="label-required">*</span>
              </label>
              <div className="input-with-icon-wrapper">
                <Calendar size={18} className="field-leading-icon" />
                <select
                  id="reg-event"
                  name="event"
                  value={formData.event}
                  onChange={(e) => handleInputChange('event', e.target.value)}
                  className="registration-select"
                  disabled={isSubmitting || loadingEvents || events.length === 0}
                >
                  <option value="">
                    {loadingEvents 
                      ? 'Loading scheduled events from database...' 
                      : (events.length === 0 
                          ? 'No events available. Please create an event first.' 
                          : 'Select an Event')}
                  </option>
                  {events.map(ev => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name} {ev.venue_details?.name ? `(${ev.venue_details.name})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {events.length === 0 && !loadingEvents && (
                <div className="no-events-notice">
                  <AlertCircle size={14} />
                  <span>No events available. Please create an event first in Event Management.</span>
                </div>
              )}
              {fieldErrors.event && (
                <div className="field-error-message">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.event}</span>
                </div>
              )}
            </div>

            {/* 5. Attendee Category */}
            <div className={`form-field-group ${fieldErrors.category ? 'has-error' : ''}`}>
              <label htmlFor="reg-category" className="field-label">
                Attendee Category <span className="label-required">*</span>
              </label>
              <div className="input-with-icon-wrapper">
                <Tag size={18} className="field-leading-icon" />
                <select
                  id="reg-category"
                  name="category"
                  value={formData.category}
                  onChange={(e) => handleInputChange('category', e.target.value)}
                  className="registration-select"
                  disabled={isSubmitting}
                >
                  <option value="">Select an attendee category</option>
                  {ATTENDEE_CATEGORIES.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              {fieldErrors.category && (
                <div className="field-error-message">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.category}</span>
                </div>
              )}
            </div>

            {/* 6. Register Button */}
            <div className="form-submit-row">
              <button
                type="submit"
                id="btn-register-attendee"
                className="btn-register-submit"
                disabled={isSubmitting || events.length === 0}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={18} className="spinner-icon-animate" />
                    <span>Registering Attendee...</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={18} />
                    <span>Register Attendee</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Info / Event Preview Side Card */}
        <div className="registration-sidebar-card">
          <div className="sidebar-card-top">
            <div className="sparkle-circle">
              <Sparkles size={18} />
            </div>
            <h3 className="sidebar-card-title">Registration Guidelines</h3>
          </div>

          <div className="guidelines-list">
            <div className="guideline-item">
              <span className="guideline-number">1</span>
              <div>
                <strong>Duplicate Prevention</strong>
                <p>Emails are checked case-insensitively. A single email cannot register for the same event twice.</p>
              </div>
            </div>

            <div className="guideline-item">
              <span className="guideline-number">2</span>
              <div>
                <strong>Indian Mobile Numbers</strong>
                <p>Enter 10 standard digits (e.g. 9876543210), with optional +91 country code prefix.</p>
              </div>
            </div>

            <div className="guideline-item">
              <span className="guideline-number">3</span>
              <div>
                <strong>Immediate MySQL Persistence</strong>
                <p>Saved attendees immediately synchronize with the Attendee Management and check-in rosters.</p>
              </div>
            </div>
          </div>

          {/* Selected Event Preview */}
          {selectedEventDetails && (
            <div className="selected-event-preview-box">
              <span className="preview-heading">Selected Event Details</span>
              <h4 className="preview-event-name">{selectedEventDetails.name}</h4>
              <div className="preview-meta-row">
                <MapPin size={14} />
                <span>{selectedEventDetails.venue_details?.name || 'Assigned Venue'} ({selectedEventDetails.venue_details?.location || 'Campus'})</span>
              </div>
              <div className="preview-meta-row">
                <Clock size={14} />
                <span>
                  {new Date(selectedEventDetails.start_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </span>
              </div>
            </div>
          )}

          <div className="category-tags-preview">
            <span className="preview-heading">Permitted Categories</span>
            <div className="categories-badge-cloud">
              {ATTENDEE_CATEGORIES.map(c => (
                <span key={c.value} className="category-pill-chip">
                  {c.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
