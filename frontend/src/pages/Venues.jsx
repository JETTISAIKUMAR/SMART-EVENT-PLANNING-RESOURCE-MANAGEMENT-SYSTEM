import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, 
  CheckCircle2, 
  CalendarDays, 
  MapPin, 
  Plus 
} from 'lucide-react';
import { api } from '../api/api';
import StatisticCard from '../components/StatisticCard';
import VenueTable from '../components/VenueTable';
import VenueForm from '../components/VenueForm';
import DatabaseSchema from '../components/DatabaseSchema';
import ConfirmModal from '../components/ConfirmModal';

export default function Venues({ globalSearch = '' }) {
  const [venues, setVenues] = useState([]);
  const [stats, setStats] = useState({
    total_venues: 0,
    available_venues: 0,
    booked_venues: 0,
    total_capacity: 0,
  });
  const [loading, setLoading] = useState(true);
  const [tableSearch, setTableSearch] = useState('');
  
  // Keep table search in sync with topbar global search if provided
  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== null) {
      setTableSearch(globalSearch);
    }
  }, [globalSearch]);

  // Form & Editing state
  const [editingVenue, setEditingVenue] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [alertMessage, setAlertMessage] = useState(null); // { type: 'success' | 'error', text: '' }

  // Deletion modal state
  const [deletingVenue, setDeletingVenue] = useState(null);

  const formRef = useRef(null);

  // Fetch venues and statistics from Django backend & MySQL
  const loadData = async () => {
    try {
      setLoading(true);
      const [venuesRes, statsRes] = await Promise.all([
        api.getVenues(),
        api.getVenueStats().catch(() => null)
      ]);

      setVenues(venuesRes || []);

      if (statsRes) {
        setStats(statsRes);
      } else {
        // Fallback calculation from venues list if stats endpoint wasn't reached
        const vList = venuesRes || [];
        const availCount = vList.filter(v => (v.availability || v.availability_status || '').toLowerCase() === 'available').length;
        const bookedCount = vList.filter(v => (v.availability || v.availability_status || '').toLowerCase() === 'booked').length;
        const capSum = vList.reduce((acc, v) => acc + (Number(v.capacity) || 0), 0);
        setStats({
          total_venues: vList.length,
          available_venues: availCount,
          booked_venues: bookedCount,
          total_capacity: capSum,
        });
      }
    } catch (err) {
      console.error('Failed to load venue data:', err);
      showAlert('error', err.message || 'Failed to connect to MySQL database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showAlert = (type, text) => {
    setAlertMessage({ type, text });
    setTimeout(() => {
      setAlertMessage(null);
    }, 5000);
  };

  // Scroll smoothly to Add/Edit Venue form
  const handleScrollToForm = () => {
    setEditingVenue(null);
    setFormError(null);
    const formSection = document.getElementById('venue-form-section');
    if (formSection) {
      formSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstInput = formSection.querySelector('input[name="name"]');
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 300);
      }
    }
  };

  const handleEditVenue = (venue) => {
    setEditingVenue(venue);
    setFormError(null);
    const formSection = document.getElementById('venue-form-section');
    if (formSection) {
      formSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstInput = formSection.querySelector('input[name="name"]');
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 300);
      }
    }
  };

  const handleCancelForm = () => {
    setEditingVenue(null);
    setFormError(null);
  };

  const handleSaveVenue = async (payload) => {
    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingVenue) {
        await api.updateVenue(editingVenue.id, payload);
        showAlert('success', `Venue "${payload.name}" updated successfully!`);
      } else {
        await api.createVenue(payload);
        showAlert('success', `Venue "${payload.name}" added successfully!`);
      }
      setEditingVenue(null);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save venue. Please verify your inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingVenue) return;
    try {
      await api.deleteVenue(deletingVenue.id);
      showAlert('success', `Venue "${deletingVenue.name}" removed successfully.`);
      setDeletingVenue(null);
      await loadData();
    } catch (err) {
      showAlert('error', err.message || 'Failed to delete venue.');
      setDeletingVenue(null);
    }
  };

  return (
    <div className="venue-management-page">
      {/* Toast Alert Message */}
      {alertMessage && (
        <div className={`toast-notification toast-${alertMessage.type}`}>
          <span>{alertMessage.text}</span>
          <button 
            type="button" 
            className="toast-close"
            onClick={() => setAlertMessage(null)}
          >
            ×
          </button>
        </div>
      )}

      {/* Page Heading & Upper Right "+ Add Venue" Button */}
      <div className="venue-page-header">
        <div className="venue-header-titles">
          <h1 className="venue-main-title">Venue Management</h1>
          <p className="venue-sub-title">Manage event venues and their availability.</p>
        </div>
        <button 
          type="button" 
          className="btn-add-venue-top"
          onClick={handleScrollToForm}
        >
          <Plus size={16} />
          <span>Add Venue</span>
        </button>
      </div>

      {/* 4 Statistics Cards in One Row */}
      <div className="venue-stats-row">
        <StatisticCard
          title="Total Venues"
          value={stats.total_venues}
          icon={Building2}
          iconBgColor="#EFF6FF"
          iconColor="#1677F2"
        />
        <StatisticCard
          title="Available Venues"
          value={stats.available_venues}
          icon={CheckCircle2}
          iconBgColor="#ECFDF5"
          iconColor="#10B981"
        />
        <StatisticCard
          title="Booked Venues"
          value={stats.booked_venues}
          icon={CalendarDays}
          iconBgColor="#FEF2F2"
          iconColor="#EF4444"
        />
        <StatisticCard
          title="Total Capacity"
          value={stats.total_capacity}
          icon={MapPin}
          iconBgColor="#F5F3FF"
          iconColor="#7C3AED"
        />
      </div>

      {/* Venue List Table */}
      <div className="venue-table-section">
        <VenueTable
          venues={venues}
          loading={loading}
          tableSearch={tableSearch}
          onTableSearchChange={setTableSearch}
          onEdit={handleEditVenue}
          onDelete={(v) => setDeletingVenue(v)}
        />
      </div>

      {/* Bottom Row: Add Venue Form on Left, Database Schema on Right */}
      <div className="venue-bottom-grid">
        <div className="bottom-grid-col-form">
          <VenueForm
            editingVenue={editingVenue}
            onSave={handleSaveVenue}
            onCancel={handleCancelForm}
            isSubmitting={isSubmitting}
            formError={formError}
            onClearError={() => setFormError(null)}
          />
        </div>

        <div className="bottom-grid-col-schema">
          <DatabaseSchema />
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingVenue)}
        onClose={() => setDeletingVenue(null)}
        onConfirm={handleDeleteConfirm}
        title="Confirm Venue Deletion"
        message={
          deletingVenue 
            ? `Are you sure you want to delete "${deletingVenue.name}"? If events are currently booked in this venue, deletion will be safely rejected.`
            : ''
        }
        confirmText="Delete Venue"
        isDanger={true}
      />
    </div>
  );
}
