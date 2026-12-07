import React, { useState, useEffect, useMemo } from 'react';
import {
  Cpu,
  Layers,
  Box,
  MapPin,
  Calendar,
  Users,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  RefreshCw,
  Search,
  Filter,
  Sliders,
  Sparkles,
  Check,
  X,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  BarChart2,
  PieChart,
  PlusCircle,
  Plus,
  HelpCircle,
  Wrench,
  ChevronRight
} from 'lucide-react';
import { api, formatApiError } from '../api/api';
import AlertBanner from '../components/AlertBanner';
import LoadingIndicator from '../components/LoadingIndicator';
import Modal from '../components/Modal';
import StatisticCard from '../components/StatisticCard';
import ResourceTable from '../components/ResourceTable';
import ResourceForm from '../components/ResourceForm';
import ResourceUsageTable from '../components/ResourceUsageTable';
import ConfirmModal from '../components/ConfirmModal';

export default function ResourceOptimization({ 
  globalSearch = '', 
  setActiveTab, 
  initialModalOpen = false, 
  onModalClosed 
}) {
  // Main Data States
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Sub-Navigation Tab State: 'optimization' | 'inventory' | 'allocations'
  const [activeSubTab, setActiveSubTab] = useState('optimization');

  // Inventory & Allocation Data States
  const [rawResources, setRawResources] = useState([]);
  const [allocationsList, setAllocationsList] = useState([]);
  const [inventoryStats, setInventoryStats] = useState({
    total_resources: 0,
    available: 0,
    in_use: 0,
    unavailable: 0,
  });
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [showAddResourceModal, setShowAddResourceModal] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [deletingResource, setDeletingResource] = useState(null);
  const [isSubmittingResource, setIsSubmittingResource] = useState(false);
  const [resourceFormError, setResourceFormError] = useState(null);

  // Filters & Selection
  const [selectedEventId, setSelectedEventId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [tableSearch, setTableSearch] = useState(globalSearch || '');

  // Pagination for Master Table
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Quick Allocation Modal State
  const [allocationModalOpen, setAllocationModalOpen] = useState(false);
  const [allocatingResource, setAllocatingResource] = useState(null);
  const [allocationQuantity, setAllocationQuantity] = useState(1);
  const [allocatingLoading, setAllocatingLoading] = useState(false);
  const [allocationError, setAllocationError] = useState(null);

  // Load Data from Backend
  const loadOptimizationData = async (eventId = selectedEventId) => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getResourceOptimization(eventId ? { event_id: eventId } : {});
      setData(res);
      if (res.selected_event_id && !selectedEventId) {
        setSelectedEventId(res.selected_event_id);
      }
    } catch (err) {
      console.error("Failed to load resource optimization data:", err);
      setError(formatApiError(err, 'Failed to fetch resource optimization data from backend.'));
    } finally {
      setLoading(false);
    }
  };

  // Load Inventory Data (for Inventory & Usage tabs)
  const loadInventoryData = async () => {
    try {
      setInventoryLoading(true);
      const [resList, statsData, allocList] = await Promise.all([
        api.getResources(),
        api.getResourceStats().catch(() => null),
        api.getAllocations().catch(() => [])
      ]);
      setRawResources(resList || []);
      setAllocationsList(allocList || []);

      if (statsData) {
        setInventoryStats(statsData);
      } else {
        const rList = resList || [];
        const avail = rList.filter(r => (r.status || '').toLowerCase() === 'available').length;
        const inUse = rList.filter(r => (r.status || '').toLowerCase() === 'in use').length;
        const unavail = rList.filter(r => ['unavailable', 'maintenance', 'under maintenance', 'depleted'].includes((r.status || '').toLowerCase())).length;
        setInventoryStats({
          total_resources: rList.length,
          available: avail,
          in_use: inUse,
          unavailable: unavail,
        });
      }
    } catch (err) {
      console.error("Failed to load inventory resources:", err);
    } finally {
      setInventoryLoading(false);
    }
  };

  const refreshAllData = async () => {
    await Promise.all([
      loadOptimizationData(selectedEventId),
      loadInventoryData()
    ]);
  };

  useEffect(() => {
    loadOptimizationData();
    loadInventoryData();
  }, []);

  // When initialModalOpen is passed from dashboard
  useEffect(() => {
    if (initialModalOpen) {
      setActiveSubTab('inventory');
      setEditingResource(null);
      setResourceFormError(null);
      setShowAddResourceModal(true);
    }
  }, [initialModalOpen]);

  // Inventory CRUD Handlers
  const handleOpenAddResourceModal = () => {
    setEditingResource(null);
    setResourceFormError(null);
    setShowAddResourceModal(true);
  };

  const handleEditResource = (r) => {
    setEditingResource(r);
    setResourceFormError(null);
    setShowAddResourceModal(true);
  };

  const handleSaveResource = async (payload) => {
    setIsSubmittingResource(true);
    setResourceFormError(null);
    try {
      if (editingResource) {
        await api.updateResource(editingResource.id, payload);
        setSuccessMessage(`Resource "${payload.name}" updated successfully!`);
      } else {
        await api.createResource(payload);
        setSuccessMessage(`Resource "${payload.name}" added to inventory successfully!`);
      }
      setShowAddResourceModal(false);
      setEditingResource(null);
      if (onModalClosed) onModalClosed();
      await refreshAllData();
    } catch (err) {
      setResourceFormError(err.message || 'Failed to save resource. Please verify your inputs.');
    } finally {
      setIsSubmittingResource(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingResource) return;
    try {
      await api.deleteResource(deletingResource.id);
      setSuccessMessage(`Resource "${deletingResource.name}" removed successfully.`);
      setDeletingResource(null);
      await refreshAllData();
    } catch (err) {
      setError(err.message || 'Cannot delete resource with active event allocations.');
      setDeletingResource(null);
    }
  };

  // When event dropdown selection changes
  const handleEventChange = (e) => {
    const newId = e.target.value;
    setSelectedEventId(newId);
    loadOptimizationData(newId);
  };

  // Open Quick Allocation Modal
  const handleOpenAllocateModal = (resource, defaultQty = 1) => {
    setAllocatingResource(resource);
    setAllocationQuantity(defaultQty > 0 ? defaultQty : 1);
    setAllocationError(null);
    setAllocationModalOpen(true);
  };

  // Execute Allocation
  const handleConfirmAllocation = async (e) => {
    e.preventDefault();
    if (!selectedEventId) {
      setAllocationError("Please select a target event first.");
      return;
    }
    if (!allocatingResource) return;

    try {
      setAllocatingLoading(true);
      setAllocationError(null);
      const res = await api.allocateOptimizationResource({
        event_id: selectedEventId,
        resource_id: allocatingResource.id || allocatingResource.resource_id,
        quantity: parseInt(allocationQuantity, 10)
      });

      setSuccessMessage(res.message || `Successfully allocated ${allocationQuantity}x '${allocatingResource.name}'.`);
      setAllocationModalOpen(false);
      // Reload data to reflect live inventory update
      await loadOptimizationData(selectedEventId);
    } catch (err) {
      console.error("Allocation failed:", err);
      setAllocationError(formatApiError(err, 'Allocation failed. Requested quantity may exceed inventory.'));
    } finally {
      setAllocatingLoading(false);
    }
  };

  // Extract Key Datasets
  const overview = data?.overview_summary || {};
  const resources = data?.resources || [];
  const unusedResources = data?.unused_resources || [];
  const venues = data?.venues || [];
  const conflicts = data?.conflicts || [];
  const charts = data?.charts || {};
  const eventsList = data?.events_list || [];
  const recommendations = data?.recommendations || null;

  // Filtered Resources Table Data
  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      // Category Filter
      if (categoryFilter !== 'ALL' && r.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      // Status Filter
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'UNUSED' && !r.is_unused) return false;
        if (statusFilter === 'LOW' && r.utilization_status !== 'Low Utilization') return false;
        if (statusFilter === 'MODERATE' && r.utilization_status !== 'Moderate Utilization') return false;
        if (statusFilter === 'HIGH' && r.utilization_status !== 'High Utilization') return false;
        if (statusFilter === 'FULL' && r.utilization_status !== 'Fully Utilized') return false;
      }
      // Search Term
      const term = (tableSearch || globalSearch).toLowerCase().trim();
      if (term) {
        const matchName = r.name.toLowerCase().includes(term);
        const matchCat = r.category.toLowerCase().includes(term);
        const matchStatus = r.utilization_status.toLowerCase().includes(term);
        return matchName || matchCat || matchStatus;
      }
      return true;
    });
  }, [resources, categoryFilter, statusFilter, tableSearch, globalSearch]);

  const totalPages = Math.ceil(filteredResources.length / pageSize) || 1;
  const paginatedResources = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredResources.slice(start, start + pageSize);
  }, [filteredResources, currentPage, pageSize]);

  // Unique Categories for Filter Pills
  const availableCategories = useMemo(() => {
    const set = new Set(resources.map((r) => r.category));
    return ['ALL', ...Array.from(set)];
  }, [resources]);

  if (loading && !data) {
    return (
      <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingIndicator message="Analyzing venue and resource utilization from database..." />
      </div>
    );
  }

  return (
    <div className="resource-optimization-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* 1. Page Header with Title, Context Dropdown & Actions */}
      <div 
        className="optimization-header" 
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          paddingBottom: '0.75rem',
          borderBottom: '1px solid #E2E8F0'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div 
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 3px 8px rgba(30, 27, 75, 0.25)'
            }}
          >
            <Cpu size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Resource Optimization
            </h1>
            <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: '0.15rem' }}>
              Manage resource inventory, analyze equipment & venue utilization, resolve booking conflicts, and optimize event allocations.
            </p>
          </div>
        </div>

        {/* Event Context Selector & Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#FFFFFF', padding: '0.35rem 0.65rem', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
            <Calendar size={15} color="#4338CA" />
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Target Event:</span>
            <select
              value={selectedEventId}
              onChange={handleEventChange}
              style={{
                border: 'none',
                outline: 'none',
                fontSize: '0.825rem',
                fontWeight: 600,
                color: '#0F172A',
                backgroundColor: 'transparent',
                cursor: 'pointer'
              }}
            >
              {eventsList.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.expected_attendees} pax)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleOpenAddResourceModal}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.95rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              backgroundColor: '#1677F2',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(22, 119, 242, 0.25)'
            }}
          >
            <Plus size={15} />
            <span>Add Resource</span>
          </button>

          <button
            onClick={refreshAllData}
            disabled={loading || inventoryLoading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.85rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              backgroundColor: '#FFFFFF',
              color: '#1E293B',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              cursor: (loading || inventoryLoading) ? 'not-allowed' : 'pointer',
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)'
            }}
            title="Refresh live resource metrics"
          >
            <RefreshCw size={14} className={(loading || inventoryLoading) ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Alert Banners */}
      {error && (
        <AlertBanner
          type="error"
          message={error}
          actionLabel="Retry"
          onAction={refreshAllData}
        />
      )}
      {successMessage && (
        <AlertBanner
          type="success"
          message={successMessage}
          onClose={() => setSuccessMessage(null)}
        />
      )}

      {/* Sub-navigation Tabs: Optimization vs Inventory vs Allocations */}
      <div 
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          borderBottom: '2px solid #E2E8F0',
          paddingBottom: '0.25rem',
          marginTop: '-0.25rem'
        }}
      >
        <button
          type="button"
          onClick={() => setActiveSubTab('optimization')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.6rem 1.15rem',
            borderRadius: '8px 8px 0 0',
            fontSize: '0.875rem',
            fontWeight: 700,
            border: 'none',
            borderBottom: activeSubTab === 'optimization' ? '3px solid #4338CA' : '3px solid transparent',
            backgroundColor: activeSubTab === 'optimization' ? '#EEF2FF' : 'transparent',
            color: activeSubTab === 'optimization' ? '#4338CA' : '#64748B',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <Cpu size={16} />
          <span>Optimization & Analytics</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('inventory')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.6rem 1.15rem',
            borderRadius: '8px 8px 0 0',
            fontSize: '0.875rem',
            fontWeight: 700,
            border: 'none',
            borderBottom: activeSubTab === 'inventory' ? '3px solid #1677F2' : '3px solid transparent',
            backgroundColor: activeSubTab === 'inventory' ? '#EFF6FF' : 'transparent',
            color: activeSubTab === 'inventory' ? '#1677F2' : '#64748B',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <Box size={16} />
          <span>Resource Inventory</span>
          <span style={{ fontSize: '0.72rem', backgroundColor: activeSubTab === 'inventory' ? '#DBEAFE' : '#E2E8F0', color: activeSubTab === 'inventory' ? '#1E40AF' : '#475569', padding: '0.1rem 0.45rem', borderRadius: '12px' }}>
            {rawResources.length || overview.total_resources_count || 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('allocations')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.6rem 1.15rem',
            borderRadius: '8px 8px 0 0',
            fontSize: '0.875rem',
            fontWeight: 700,
            border: 'none',
            borderBottom: activeSubTab === 'allocations' ? '3px solid #059669' : '3px solid transparent',
            backgroundColor: activeSubTab === 'allocations' ? '#ECFDF5' : 'transparent',
            color: activeSubTab === 'allocations' ? '#059669' : '#64748B',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
          }}
        >
          <Layers size={16} />
          <span>Event Allocations & Usage</span>
          <span style={{ fontSize: '0.72rem', backgroundColor: activeSubTab === 'allocations' ? '#D1FAE5' : '#E2E8F0', color: activeSubTab === 'allocations' ? '#065F46' : '#475569', padding: '0.1rem 0.45rem', borderRadius: '12px' }}>
            {allocationsList.length || 0}
          </span>
        </button>
      </div>

      {activeSubTab === 'optimization' && (
      <>

      {/* 2. SECTION A – FIVE KEY METRICS OVERVIEW CARDS */}
      <div 
        className="overview-cards-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem'
        }}
      >
        {/* Card 1: Total Resources */}
        <div className="dash-card" style={{ padding: '1.15rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
            <span>Total Inventory</span>
            <Box size={18} color="#4338CA" />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#0F172A', marginTop: '0.4rem' }}>
            {overview.total_physical_units || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
            Across {overview.total_resources_count || 0} unique categories
          </div>
        </div>

        {/* Card 2: Allocated Units */}
        <div className="dash-card" style={{ padding: '1.15rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
            <span>Allocated Units</span>
            <Layers size={18} color="#2563EB" />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#1D4ED8', marginTop: '0.4rem' }}>
            {overview.allocated_units || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
            <strong>{overview.overall_utilization_percentage || 0}%</strong> overall utilization
          </div>
        </div>

        {/* Card 3: Available Resources */}
        <div className="dash-card" style={{ padding: '1.15rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
            <span>Available Inventory</span>
            <CheckCircle2 size={18} color="#059669" />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#047857', marginTop: '0.4rem' }}>
            {overview.available_units || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
            Ready for upcoming bookings
          </div>
        </div>

        {/* Card 4: Unused Resources */}
        <div className="dash-card" style={{ padding: '1.15rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
            <span>Unused Resources</span>
            <Clock size={18} color="#D97706" />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: overview.unused_resources_count > 0 ? '#B45309' : '#059669', marginTop: '0.4rem' }}>
            {overview.unused_resources_count || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
            {overview.unused_resources_count > 0 ? 'Zero active allocations' : 'All resources in active use'}
          </div>
        </div>

        {/* Card 5: Booking Conflicts */}
        <div className="dash-card" style={{ padding: '1.15rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
            <span>Active Conflicts</span>
            <ShieldAlert size={18} color={overview.detected_conflicts_count > 0 ? '#DC2626' : '#10B981'} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: overview.detected_conflicts_count > 0 ? '#DC2626' : '#059669', marginTop: '0.4rem' }}>
            {overview.detected_conflicts_count || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
            {overview.detected_conflicts_count > 0 ? 'Requires organizer resolution' : 'Zero schedule or capacity collisions'}
          </div>
        </div>
      </div>

      {/* 3. SECTION B – THREE ANALYTICS & UTILIZATION CHARTS (NATIVE RESPONSIVE) */}
      <div 
        className="charts-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1rem'
        }}
      >
        {/* Chart 1: Resource Utilization by Category */}
        <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <BarChart2 size={16} color="#4338CA" />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Resource Utilization (%) by Category
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(charts.resource_utilization || []).map((entry, index) => {
              const util = entry.utilization_percentage || 0;
              const barColor = util > 80 ? '#DC2626' : util > 50 ? '#4F46E5' : '#10B981';
              return (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 600, color: '#334155' }}>{entry.category}</span>
                    <span style={{ color: '#64748B' }}>
                      {entry.allocated_quantity} / {entry.total_quantity} units (<strong>{util}%</strong>)
                    </span>
                  </div>
                  <div style={{ height: '10px', width: '100%', backgroundColor: '#F1F5F9', borderRadius: '5px', overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        height: '100%', 
                        width: `${Math.min(util, 100)}%`, 
                        backgroundColor: barColor, 
                        borderRadius: '5px',
                        transition: 'width 0.4s ease'
                      }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Resource Inventory Distribution */}
        <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Box size={16} color="#059669" />
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                Equipment Stock: Allocated vs Available
              </h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.72rem', color: '#64748B' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#3B82F6', display: 'inline-block' }} /> Allocated
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#10B981', display: 'inline-block' }} /> Available
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '210px', overflowY: 'auto' }}>
            {(charts.resource_availability || []).map((entry, index) => {
              const total = entry.total || 1;
              const allocPct = Math.round((entry.allocated / total) * 100);
              const availPct = Math.round((entry.available / total) * 100);
              return (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.785rem' }}>
                    <span style={{ fontWeight: 600, color: '#1E293B' }}>{entry.full_name}</span>
                    <span style={{ color: '#64748B' }}>
                      <span style={{ color: '#2563EB', fontWeight: 600 }}>{entry.allocated} alloc</span> • <span style={{ color: '#059669', fontWeight: 600 }}>{entry.available} avail</span>
                    </span>
                  </div>
                  <div style={{ display: 'flex', height: '8px', width: '100%', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${allocPct}%`, backgroundColor: '#3B82F6' }} title={`Allocated: ${entry.allocated}`} />
                    <div style={{ height: '100%', width: `${availPct}%`, backgroundColor: '#10B981' }} title={`Available: ${entry.available}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 3: Venue Capacity & Bookings */}
        <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <TrendingUp size={16} color="#D97706" />
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Venue Capacity & Booking Rates
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {(charts.venue_utilization || []).map((v, index) => {
              return (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 600, color: '#334155' }}>{v.full_name}</span>
                    <span style={{ color: '#64748B' }}>
                      {v.booked_events} events • <strong>{v.occupancy_rate}%</strong> occupancy
                    </span>
                  </div>
                  <div style={{ height: '10px', width: '100%', backgroundColor: '#F1F5F9', borderRadius: '5px', overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        height: '100%', 
                        width: `${Math.min(v.occupancy_rate, 100)}%`, 
                        backgroundColor: '#F59E0B', 
                        borderRadius: '5px' 
                      }} 
                    />
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                    Max Capacity: {v.capacity} attendees • {v.upcoming_events} upcoming events
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. SECTION E – CONFLICT DETECTION & ALERT CENTER */}
      {conflicts.length > 0 ? (
        <div 
          className="conflict-detection-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFF1F2',
            border: '1.5px solid #FECDD3',
            boxShadow: '0 2px 6px rgba(225, 29, 72, 0.08)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertOctagon size={20} color="#E11D48" />
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#9F1239', margin: 0 }}>
                Booking & Capacity Conflicts Detected ({conflicts.length})
              </h3>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '9999px', backgroundColor: '#FFE4E6', color: '#BE123C' }}>
              Action Required
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {conflicts.map((conf) => (
              <div 
                key={conf.id}
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '8px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #FFE4E6',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem'
                }}
              >
                <div style={{ flex: 1, minWidth: '280px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span 
                      style={{
                        padding: '0.15rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        backgroundColor: conf.severity === 'Critical' ? '#FEE2E2' : '#FEF3C7',
                        color: conf.severity === 'Critical' ? '#B91C1C' : '#B45309'
                      }}
                    >
                      {conf.conflict_type}
                    </span>
                    <strong style={{ fontSize: '0.85rem', color: '#0F172A' }}>
                      {conf.entity_name} ({conf.entity_type})
                    </strong>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#475569', margin: '0.35rem 0 0 0' }}>
                    {conf.description}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.785rem', color: '#64748B' }}>
                  <div>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: '#94A3B8' }}>Event Date</span>
                    <strong>{conf.event_date}</strong>
                  </div>
                  <div>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: '#94A3B8' }}>Demand vs Capacity</span>
                    <strong style={{ color: '#E11D48' }}>{conf.requested_quantity} / {conf.available_quantity}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div 
          style={{
            padding: '1rem 1.25rem',
            borderRadius: '10px',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem'
          }}
        >
          <CheckCircle2 size={18} color="#16A34A" />
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#166534' }}>
            Zero Scheduling Conflicts Detected: All venues and equipment allocations are within safe capacity and non-overlapping schedules.
          </span>
        </div>
      )}

      {/* 5. SECTION F – SMART RESOURCE & VENUE RECOMMENDATION ENGINE */}
      {recommendations && (
        <div 
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            border: '1px solid #E2E8F0',
            backgroundColor: '#FFFFFF',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1.25rem', paddingBottom: '0.85rem', borderBottom: '1px solid #F1F5F9' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles size={18} color="#4F46E5" />
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                  Intelligent Resource Recommendations
                </h3>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '6px', backgroundColor: '#EEF2FF', color: '#4338CA' }}>
                  AI Engine
                </span>
              </div>
              <p style={{ fontSize: '0.825rem', color: '#64748B', marginTop: '0.25rem' }}>
                Optimized matching for <strong>{recommendations.event?.name}</strong> ({recommendations.event?.event_type}, {recommendations.event?.expected_attendees} attendees) scheduled for {recommendations.event?.date_str}.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.8rem', color: '#475569' }}>
              <span><strong>Current Venue:</strong> {recommendations.event?.venue_name}</span>
              <span><strong>Recommended Units:</strong> {recommendations.summary?.total_recommended_resources} items</span>
            </div>
          </div>

          {/* Sub-section 1: Venue Optimization Recommendations */}
          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <MapPin size={15} color="#059669" />
              Venue Capacity & Fit Recommendations
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
              {(recommendations.recommended_venues || []).map((ven) => (
                <div 
                  key={ven.venue_id}
                  style={{
                    padding: '1rem',
                    borderRadius: '8px',
                    border: `1.5px solid ${ven.recommendation_status === 'Recommended' ? '#10B981' : ven.has_conflict ? '#FECDD3' : '#E2E8F0'}`,
                    backgroundColor: ven.recommendation_status === 'Recommended' ? '#F0FDF4' : ven.has_conflict ? '#FFF1F2' : '#FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.65rem'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '0.9rem', color: '#0F172A' }}>{ven.name}</strong>
                      <span 
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.5rem',
                          borderRadius: '4px',
                          backgroundColor: ven.status_badge === 'success' ? '#DCFCE7' : ven.status_badge === 'critical' ? '#FEE2E2' : '#EFF6FF',
                          color: ven.status_badge === 'success' ? '#15803D' : ven.status_badge === 'critical' ? '#B91C1C' : '#1D4ED8'
                        }}
                      >
                        {ven.recommendation_status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.2rem' }}>
                      {ven.location} • Capacity: <strong>{ven.capacity} seats</strong> ({ven.occupancy_percentage}% occupancy)
                    </div>
                    <p style={{ fontSize: '0.785rem', color: '#334155', marginTop: '0.4rem', lineHeight: '1.3' }}>
                      {ven.reason}
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid #E2E8F0' }}>
                    <span style={{ color: '#64748B' }}>Cost: ₹{ven.cost_per_day?.toLocaleString('en-IN')}/day</span>
                    <span style={{ fontWeight: 600, color: '#4338CA' }}>Fit Score: {ven.fit_score}/100</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sub-section 2: Equipment & Resource Recommendations */}
          <div>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Sliders size={15} color="#4338CA" />
              Equipment & Material Allocation Recommendations
            </h4>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.825rem' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569' }}>Resource</th>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569' }}>Category</th>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569' }}>Required</th>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569' }}>Available Stock</th>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569' }}>Recommendation Status</th>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569' }}>Reason</th>
                    <th style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#475569', textAlign: 'center' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(recommendations.recommended_resources || []).slice(0, 10).map((r) => (
                    <tr key={r.resource_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: '#0F172A' }}>{r.name}</td>
                      <td style={{ padding: '0.75rem 0.85rem', color: '#64748B' }}>{r.category}</td>
                      <td style={{ padding: '0.75rem 0.85rem', fontWeight: 700, color: '#4338CA' }}>{r.required_quantity}</td>
                      <td style={{ padding: '0.75rem 0.85rem', fontWeight: 600, color: r.available_for_window >= r.required_quantity ? '#059669' : '#DC2626' }}>
                        {r.available_for_window} / {r.total_quantity}
                      </td>
                      <td style={{ padding: '0.75rem 0.85rem' }}>
                        <span 
                          style={{
                            padding: '0.18rem 0.5rem',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            backgroundColor: r.status_badge === 'success' ? '#DCFCE7' : r.status_badge === 'warning' ? '#FEF3C7' : '#FEE2E2',
                            color: r.status_badge === 'success' ? '#15803D' : r.status_badge === 'warning' ? '#B45309' : '#B91C1C'
                          }}
                        >
                          {r.recommendation_status}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 0.85rem', color: '#475569', fontSize: '0.785rem', maxWidth: '320px' }}>
                        {r.reason}
                      </td>
                      <td style={{ padding: '0.75rem 0.85rem', textAlign: 'center' }}>
                        {r.can_allocate ? (
                          <button
                            onClick={() => handleOpenAllocateModal(r, r.required_quantity)}
                            style={{
                              padding: '0.3rem 0.65rem',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              borderRadius: '6px',
                              backgroundColor: '#EEF2FF',
                              color: '#4338CA',
                              border: '1px solid #C7D2FE',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}
                            title={`Allocate ${r.required_quantity} units to ${recommendations.event?.name}`}
                          >
                            <PlusCircle size={12} />
                            <span>Allocate</span>
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>N/A</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. SECTION C – RESOURCE UTILIZATION & AVAILABILITY MASTER TABLE */}
      <div 
        className="dash-card"
        style={{
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
          backgroundColor: '#FFFFFF',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        {/* Table Search & Filter Header Bar */}
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Resource Inventory Utilization & Availability Directory
            </h3>
            <p style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.15rem' }}>
              Showing {filteredResources.length} tracked equipment resources with real-time stock
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            {/* Search Box */}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', color: '#64748B' }} />
              <input
                type="text"
                placeholder="Search equipment..."
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  padding: '0.45rem 0.75rem 0.45rem 2rem',
                  fontSize: '0.8rem',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  outline: 'none',
                  minWidth: '200px'
                }}
              />
              {tableSearch && (
                <button
                  onClick={() => setTableSearch('')}
                  style={{ position: 'absolute', right: '8px', background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              style={{
                padding: '0.45rem 0.65rem',
                fontSize: '0.8rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A'
              }}
            >
              <option value="ALL">All Utilization</option>
              <option value="LOW">Low Utilization (&lt;40%)</option>
              <option value="MODERATE">Moderate Utilization (40-75%)</option>
              <option value="HIGH">High Utilization (75-99%)</option>
              <option value="FULL">Fully Utilized (100%)</option>
              <option value="UNUSED">Unused Resources (0%)</option>
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div style={{ padding: '0.65rem 1.25rem', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '0.5rem', overflowX: 'auto' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Categories:</span>
          {availableCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setCategoryFilter(cat);
                setCurrentPage(1);
              }}
              style={{
                padding: '0.2rem 0.6rem',
                fontSize: '0.75rem',
                fontWeight: 600,
                borderRadius: '9999px',
                border: '1px solid',
                borderColor: categoryFilter === cat ? '#4338CA' : '#E2E8F0',
                backgroundColor: categoryFilter === cat ? '#4338CA' : '#FFFFFF',
                color: categoryFilter === cat ? '#FFFFFF' : '#475569',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Data Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.825rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #E2E8F0' }}>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Resource Name</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Category</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Total Quantity</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Allocated</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Available</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Utilization %</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Utilization Status</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569', textAlign: 'center' }}>Quick Allocate</th>
              </tr>
            </thead>
            <tbody>
              {paginatedResources.length > 0 ? (
                paginatedResources.map((res) => (
                  <tr key={res.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                      {res.name}
                      {res.is_unused && (
                        <span style={{ marginLeft: '0.4rem', fontSize: '0.68rem', padding: '0.1rem 0.35rem', borderRadius: '4px', backgroundColor: '#F1F5F9', color: '#64748B', fontWeight: 700 }}>
                          Unused
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{res.category}</td>
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: '#0F172A' }}>{res.total_quantity}</td>
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#2563EB' }}>{res.allocated_quantity}</td>
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#059669' }}>{res.available_quantity}</td>
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ height: '7px', width: '60px', backgroundColor: '#E2E8F0', borderRadius: '3px', overflow: 'hidden' }}>
                          <div 
                            style={{ 
                              height: '100%', 
                              width: `${Math.min(res.utilization_percentage, 100)}%`, 
                              backgroundColor: res.status_color || '#3B82F6',
                              borderRadius: '3px' 
                            }} 
                          />
                        </div>
                        <span style={{ fontSize: '0.785rem', fontWeight: 700, color: res.status_color || '#0F172A' }}>
                          {res.utilization_percentage}%
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span 
                        style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '4px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: res.status_bg || '#F1F5F9',
                          color: res.status_color || '#475569'
                        }}
                      >
                        {res.utilization_status}
                      </span>
                    </td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                      <button
                        onClick={() => handleOpenAllocateModal(res, 1)}
                        disabled={res.available_quantity <= 0}
                        style={{
                          padding: '0.3rem 0.65rem',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          borderRadius: '6px',
                          backgroundColor: res.available_quantity > 0 ? '#EFF6FF' : '#F1F5F9',
                          color: res.available_quantity > 0 ? '#1D4ED8' : '#94A3B8',
                          border: `1px solid ${res.available_quantity > 0 ? '#BFDBFE' : '#E2E8F0'}`,
                          cursor: res.available_quantity > 0 ? 'pointer' : 'not-allowed'
                        }}
                      >
                        Allocate
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>
                    No resources match the selected criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div style={{ padding: '0.85rem 1.25rem', backgroundColor: '#F8FAFC', borderTop: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748B' }}>
            <span>Page {currentPage} of {totalPages}</span>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                style={{ padding: '0.25rem 0.65rem', borderRadius: '4px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                style={{ padding: '0.25rem 0.65rem', borderRadius: '4px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 7. SECTION D – UNUSED RESOURCES & SURPLUS INVENTORY SPOTLIGHT */}
      <div 
        className="dash-card"
        style={{
          padding: '1.25rem',
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
          backgroundColor: '#FFFFFF',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={18} color="#D97706" />
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Unused & High-Surplus Equipment ({unusedResources.length})
            </h3>
          </div>
          <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Idle inventory available for cost-effective reallocation
          </span>
        </div>

        {unusedResources.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem' }}>
            {unusedResources.map((unRes) => (
              <div 
                key={unRes.id}
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '8px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <strong style={{ fontSize: '0.875rem', color: '#0F172A' }}>{unRes.name}</strong>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.15rem' }}>
                    {unRes.category} • Total Stock: <strong>{unRes.total_quantity} units</strong>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600, marginTop: '0.2rem' }}>
                    100% Available (0 active allocations)
                  </div>
                </div>

                <button
                  onClick={() => handleOpenAllocateModal(unRes, 1)}
                  style={{
                    padding: '0.35rem 0.65rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderRadius: '6px',
                    backgroundColor: '#FFFFFF',
                    color: '#4338CA',
                    border: '1px solid #C7D2FE',
                    cursor: 'pointer'
                  }}
                >
                  Deploy
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B', fontSize: '0.85rem' }}>
            No completely idle resources found. All active equipment items have live event deployments.
          </div>
        )}
      </div>

      {/* 8. SECTION G – VENUE CAPACITY & BOOKING SCHEDULE AUDIT */}
      <div 
        className="dash-card"
        style={{
          padding: '1.25rem',
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
          backgroundColor: '#FFFFFF',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <MapPin size={18} color="#059669" />
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
            Venue Master Availability & Booking Registry ({venues.length})
          </h3>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
          {venues.map((v) => (
            <div 
              key={v.id}
              style={{
                padding: '1rem',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                backgroundColor: '#F8FAFC',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.95rem', color: '#0F172A' }}>{v.name}</strong>
                <span 
                  style={{
                    padding: '0.15rem 0.5rem',
                    borderRadius: '4px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    backgroundColor: v.availability_status === 'Booked' ? '#FEF3C7' : '#DCFCE7',
                    color: v.availability_status === 'Booked' ? '#B45309' : '#15803D'
                  }}
                >
                  {v.availability_status}
                </span>
              </div>

              <div style={{ fontSize: '0.785rem', color: '#64748B' }}>
                {v.location} • Capacity: <strong>{v.capacity} seats</strong>
              </div>

              <div style={{ fontSize: '0.75rem', color: '#475569', display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Booked Events: <strong>{v.total_events_assigned}</strong></span>
                <span>Occupancy Rate: <strong>{v.occupancy_rate}%</strong></span>
              </div>

              {v.next_booking_date ? (
                <div style={{ fontSize: '0.75rem', padding: '0.4rem 0.6rem', borderRadius: '4px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', color: '#334155' }}>
                  Next Booking: <strong>{v.next_booking_date}</strong> ({v.next_booking_time || 'Full Day'})
                </div>
              ) : (
                <div style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                  No upcoming bookings. Open for new reservations.
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      </>
      )}

      {/* --------------------------------------------------------------- */}
      {/* 2. RESOURCE INVENTORY & EQUIPMENT TAB                           */}
      {/* --------------------------------------------------------------- */}
      {activeSubTab === 'inventory' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
          {/* Inventory Statistics Row */}
          <div className="resource-stats-row">
            <StatisticCard
              title="Total Resources"
              value={inventoryStats.total_resources}
              icon={Box}
              iconBgColor="#EFF6FF"
              iconColor="#1677F2"
            />
            <StatisticCard
              title="Available"
              value={inventoryStats.available}
              icon={CheckCircle2}
              iconBgColor="#ECFDF5"
              iconColor="#10B981"
            />
            <StatisticCard
              title="In Use"
              value={inventoryStats.in_use}
              icon={Users}
              iconBgColor="#FEF2F2"
              iconColor="#EF4444"
            />
            <StatisticCard
              title="Unavailable"
              value={inventoryStats.unavailable}
              icon={Clock}
              iconBgColor="#F5F3FF"
              iconColor="#7C3AED"
            />
          </div>

          {/* Master Resource Table Card */}
          <div className="resource-table-section">
            <ResourceTable
              resources={rawResources}
              loading={inventoryLoading}
              searchTerm={globalSearch}
              onOpenAdd={handleOpenAddResourceModal}
              onEdit={handleEditResource}
              onDelete={(r) => setDeletingResource(r)}
            />
          </div>

          {/* Bottom Grid: Add/Edit Resource Form and Quick Allocations */}
          <div className="resource-bottom-grid">
            <div className="bottom-grid-col-form" id="resource-form-section">
              <ResourceForm
                editingResource={editingResource}
                onSave={handleSaveResource}
                onCancel={() => {
                  setEditingResource(null);
                  setResourceFormError(null);
                }}
                isSubmitting={isSubmittingResource}
                formError={resourceFormError}
                onClearError={() => setResourceFormError(null)}
              />
            </div>
            <div className="bottom-grid-col-usage">
              <ResourceUsageTable
                allocations={allocationsList}
                loading={inventoryLoading}
              />
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------- */}
      {/* 3. EVENT ALLOCATIONS & USAGE TAB                                */}
      {/* --------------------------------------------------------------- */}
      {activeSubTab === 'allocations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', padding: '1rem 1.25rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Active Event Allocations</h2>
              <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.2rem 0 0 0' }}>Real-time breakdown of equipment assigned to scheduled events.</p>
            </div>
            <button
              type="button"
              onClick={handleOpenAddResourceModal}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.85rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#1677F2',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              <Plus size={14} />
              <span>Add Resource</span>
            </button>
          </div>

          <div className="resource-usage-section">
            <ResourceUsageTable
              allocations={allocationsList}
              loading={inventoryLoading}
            />
          </div>
        </div>
      )}

      {/* QUICK ALLOCATION MODAL */}
      <Modal
        isOpen={allocationModalOpen}
        onClose={() => setAllocationModalOpen(false)}
        title={`Allocate Resource: ${allocatingResource?.name || ''}`}
      >
        <form onSubmit={handleConfirmAllocation} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {allocationError && (
            <AlertBanner type="error" message={allocationError} />
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              Target Event
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                fontSize: '0.85rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1'
              }}
              required
            >
              {eventsList.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.expected_attendees} pax - {ev.date_str})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '0.35rem' }}>
              <span style={{ fontWeight: 600, color: '#475569' }}>Allocation Quantity</span>
              <span style={{ color: '#059669', fontWeight: 600 }}>
                {allocatingResource?.available_quantity || 0} units available
              </span>
            </div>
            <input
              type="number"
              min="1"
              max={allocatingResource?.available_quantity || 1}
              value={allocationQuantity}
              onChange={(e) => setAllocationQuantity(e.target.value)}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                fontSize: '0.85rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1'
              }}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setAllocationModalOpen(false)}
              style={{
                padding: '0.55rem 1rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={allocatingLoading}
              style={{
                padding: '0.55rem 1.25rem',
                fontSize: '0.85rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: 'none',
                backgroundColor: '#4338CA',
                color: '#FFFFFF',
                cursor: allocatingLoading ? 'not-allowed' : 'pointer'
              }}
            >
              {allocatingLoading ? 'Allocating...' : 'Confirm Allocation'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal for Add / Edit Resource */}
      <Modal
        isOpen={showAddResourceModal}
        onClose={() => {
          setShowAddResourceModal(false);
          setEditingResource(null);
          setResourceFormError(null);
          if (onModalClosed) onModalClosed();
        }}
        title={editingResource ? `Edit Resource: ${editingResource.name}` : "Add New Resource to Inventory"}
      >
        <ResourceForm
          editingResource={editingResource}
          onSave={handleSaveResource}
          onCancel={() => {
            setShowAddResourceModal(false);
            setEditingResource(null);
            setResourceFormError(null);
            if (onModalClosed) onModalClosed();
          }}
          isSubmitting={isSubmittingResource}
          formError={resourceFormError}
          onClearError={() => setResourceFormError(null)}
        />
      </Modal>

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
