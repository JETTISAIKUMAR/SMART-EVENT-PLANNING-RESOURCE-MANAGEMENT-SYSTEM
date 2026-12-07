import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export default function VenueForm({ 
  editingVenue, 
  onSave, 
  onCancel, 
  isSubmitting = false,
  formError = null,
  onClearError
}) {
  const defaultValues = {
    name: '',
    location: '',
    capacity: '',
    cost_per_day: '',
    availability: 'Available',
    description: '',
  };

  const [formData, setFormData] = useState(defaultValues);
  const [localErrors, setLocalErrors] = useState({});

  useEffect(() => {
    if (editingVenue) {
      setFormData({
        name: editingVenue.name || '',
        location: editingVenue.location || '',
        capacity: editingVenue.capacity || '',
        cost_per_day: editingVenue.cost_per_day || '',
        availability: editingVenue.availability || editingVenue.availability_status || 'Available',
        description: editingVenue.description || '',
      });
      setLocalErrors({});
    } else {
      setFormData(defaultValues);
      setLocalErrors({});
    }
  }, [editingVenue]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (localErrors[name]) {
      setLocalErrors(prev => ({ ...prev, [name]: null }));
    }
    if (formError && onClearError) {
      onClearError();
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.name.trim()) {
      errors.name = 'Venue name is required';
    }
    if (!formData.location.trim()) {
      errors.location = 'Location is required';
    }
    const capNum = Number(formData.capacity);
    if (!formData.capacity || isNaN(capNum) || capNum <= 0) {
      errors.capacity = 'Capacity must be a positive integer';
    }
    const costNum = Number(formData.cost_per_day);
    if (formData.cost_per_day === '' || isNaN(costNum) || costNum < 0) {
      errors.cost_per_day = 'Cost per day cannot be negative';
    }
    setLocalErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      ...formData,
      capacity: parseInt(formData.capacity, 10),
      cost_per_day: parseFloat(formData.cost_per_day),
    });
  };

  const handleReset = () => {
    setFormData(defaultValues);
    setLocalErrors({});
    if (onCancel) onCancel();
  };

  return (
    <div className="venue-form-card" id="venue-form-section">
      <div className="venue-form-header">
        <h3 className="venue-form-title">
          {editingVenue ? `Edit Venue` : 'Add Venue'}
        </h3>
        {editingVenue && (
          <button 
            type="button" 
            className="form-close-btn" 
            title="Cancel editing"
            onClick={handleReset}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {formError && (
        <div className="form-error-banner">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="venue-form-body">
        {/* Row 1: Venue Name & Location */}
        <div className="form-row-two-col">
          <div className="form-group">
            <label className="form-label">
              Venue Name <span className="required-asterisk">*</span>
            </label>
            <input
              type="text"
              name="name"
              className={`form-input ${localErrors.name ? 'input-error' : ''}`}
              placeholder="Enter venue name"
              value={formData.name}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            {localErrors.name && <span className="field-error-text">{localErrors.name}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              Location <span className="required-asterisk">*</span>
            </label>
            <input
              type="text"
              name="location"
              className={`form-input ${localErrors.location ? 'input-error' : ''}`}
              placeholder="Enter location"
              value={formData.location}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            {localErrors.location && <span className="field-error-text">{localErrors.location}</span>}
          </div>
        </div>

        {/* Row 2: Capacity & Cost Per Day */}
        <div className="form-row-two-col">
          <div className="form-group">
            <label className="form-label">
              Capacity <span className="required-asterisk">*</span>
            </label>
            <input
              type="number"
              name="capacity"
              min="1"
              step="1"
              className={`form-input ${localErrors.capacity ? 'input-error' : ''}`}
              placeholder="Enter capacity"
              value={formData.capacity}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            {localErrors.capacity && <span className="field-error-text">{localErrors.capacity}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              Cost Per Day (₹) <span className="required-asterisk">*</span>
            </label>
            <input
              type="number"
              name="cost_per_day"
              min="0"
              step="any"
              className={`form-input ${localErrors.cost_per_day ? 'input-error' : ''}`}
              placeholder="Enter cost per day"
              value={formData.cost_per_day}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            {localErrors.cost_per_day && <span className="field-error-text">{localErrors.cost_per_day}</span>}
          </div>
        </div>

        {/* Row 3: Availability */}
        <div className="form-row-single-col">
          <div className="form-group">
            <label className="form-label">
              Availability <span className="required-asterisk">*</span>
            </label>
            <select
              name="availability"
              className="form-select"
              value={formData.availability}
              onChange={handleChange}
              disabled={isSubmitting}
            >
              <option value="Available">Available</option>
              <option value="Booked">Booked</option>
              <option value="Maintenance">Maintenance</option>
            </select>
          </div>
        </div>

        {/* Row 4: Description */}
        <div className="form-row-single-col">
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              name="description"
              className="form-textarea"
              rows={3}
              placeholder="Enter venue description (optional)"
              value={formData.description}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="form-actions-right">
          <button
            type="button"
            className="btn btn-cancel"
            onClick={handleReset}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary-blue"
            disabled={isSubmitting}
          >
            {isSubmitting 
              ? 'Saving...' 
              : editingVenue 
                ? 'Save Venue' 
                : 'Save Venue'
            }
          </button>
        </div>
      </form>
    </div>
  );
}
