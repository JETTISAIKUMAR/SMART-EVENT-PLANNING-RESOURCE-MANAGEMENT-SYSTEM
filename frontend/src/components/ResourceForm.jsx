import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export default function ResourceForm({
  editingResource,
  onSave,
  onCancel,
  isSubmitting = false,
  formError = null,
  onClearError
}) {
  const defaultValues = {
    name: '',
    resource_type: 'AV Equipment',
    quantity: '',
    status: 'Available',
    description: '',
  };

  const [formData, setFormData] = useState(defaultValues);
  const [localErrors, setLocalErrors] = useState({});

  const typeOptions = [
    'AV Equipment',
    'IT Equipment',
    'Furniture',
    'Staff',
    'Transportation',
    'Other'
  ];

  const statusOptions = [
    'Available',
    'In Use',
    'Unavailable',
    'Maintenance'
  ];

  useEffect(() => {
    if (editingResource) {
      setFormData({
        name: editingResource.name || '',
        resource_type: editingResource.resource_type || 'AV Equipment',
        quantity: editingResource.quantity !== undefined ? editingResource.quantity : '',
        status: editingResource.status || 'Available',
        description: editingResource.description || '',
      });
      setLocalErrors({});
    } else {
      setFormData(defaultValues);
      setLocalErrors({});
    }
  }, [editingResource]);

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
      errors.name = 'Resource name is required';
    }
    if (!formData.resource_type) {
      errors.resource_type = 'Type is required';
    }
    const qNum = Number(formData.quantity);
    if (formData.quantity === '' || isNaN(qNum) || qNum <= 0) {
      errors.quantity = 'Total quantity must be greater than zero';
    }
    setLocalErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      ...formData,
      quantity: parseInt(formData.quantity, 10),
      total_quantity: parseInt(formData.quantity, 10),
    });
  };

  const handleReset = () => {
    setFormData(defaultValues);
    setLocalErrors({});
    if (onCancel) onCancel();
  };

  return (
    <div className="resource-form-card" id="resource-form-section">
      <div className="resource-form-header">
        <h3 className="resource-form-title">
          {editingResource ? 'Edit Resource' : 'Add New Resource'}
        </h3>
        {editingResource && (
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

      <form onSubmit={handleSubmit} className="resource-form-body">
        {/* Row 1: Resource Name & Type */}
        <div className="form-row-two-col">
          <div className="form-group">
            <label className="form-label">
              Resource Name <span className="required-asterisk">*</span>
            </label>
            <input
              type="text"
              name="name"
              className={`form-input ${localErrors.name ? 'input-error' : ''}`}
              placeholder="Enter resource name"
              value={formData.name}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            {localErrors.name && <span className="field-error-text">{localErrors.name}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              Type <span className="required-asterisk">*</span>
            </label>
            <select
              name="resource_type"
              className={`form-select ${localErrors.resource_type ? 'input-error' : ''}`}
              value={formData.resource_type}
              onChange={handleChange}
              disabled={isSubmitting}
            >
              {typeOptions.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            {localErrors.resource_type && <span className="field-error-text">{localErrors.resource_type}</span>}
          </div>
        </div>

        {/* Row 2: Total Quantity & Availability Status */}
        <div className="form-row-two-col">
          <div className="form-group">
            <label className="form-label">
              Total Quantity <span className="required-asterisk">*</span>
            </label>
            <input
              type="number"
              name="quantity"
              min="1"
              step="1"
              className={`form-input ${localErrors.quantity ? 'input-error' : ''}`}
              placeholder="Enter total quantity"
              value={formData.quantity}
              onChange={handleChange}
              disabled={isSubmitting}
            />
            {localErrors.quantity && <span className="field-error-text">{localErrors.quantity}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">
              Availability Status <span className="required-asterisk">*</span>
            </label>
            <select
              name="status"
              className="form-select"
              value={formData.status}
              onChange={handleChange}
              disabled={isSubmitting}
            >
              {statusOptions.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 3: Description */}
        <div className="form-row-single-col">
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              name="description"
              className="form-textarea"
              rows={3}
              placeholder="Enter description (optional)..."
              value={formData.description}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </div>
        </div>

        {/* Footer Actions */}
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
            {isSubmitting ? 'Saving...' : 'Save Resource'}
          </button>
        </div>
      </form>
    </div>
  );
}
