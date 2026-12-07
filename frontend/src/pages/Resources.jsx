import React, { useState, useEffect } from 'react';
import { 
  Box, 
  CheckCircle2, 
  Users, 
  Clock 
} from 'lucide-react';
import { api } from '../api/api';
import StatisticCard from '../components/StatisticCard';
import ResourceTable from '../components/ResourceTable';
import ResourceForm from '../components/ResourceForm';
import ResourceUsageTable from '../components/ResourceUsageTable';
import ConfirmModal from '../components/ConfirmModal';

export default function Resources({ globalSearch = '' }) {
  const [resources, setResources] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [stats, setStats] = useState({
    total_resources: 0,
    available: 0,
    in_use: 0,
    unavailable: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Keep search term synchronized with global Topbar search
  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== null) {
      setSearchTerm(globalSearch);
    }
  }, [globalSearch]);

  // Form & Edit state
  const [editingResource, setEditingResource] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [alertMessage, setAlertMessage] = useState(null); // { type: 'success' | 'error', text: '' }

  // Deletion modal state
  const [deletingResource, setDeletingResource] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [resList, statsData, allocList] = await Promise.all([
        api.getResources(),
        api.getResourceStats().catch(() => null),
        api.getAllocations().catch(() => [])
      ]);

      setResources(resList || []);
      setAllocations(allocList || []);

      if (statsData) {
        setStats(statsData);
      } else {
        // Fallback computation from resources list
        const rList = resList || [];
        const avail = rList.filter(r => (r.status || '').toLowerCase() === 'available').length;
        const inUse = rList.filter(r => (r.status || '').toLowerCase() === 'in use').length;
        const unavail = rList.filter(r => ['unavailable', 'maintenance', 'under maintenance', 'depleted'].includes((r.status || '').toLowerCase())).length;
        setStats({
          total_resources: rList.length,
          available: avail,
          in_use: inUse,
          unavailable: unavail,
        });
      }
    } catch (err) {
      console.error('Failed to load resources:', err);
      showAlert('error', err.message || 'Failed to load resources from MySQL database.');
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

  const handleScrollToForm = () => {
    setEditingResource(null);
    setFormError(null);
    const formSec = document.getElementById('resource-form-section');
    if (formSec) {
      formSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstInput = formSec.querySelector('input[name="name"]');
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 300);
      }
    }
  };

  const handleEditResource = (r) => {
    setEditingResource(r);
    setFormError(null);
    const formSec = document.getElementById('resource-form-section');
    if (formSec) {
      formSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstInput = formSec.querySelector('input[name="name"]');
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 300);
      }
    }
  };

  const handleCancelForm = () => {
    setEditingResource(null);
    setFormError(null);
  };

  const handleSaveResource = async (payload) => {
    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingResource) {
        await api.updateResource(editingResource.id, payload);
        showAlert('success', `Resource "${payload.name}" updated successfully!`);
      } else {
        await api.createResource(payload);
        showAlert('success', `Resource "${payload.name}" added successfully!`);
      }
      setEditingResource(null);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save resource. Please verify your inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingResource) return;
    try {
      await api.deleteResource(deletingResource.id);
      showAlert('success', `Resource "${deletingResource.name}" removed successfully.`);
      setDeletingResource(null);
      await loadData();
    } catch (err) {
      showAlert('error', err.message || 'Cannot delete resource with active allocations.');
      setDeletingResource(null);
    }
  };

  return (
    <div className="resource-management-page">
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

      {/* Page Heading and Subtitle */}
      <div className="resource-page-header">
        <div className="resource-header-titles">
          <h1 className="resource-main-title">Resource Management</h1>
          <p className="resource-sub-title">Manage event resources and their availability.</p>
        </div>
      </div>

      {/* 4 Statistics Cards */}
      <div className="resource-stats-row">
        <StatisticCard
          title="Total Resources"
          value={stats.total_resources}
          icon={Box}
          iconBgColor="#EFF6FF"
          iconColor="#1677F2"
        />
        <StatisticCard
          title="Available"
          value={stats.available}
          icon={CheckCircle2}
          iconBgColor="#ECFDF5"
          iconColor="#10B981"
        />
        <StatisticCard
          title="In Use"
          value={stats.in_use}
          icon={Users}
          iconBgColor="#FEF2F2"
          iconColor="#EF4444"
        />
        <StatisticCard
          title="Unavailable"
          value={stats.unavailable}
          icon={Clock}
          iconBgColor="#F5F3FF"
          iconColor="#7C3AED"
        />
      </div>

      {/* Resource List Table Card */}
      <div className="resource-table-section">
        <ResourceTable
          resources={resources}
          loading={loading}
          searchTerm={searchTerm}
          onOpenAdd={handleScrollToForm}
          onEdit={handleEditResource}
          onDelete={(r) => setDeletingResource(r)}
        />
      </div>

      {/* Bottom Grid: Add New Resource (Left) and Resource Usage (Right) */}
      <div className="resource-bottom-grid">
        <div className="bottom-grid-col-form">
          <ResourceForm
            editingResource={editingResource}
            onSave={handleSaveResource}
            onCancel={handleCancelForm}
            isSubmitting={isSubmitting}
            formError={formError}
            onClearError={() => setFormError(null)}
          />
        </div>

        <div className="bottom-grid-col-usage">
          <ResourceUsageTable
            allocations={allocations}
            loading={loading}
          />
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingResource)}
        onClose={() => setDeletingResource(null)}
        onConfirm={handleDeleteConfirm}
        title="Confirm Resource Deletion"
        message={
          deletingResource
            ? `Are you sure you want to delete "${deletingResource.name}"? If active event allocations exist for this resource, deletion will be safely rejected.`
            : ''
        }
        confirmText="Delete Resource"
        isDanger={true}
      />
    </div>
  );
}
