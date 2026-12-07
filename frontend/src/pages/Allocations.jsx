import React, { useState, useEffect } from 'react';
import { 
  Layers, 
  Plus, 
  Edit, 
  Trash2, 
  Boxes, 
  Calendar, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight
} from 'lucide-react';
import { api } from '../api/api';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import LoadingIndicator from '../components/LoadingIndicator';
import AlertBanner from '../components/AlertBanner';

export default function Allocations() {
  const [allocations, setAllocations] = useState([]);
  const [events, setEvents] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Filters
  const [selectedEventFilter, setSelectedEventFilter] = useState('');
  const [selectedResourceFilter, setSelectedResourceFilter] = useState('');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingAlloc, setEditingAlloc] = useState(null);
  const [deletingAlloc, setDeletingAlloc] = useState(null);

  // Form State
  const initialForm = {
    event: '',
    resource: '',
    quantity: 1,
  };
  const [formData, setFormData] = useState(initialForm);
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [allocsRes, eventsRes, resourcesRes] = await Promise.all([
        api.getAllocations({ event: selectedEventFilter, resource: selectedResourceFilter }),
        api.getEvents(),
        api.getResources()
      ]);
      setAllocations(allocsRes);
      setEvents(eventsRes);
      setResources(resourcesRes);
    } catch (err) {
      setError(err.message || 'Failed to load allocations from MySQL.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedEventFilter, selectedResourceFilter]);

  const handleOpenCreate = () => {
    setEditingAlloc(null);
    setFormData({
      event: events[0]?.id || '',
      resource: resources[0]?.id || '',
      quantity: 1,
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (alloc) => {
    setEditingAlloc(alloc);
    setFormData({
      event: alloc.event,
      resource: alloc.resource,
      quantity: alloc.quantity,
    });
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.event || !formData.resource) {
      setFormError('Please select both an event and a resource.');
      return;
    }
    const requestedQty = Number(formData.quantity);
    if (requestedQty <= 0) {
      setFormError('Allocation quantity must be greater than zero.');
      return;
    }

    // Client-side quick check
    const selectedResourceObj = resources.find(r => String(r.id) === String(formData.resource));
    if (selectedResourceObj) {
      if (editingAlloc) {
        const delta = requestedQty - editingAlloc.quantity;
        if (delta > selectedResourceObj.available_quantity) {
          setFormError(`Insufficient inventory to increase allocation. Additional required: ${delta}, Currently available: ${selectedResourceObj.available_quantity}`);
          return;
        }
      } else {
        if (requestedQty > selectedResourceObj.available_quantity) {
          setFormError(`Resource Allocation Conflict: Requested ${requestedQty} units, but only ${selectedResourceObj.available_quantity} are currently available for '${selectedResourceObj.name}'.`);
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        event: Number(formData.event),
        resource: Number(formData.resource),
        quantity: requestedQty,
      };

      if (editingAlloc) {
        await api.updateAllocation(editingAlloc.id, payload);
        setSuccessMsg(`Resource allocation updated successfully! Inventory adjusted in MySQL.`);
      } else {
        await api.createAllocation(payload);
        setSuccessMsg(`Resource successfully allocated to event! Available inventory reduced.`);
      }

      setIsFormModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingAlloc) return;
    try {
      await api.deleteAllocation(deletingAlloc.id);
      setSuccessMsg(`Allocation cancelled. ${deletingAlloc.quantity}x ${deletingAlloc.resource_name} restored back to available inventory.`);
      setDeletingAlloc(null);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const selectedResInForm = resources.find(r => String(r.id) === String(formData.resource));

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h2>Resource Allocation & Inventory Tracking</h2>
          <p>Allocate equipment, staff, and transport with atomic database inventory tracking</p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={16} /> Allocate Resource
        </button>
      </div>

      {error && <AlertBanner type="danger" message={error} onClose={() => setError(null)} />}
      {successMsg && <AlertBanner type="success" message={successMsg} onClose={() => setSuccessMsg(null)} />}

      {/* Filter Bar */}
      <div className="filter-bar">
        <select 
          className="filter-input" 
          value={selectedEventFilter} 
          onChange={(e) => setSelectedEventFilter(e.target.value)}
        >
          <option value="">Filter by Event (All Events)</option>
          {events.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </select>

        <select 
          className="filter-input" 
          value={selectedResourceFilter} 
          onChange={(e) => setSelectedResourceFilter(e.target.value)}
        >
          <option value="">Filter by Resource (All Resources)</option>
          {resources.map(r => <option key={r.id} value={r.id}>{r.name} ({r.resource_type})</option>)}
        </select>
      </div>

      {/* Allocations Data Table */}
      {loading ? (
        <LoadingIndicator text="Fetching active resource allocations from MySQL..." />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Allocation ID</th>
                <th>Target Event</th>
                <th>Resource Name</th>
                <th>Resource Type</th>
                <th>Allocated Quantity</th>
                <th>Allocation Timestamp</th>
                <th style={{ textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {allocations.length > 0 ? (
                allocations.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono" style={{ color: '#64748b' }}>#{a.id}</td>
                    <td style={{ fontWeight: 600, color: '#93c5fd' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={14} color="#60a5fa" />
                        {a.event_name}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{a.resource_name}</td>
                    <td><span className="badge badge-purple">{a.resource_type}</span></td>
                    <td style={{ fontWeight: 700, fontSize: '0.95rem', color: '#34d399' }}>
                      {a.quantity} unit{a.quantity !== 1 ? 's' : ''}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{formatDate(a.created_at)}</td>
                    <td>
                      <div className="actions-cell" style={{ justifyContent: 'center' }}>
                        <button 
                          className="btn btn-secondary btn-icon-only" 
                          title="Edit Allocated Quantity"
                          onClick={() => handleOpenEdit(a)}
                        >
                          <Edit size={15} color="#60a5fa" />
                        </button>
                        <button 
                          className="btn btn-secondary btn-icon-only" 
                          title="Release / Delete Allocation"
                          onClick={() => setDeletingAlloc(a)}
                        >
                          <Trash2 size={15} color="#f87171" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                    No resource allocations recorded in database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Allocation Modal */}
      <Modal 
        isOpen={isFormModalOpen} 
        onClose={() => setIsFormModalOpen(false)} 
        title={editingAlloc ? `Edit Allocation #${editingAlloc.id}` : 'Allocate Resource to Event'}
        maxWidth="520px"
      >
        <form onSubmit={handleFormSubmit}>
          {formError && <AlertBanner type="danger" message={formError} onClose={() => setFormError(null)} />}

          <div className="form-group">
            <label className="form-label">Select Event *</label>
            <select 
              className="form-select"
              value={formData.event}
              onChange={(e) => setFormData({ ...formData, event: e.target.value })}
              disabled={Boolean(editingAlloc)}
              required
            >
              <option value="">-- Choose Target Event --</option>
              {events.map(ev => (
                <option key={ev.id} value={ev.id}>{ev.name} ({ev.event_type})</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Select Resource *</label>
            <select 
              className="form-select"
              value={formData.resource}
              onChange={(e) => setFormData({ ...formData, resource: e.target.value })}
              disabled={Boolean(editingAlloc)}
              required
            >
              <option value="">-- Choose Resource Inventory --</option>
              {resources.map(r => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.resource_type}) — Avail: {r.available_quantity} / {r.quantity}
                </option>
              ))}
            </select>
            {selectedResInForm && (
              <span className="form-helper" style={{ color: selectedResInForm.available_quantity > 0 ? '#34d399' : '#f87171' }}>
                Currently Available in MySQL: <strong>{selectedResInForm.available_quantity}</strong> of {selectedResInForm.quantity}
              </span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Quantity to Allocate *</label>
            <input 
              type="number" 
              min="1"
              className="form-input" 
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              required
            />
            <span className="form-helper">
              Inventory will be updated atomically within a MySQL transaction.
            </span>
          </div>

          <div className="modal-footer" style={{ margin: '1.5rem -1.5rem -1.5rem', padding: '1rem 1.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setIsFormModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving to MySQL...' : (editingAlloc ? 'Update Allocation' : 'Confirm Allocation')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Allocation Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deletingAlloc)}
        onClose={() => setDeletingAlloc(null)}
        onConfirm={handleDeleteConfirm}
        title="Release Resource Allocation"
        message={`Are you sure you want to release ${deletingAlloc?.quantity}x "${deletingAlloc?.resource_name}" allocated to "${deletingAlloc?.event_name}"? The items will immediately be returned to available inventory.`}
        confirmText="Release Allocation"
        isDanger={false}
      />
    </div>
  );
}
