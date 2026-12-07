import React, { useState } from 'react';
import { UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';

export default function QuickRegisterForm({
  events = [],
  onSubmit,
  isSubmitting = false,
  onReset,
}) {
  const initialForm = {
    full_name: '',
    email: '',
    event: events.length > 0 ? events[0].id : '',
    ticket_tier: 'General',
    dietary_requirements: '',
  };

  const [form, setForm] = useState(initialForm);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const ticketTiers = [
    'General',
    'VIP',
    'Guest',
    'Speaker',
    'Sponsor',
    'Volunteer',
  ];

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleCancel = () => {
    setForm(initialForm);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (onReset) onReset();
  };

  const handleSubmit = async (e, autoCheckIn = true) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validation
    if (!form.full_name.trim()) {
      setErrorMsg('Full Name is required.');
      return;
    }

    if (!form.email.trim()) {
      setErrorMsg('Email Address is required.');
      return;
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (!form.event) {
      setErrorMsg('Please select an event to assign.');
      return;
    }

    try {
      const payload = {
        name: form.full_name.trim(),
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        event: Number(form.event),
        ticket_type: form.ticket_tier,
        category: form.ticket_tier,
        ticket_tier: form.ticket_tier,
        dietary_requirements: form.dietary_requirements.trim(),
        status: autoCheckIn ? 'Checked In' : 'Confirmed',
        check_in_status: autoCheckIn ? 'Checked In' : 'Confirmed',
        auto_check_in: autoCheckIn,
        check_in_location: autoCheckIn ? 'Main Registration Desk' : '',
      };

      await onSubmit(payload);
      setSuccessMsg(autoCheckIn ? `Pass issued & checked in: ${form.full_name}!` : `Registered ${form.full_name} successfully!`);
      setForm({
        full_name: '',
        email: '',
        event: events.length > 0 ? events[0].id : '',
        ticket_tier: 'General Admission',
        dietary_requirements: '',
      });
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to register attendee.');
    }
  };

  return (
    <div className="quick-register-card">
      <div className="quick-register-header">
        <div>
          <h3 className="quick-register-title">Quick Register Attendee</h3>
          <p className="quick-register-subtitle">
            Directly assign and issue passes on-site
          </p>
        </div>
        <div className="quick-register-indicator-dot"></div>
      </div>

      {errorMsg && (
        <div className="form-feedback-alert error">
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="form-feedback-alert success">
          <CheckCircle2 size={15} />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={(e) => handleSubmit(e, true)} className="quick-register-form">
        {/* Row 1: Full Name & Email Address */}
        <div className="form-row-2col">
          <div className="form-group-item">
            <label className="form-label">
              Full Name <span className="required-star">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Jordan Cooper"
              value={form.full_name}
              onChange={(e) => handleChange('full_name', e.target.value)}
              className="quick-form-input"
              required
            />
          </div>

          <div className="form-group-item">
            <label className="form-label">
              Email Address <span className="required-star">*</span>
            </label>
            <input
              type="email"
              placeholder="jordan@company.com"
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              className="quick-form-input"
              required
            />
          </div>
        </div>

        {/* Row 2: Assign Event & Ticket Tier */}
        <div className="form-row-2col">
          <div className="form-group-item">
            <label className="form-label">
              Assign Event <span className="required-star">*</span>
            </label>
            <select
              value={form.event || ''}
              onChange={(e) => handleChange('event', e.target.value)}
              className="quick-form-select"
              required
            >
              <option value="" disabled>Select event</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group-item">
            <label className="form-label">
              Ticket Tier <span className="required-star">*</span>
            </label>
            <select
              value={form.ticket_tier}
              onChange={(e) => handleChange('ticket_tier', e.target.value)}
              className="quick-form-select"
              required
            >
              {ticketTiers.map((tier) => (
                <option key={tier} value={tier}>
                  {tier}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 3: Dietary Requirements / Notes */}
        <div className="form-row-1col">
          <div className="form-group-item">
            <label className="form-label">Dietary Requirements / Notes</label>
            <input
              type="text"
              placeholder="e.g. Vegetarian, Wheelchair access required (optional)"
              value={form.dietary_requirements}
              onChange={(e) => handleChange('dietary_requirements', e.target.value)}
              className="quick-form-input"
            />
          </div>
        </div>

        {/* Buttons */}
        <div className="quick-form-actions">
          <button
            type="button"
            onClick={handleCancel}
            className="btn-quick-cancel"
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-quick-save"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Saving...' : 'Save & Check In'}
          </button>
        </div>
      </form>
    </div>
  );
}
