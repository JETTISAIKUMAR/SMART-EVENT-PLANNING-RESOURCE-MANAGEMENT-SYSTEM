import React, { useState, useEffect } from 'react';
import { 
  Store, 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  AlertTriangle, 
  FileText, 
  Building2, 
  Plus, 
  Search, 
  Download, 
  Printer, 
  Pencil, 
  Trash2, 
  Eye, 
  Calendar, 
  Phone, 
  Mail, 
  MapPin, 
  DollarSign, 
  Check, 
  X, 
  RefreshCw, 
  Bell, 
  Briefcase, 
  FileCheck, 
  FileUp, 
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { api, formatApiError } from '../api/api';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import LoadingIndicator from '../components/LoadingIndicator';
import AlertBanner from '../components/AlertBanner';

export default function Vendors({ initialModalOpen = false, onModalClosed, globalSearch = '', setActiveTab }) {
  // Active page section tab: 'directory' | 'assignments' | 'contracts' | 'notifications'
  const [activeSubTab, setActiveSubTab] = useState('directory');

  // Main Data States
  const [vendors, setVendors] = useState([]);
  const [events, setEvents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Dynamic Statistics from MySQL
  const [stats, setStats] = useState({
    total_vendors: 0,
    active_vendors: 0,
    pending_approvals: 0,
    assigned_vendors: 0,
    active_contracts: 0,
    expiring_contracts: 0
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successBanner, setSuccessBanner] = useState(null);

  // Directory Filters & Search
  const [search, setSearch] = useState(globalSearch || '');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedApprovalStatus, setSelectedApprovalStatus] = useState('');
  const [selectedContractStatus, setSelectedContractStatus] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  // Assignment Filters
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [selectedAssignEvent, setSelectedAssignEvent] = useState('');
  const [selectedAssignStatus, setSelectedAssignStatus] = useState('');

  // Contract Filters
  const [contractSearch, setContractSearch] = useState('');
  const [selectedContractFilterStatus, setSelectedContractFilterStatus] = useState('');
  const [expiringOnlyFilter, setExpiringOnlyFilter] = useState(false);

  // Notification Filter
  const [notificationsUnreadOnly, setNotificationsUnreadOnly] = useState(false);

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(initialModalOpen);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null); // { type: 'vendor'|'assignment'|'contract', item }

  const [selectedVendorForView, setSelectedVendorForView] = useState(null);
  const [selectedContractForRenew, setSelectedContractForRenew] = useState(null);
  const [selectedAssignmentForStatus, setSelectedAssignmentForStatus] = useState(null);
  const [editingVendor, setEditingVendor] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form Registration State
  const initialForm = {
    vendor_name: '',
    company_name: '',
    email: '',
    phone: '',
    address: '',
    service_category: 'Catering',
    service_description: '',
    service_location: '',
    approval_status: 'Approved',
    contract_start_date: '',
    contract_end_date: '',
    contract_amount: '',
    payment_terms: 'Net 30',
    initial_contract_status: 'Active',
    document: null
  };
  const [formData, setFormData] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});

  // Assignment Form State
  const initialAssignForm = {
    vendor: '',
    event: '',
    service_category: 'Catering',
    assignment_date: new Date().toISOString().split('T')[0],
    service_start_date: '',
    service_end_date: '',
    agreed_amount: '',
    assignment_notes: '',
    assignment_status: 'Confirmed'
  };
  const [assignForm, setAssignForm] = useState(initialAssignForm);
  const [assignErrors, setAssignErrors] = useState({});

  // Renewal Form State
  const [renewForm, setRenewForm] = useState({
    contract_start_date: new Date().toISOString().split('T')[0],
    contract_end_date: '',
    contract_amount: '',
    payment_terms: 'Net 30'
  });
  const [renewError, setRenewError] = useState(null);

  // Status Update State
  const [newStatusValue, setNewStatusValue] = useState('Confirmed');

  // Service Categories
  const categoryOptions = [
    'All Categories',
    'Catering',
    'Decoration',
    'Photography',
    'Videography',
    'Sound System',
    'Lighting',
    'Transportation',
    'Event Equipment',
    'Security Services',
    'Entertainment',
    'Other'
  ];

  const modalCategoryChoices = [
    'Catering',
    'Decoration',
    'Photography',
    'Videography',
    'Sound System',
    'Lighting',
    'Transportation',
    'Event Equipment',
    'Security Services',
    'Entertainment',
    'Other'
  ];

  // Sync global search
  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== null) {
      setSearch(globalSearch);
    }
  }, [globalSearch]);

  // Initial Data Load
  const fetchAllData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [vendorsRes, statsRes, eventsRes, assignmentsRes, contractsRes, notificationsRes] = await Promise.all([
        api.getVendors().catch(() => []),
        api.getVendorStats().catch(() => ({})),
        api.getEvents().catch(() => []),
        api.getVendorAssignments().catch(() => []),
        api.getVendorContracts().catch(() => []),
        api.getVendorNotifications().catch(() => [])
      ]);

      setVendors(Array.isArray(vendorsRes) ? vendorsRes : []);
      setEvents(Array.isArray(eventsRes) ? eventsRes : []);
      setAssignments(Array.isArray(assignmentsRes) ? assignmentsRes : []);
      setContracts(Array.isArray(contractsRes) ? contractsRes : []);
      setNotifications(Array.isArray(notificationsRes) ? notificationsRes : []);

      if (statsRes && typeof statsRes === 'object') {
        setStats({
          total_vendors: statsRes.total_vendors || vendorsRes.length || 0,
          active_vendors: statsRes.active_vendors || 0,
          pending_approvals: statsRes.pending_approvals || 0,
          assigned_vendors: statsRes.assigned_vendors || 0,
          active_contracts: statsRes.active_contracts || 0,
          expiring_contracts: statsRes.expiring_contracts || 0
        });
      }
    } catch (err) {
      setError(formatApiError(err, 'Failed to load vendor management data from MySQL database.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Quick Notification Unread Count
  const unreadCount = notifications.filter(n => !n.is_read).length;

  // Filtered Vendors for Directory Table
  const filteredVendors = vendors.filter(vd => {
    const q = search.toLowerCase().trim();
    const matchSearch = !q || (
      (vd.company_name && vd.company_name.toLowerCase().includes(q)) ||
      (vd.vendor_name && vd.vendor_name.toLowerCase().includes(q)) ||
      (vd.name && vd.name.toLowerCase().includes(q)) ||
      (vd.email && vd.email.toLowerCase().includes(q)) ||
      (vd.phone && vd.phone.toLowerCase().includes(q)) ||
      (vd.code && vd.code.toLowerCase().includes(q))
    );

    const matchCategory = !selectedCategory || selectedCategory === 'All Categories' ||
      (vd.service_category && vd.service_category.toLowerCase() === selectedCategory.toLowerCase()) ||
      (vd.service_type && vd.service_type.toLowerCase() === selectedCategory.toLowerCase());

    const matchApproval = !selectedApprovalStatus || selectedApprovalStatus === 'All Statuses' ||
      (vd.approval_status && vd.approval_status.toLowerCase() === selectedApprovalStatus.toLowerCase());

    const matchContract = !selectedContractStatus || selectedContractStatus === 'All Contract Statuses' ||
      (vd.contract_status && vd.contract_status.toLowerCase() === selectedContractStatus.toLowerCase());

    return matchSearch && matchCategory && matchApproval && matchContract;
  });

  // Filtered Assignments
  const filteredAssignments = assignments.filter(as => {
    const q = assignmentSearch.toLowerCase().trim();
    const matchSearch = !q || (
      (as.vendor_name && as.vendor_name.toLowerCase().includes(q)) ||
      (as.company_name && as.company_name.toLowerCase().includes(q)) ||
      (as.event_name && as.event_name.toLowerCase().includes(q)) ||
      (as.service_category && as.service_category.toLowerCase().includes(q))
    );
    const matchEvent = !selectedAssignEvent || String(as.event) === String(selectedAssignEvent);
    const matchStatus = !selectedAssignStatus || as.assignment_status.toLowerCase() === selectedAssignStatus.toLowerCase();
    return matchSearch && matchEvent && matchStatus;
  });

  // Filtered Contracts
  const filteredContracts = contracts.filter(c => {
    const q = contractSearch.toLowerCase().trim();
    const matchSearch = !q || (
      (c.vendor_name && c.vendor_name.toLowerCase().includes(q)) ||
      (c.company_name && c.company_name.toLowerCase().includes(q))
    );
    const matchStatus = !selectedContractFilterStatus || c.contract_status.toLowerCase() === selectedContractFilterStatus.toLowerCase();
    const matchExpiring = !expiringOnlyFilter || c.is_expiring_soon;
    return matchSearch && matchStatus && matchExpiring;
  });

  // Filtered Notifications
  const filteredNotifications = notifications.filter(n => {
    if (notificationsUnreadOnly) return !n.is_read;
    return true;
  });

  // Pagination for Directory
  const totalPages = Math.ceil(filteredVendors.length / pageSize) || 1;
  const paginatedVendors = filteredVendors.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // ---------------------------------------------------------------------------
  // Handlers: Vendor Registration / Edit
  // ---------------------------------------------------------------------------
  const handleOpenRegisterModal = () => {
    setEditingVendor(null);
    setFormData(initialForm);
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (vendor) => {
    setEditingVendor(vendor);
    setFormData({
      vendor_name: vendor.vendor_name || vendor.contact_person || vendor.name || '',
      company_name: vendor.company_name || vendor.name || '',
      email: vendor.email || '',
      phone: vendor.phone || '',
      address: vendor.address || '',
      service_category: vendor.service_category || vendor.service_type || 'Catering',
      service_description: vendor.service_description || '',
      service_location: vendor.service_location || '',
      approval_status: vendor.approval_status || 'Approved',
      contract_start_date: vendor.active_contract?.contract_start_date || '',
      contract_end_date: vendor.active_contract?.contract_end_date || '',
      contract_amount: vendor.active_contract?.contract_amount || '',
      payment_terms: vendor.active_contract?.payment_terms || 'Net 30',
      initial_contract_status: vendor.active_contract?.contract_status || 'Active',
      document: null
    });
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const validateVendorForm = () => {
    const errors = {};
    if (!formData.vendor_name.trim()) errors.vendor_name = 'Vendor name is required.';
    if (!formData.company_name.trim()) errors.company_name = 'Company name is required.';
    if (!formData.email.trim()) {
      errors.email = 'A valid email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address format.';
    }
    const cleanPhone = (formData.phone || '').replace(/[\s\-\(\)\+]/g, '');
    if (!formData.phone.trim()) {
      errors.phone = 'Phone number is required.';
    } else if (cleanPhone.length < 7) {
      errors.phone = 'Please enter a valid phone number (minimum 7 digits).';
    }
    if (!formData.service_category) errors.service_category = 'Service category is required.';

    // Validate contract dates if provided
    if (formData.contract_start_date && formData.contract_end_date) {
      if (new Date(formData.contract_end_date) < new Date(formData.contract_start_date)) {
        errors.contract_end_date = 'Contract end date must not be earlier than contract start date.';
      }
    }
    if (formData.contract_amount && Number(formData.contract_amount) < 0) {
      errors.contract_amount = 'Contract amount cannot be negative.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveVendor = async (e) => {
    e.preventDefault();
    if (!validateVendorForm()) return;

    setIsSubmitting(true);
    setFormErrors({});

    try {
      // Build FormData payload for file upload support
      const dataPayload = new FormData();
      dataPayload.append('vendor_name', formData.vendor_name.trim());
      dataPayload.append('company_name', formData.company_name.trim());
      dataPayload.append('email', formData.email.trim().toLowerCase());
      dataPayload.append('phone', formData.phone.trim());
      dataPayload.append('address', formData.address.trim());
      dataPayload.append('service_category', formData.service_category);
      dataPayload.append('service_description', formData.service_description.trim());
      dataPayload.append('service_location', formData.service_location.trim());
      dataPayload.append('approval_status', formData.approval_status);

      if (formData.contract_start_date) dataPayload.append('contract_start_date', formData.contract_start_date);
      if (formData.contract_end_date) dataPayload.append('contract_end_date', formData.contract_end_date);
      if (formData.contract_amount) dataPayload.append('contract_amount', formData.contract_amount);
      if (formData.payment_terms) dataPayload.append('payment_terms', formData.payment_terms);
      if (formData.initial_contract_status) dataPayload.append('initial_contract_status', formData.initial_contract_status);
      if (formData.document instanceof File) dataPayload.append('document', formData.document);

      if (editingVendor) {
        await api.updateVendor(editingVendor.id, dataPayload);
        setSuccessBanner(`Vendor "${formData.company_name}" updated successfully!`);
      } else {
        await api.createVendor(dataPayload);
        setSuccessBanner('Vendor registered successfully!');
      }

      setIsFormModalOpen(false);
      if (onModalClosed) onModalClosed();
      await fetchAllData();
    } catch (err) {
      setFormErrors({ submit: formatApiError(err, 'Failed to save vendor. Please check all fields.') });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: Vendor Approval / Rejection
  // ---------------------------------------------------------------------------
  const handleApproveVendor = async (vendor) => {
    try {
      await api.approveVendor(vendor.id);
      setSuccessBanner(`Vendor "${vendor.company_name}" approved successfully! You can now assign this vendor to events.`);
      await fetchAllData();
    } catch (err) {
      setError(formatApiError(err, 'Failed to approve vendor.'));
    }
  };

  const handleRejectVendor = async (vendor) => {
    try {
      await api.rejectVendor(vendor.id);
      setSuccessBanner(`Vendor "${vendor.company_name}" status set to Rejected.`);
      await fetchAllData();
    } catch (err) {
      setError(formatApiError(err, 'Failed to reject vendor.'));
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: Assign Vendor to Event
  // ---------------------------------------------------------------------------
  const handleOpenAssignModal = (preselectedVendor = null) => {
    // Only approved vendors can be assigned
    const approvedList = vendors.filter(v => v.approval_status === 'Approved');
    const defaultVendor = preselectedVendor ? preselectedVendor : (approvedList[0] || null);
    const defaultEvent = events[0] || null;

    setAssignForm({
      vendor: defaultVendor ? defaultVendor.id : '',
      event: defaultEvent ? defaultEvent.id : '',
      service_category: defaultVendor ? (defaultVendor.service_category || 'Catering') : 'Catering',
      assignment_date: new Date().toISOString().split('T')[0],
      service_start_date: defaultEvent ? defaultEvent.start_at?.split('T')[0] : '',
      service_end_date: defaultEvent ? defaultEvent.end_at?.split('T')[0] : '',
      agreed_amount: defaultVendor?.active_contract?.contract_amount || '5000.00',
      assignment_notes: '',
      assignment_status: 'Confirmed'
    });
    setAssignErrors({});
    setIsAssignModalOpen(true);
  };

  const validateAssignForm = () => {
    const errors = {};
    if (!assignForm.vendor) errors.vendor = 'Please select an approved vendor.';
    if (!assignForm.event) errors.event = 'Please select an existing event.';
    if (!assignForm.service_category) errors.service_category = 'Service category is required.';
    if (!assignForm.service_start_date) errors.service_start_date = 'Service start date is required.';
    if (!assignForm.service_end_date) errors.service_end_date = 'Service end date is required.';
    if (assignForm.service_start_date && assignForm.service_end_date) {
      if (new Date(assignForm.service_end_date) < new Date(assignForm.service_start_date)) {
        errors.service_end_date = 'Service end date cannot be earlier than start date.';
      }
    }
    if (assignForm.agreed_amount && Number(assignForm.agreed_amount) < 0) {
      errors.agreed_amount = 'Agreed amount cannot be negative.';
    }

    setAssignErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    if (!validateAssignForm()) return;

    setIsSubmitting(true);
    setAssignErrors({});

    try {
      await api.createVendorAssignment(assignForm);
      setSuccessBanner('Vendor successfully assigned to the event.');
      setIsAssignModalOpen(false);
      await fetchAllData();
      setActiveSubTab('assignments');
    } catch (err) {
      setAssignErrors({ submit: formatApiError(err, 'Failed to assign vendor to event.') });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: Update Assignment Status
  // ---------------------------------------------------------------------------
  const handleOpenStatusModal = (assignment) => {
    setSelectedAssignmentForStatus(assignment);
    setNewStatusValue(assignment.assignment_status || 'Confirmed');
    setIsStatusModalOpen(true);
  };

  const handleSaveStatusUpdate = async () => {
    if (!selectedAssignmentForStatus) return;
    setIsSubmitting(true);
    try {
      await api.updateVendorAssignmentStatus(selectedAssignmentForStatus.id, newStatusValue);
      setSuccessBanner(`Assignment status updated to ${newStatusValue}.`);
      setIsStatusModalOpen(false);
      await fetchAllData();
    } catch (err) {
      setError(formatApiError(err, 'Failed to update assignment status.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelAssignment = async (assignment) => {
    try {
      await api.cancelVendorAssignment(assignment.id);
      setSuccessBanner(`Assignment for ${assignment.event_name} cancelled.`);
      await fetchAllData();
    } catch (err) {
      setError(formatApiError(err, 'Failed to cancel assignment.'));
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: Contract Renewal
  // ---------------------------------------------------------------------------
  const handleOpenRenewModal = (contract) => {
    setSelectedContractForRenew(contract);
    const today = new Date().toISOString().split('T')[0];
    const sixMonthsLater = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    setRenewForm({
      contract_start_date: today,
      contract_end_date: sixMonthsLater,
      contract_amount: contract.contract_amount || '10000.00',
      payment_terms: contract.payment_terms || 'Net 30'
    });
    setRenewError(null);
    setIsRenewModalOpen(true);
  };

  const handleSaveRenewal = async (e) => {
    e.preventDefault();
    if (!selectedContractForRenew) return;
    if (!renewForm.contract_end_date) {
      setRenewError('Please specify contract end date.');
      return;
    }

    setIsSubmitting(true);
    setRenewError(null);
    try {
      await api.renewVendorContract(selectedContractForRenew.id, renewForm);
      setSuccessBanner('Vendor contract renewed successfully!');
      setIsRenewModalOpen(false);
      await fetchAllData();
    } catch (err) {
      setRenewError(formatApiError(err, 'Failed to renew contract.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: In-App Notifications
  // ---------------------------------------------------------------------------
  const handleMarkNotificationRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) {
      console.error('Failed to mark read', err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setSuccessBanner('All notifications marked as read.');
    } catch (err) {
      setError(formatApiError(err, 'Failed to mark all as read.'));
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: Deletion
  // ---------------------------------------------------------------------------
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setIsSubmitting(true);
    try {
      if (deletingItem.type === 'vendor') {
        await api.deleteVendor(deletingItem.item.id);
        setSuccessBanner(`Vendor "${deletingItem.item.company_name}" deleted successfully.`);
      } else if (deletingItem.type === 'assignment') {
        await api.deleteVendorAssignment(deletingItem.item.id);
        setSuccessBanner('Assignment removed successfully.');
      } else if (deletingItem.type === 'contract') {
        await api.deleteVendorContract(deletingItem.item.id);
        setSuccessBanner('Contract deleted successfully.');
      }
      setDeletingItem(null);
      await fetchAllData();
    } catch (err) {
      setError(formatApiError(err, 'Failed to delete record.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers: Print Report & Export CSV
  // ---------------------------------------------------------------------------
  const handlePrintDirectory = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const exportUrl = api.getVendorExportUrl({
      search,
      service_category: selectedCategory,
      approval_status: selectedApprovalStatus,
      contract_status: selectedContractStatus
    });
    window.open(exportUrl, '_blank');
  };

  // Approved vendors count for assignment modal
  const approvedVendorsList = vendors.filter(v => v.approval_status === 'Approved');

  return (
    <div className="page-container vendor-container">
      {/* 1. Header Section */}
      <div className="page-header vendor-page-header">
        <div className="page-header-title-area">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              backgroundColor: '#EFF6FF',
              color: '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Store size={24} />
            </div>
            <div>
              <h1 className="page-title" style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                Vendor Management
              </h1>
              <p className="page-subtitle" style={{ fontSize: '0.88rem', color: '#64748B', marginTop: '0.2rem' }}>
                Manage vendor registrations, service categories, contracts, and event assignments in one place.
              </p>
            </div>
          </div>
        </div>

        <div className="page-header-actions vendor-header-actions" style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* In-App Notifications Button */}
          <button
            className="btn-vendor-export-action"
            style={{ position: 'relative' }}
            onClick={() => setActiveSubTab('notifications')}
            title="In-App Vendor Notifications"
          >
            <Bell size={16} />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute',
                top: '-4px',
                right: '-4px',
                backgroundColor: '#EF4444',
                color: '#FFFFFF',
                borderRadius: '9999px',
                padding: '2px 6px',
                fontSize: '0.7rem',
                fontWeight: 800
              }}>
                {unreadCount}
              </span>
            )}
          </button>

          {/* Export CSV */}
          <button className="btn-vendor-export-action" onClick={handleExportCsv} title="Export filtered vendor directory">
            <Download size={16} />
            <span>Export CSV</span>
          </button>

          {/* Print Report */}
          <button className="btn-vendor-export-action" onClick={handlePrintDirectory} title="Print vendor directory report">
            <Printer size={16} />
            <span>Print Report</span>
          </button>

          {/* Assign to Event */}
          <button 
            className="btn-vendor-export-action" 
            style={{ borderColor: '#93C5FD', color: '#1D4ED8', backgroundColor: '#EFF6FF' }}
            onClick={() => handleOpenAssignModal()}
          >
            <Briefcase size={16} />
            <span>Assign to Event</span>
          </button>

          {/* Register Vendor Button */}
          <button className="btn-primary" onClick={handleOpenRegisterModal}>
            <Plus size={17} />
            <span>Register Vendor</span>
          </button>
        </div>
      </div>

      {/* Alert Banners */}
      {error && <AlertBanner type="danger" message={error} onClose={() => setError(null)} />}
      {successBanner && <AlertBanner type="success" message={successBanner} onClose={() => setSuccessBanner(null)} />}

      {/* Expiring Contracts Warning Banner */}
      {stats.expiring_contracts > 0 && (
        <div className="vendor-expiry-alert-banner">
          <div className="vendor-expiry-alert-left">
            <AlertTriangle size={20} color="#D97706" />
            <span>
              Contract Expiry Alert: <strong>{stats.expiring_contracts}</strong> vendor contract(s) are approaching their expiry date within 30 days.
            </span>
          </div>
          <button 
            className="btn-expiry-alert-action"
            onClick={() => {
              setActiveSubTab('contracts');
              setExpiringOnlyFilter(true);
            }}
          >
            Review Renewals
          </button>
        </div>
      )}

      {/* 2. Summary Statistics Cards (6 Cards in responsive grid) */}
      <div className="vendor-stats-grid">
        {/* Card 1: Total Vendors */}
        <div className="vendor-stat-box" id="vendor-stat-total">
          <div className="vendor-stat-icon-circle" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
            <Store size={22} strokeWidth={2.2} />
          </div>
          <div className="vendor-stat-text-block">
            <span className="vendor-stat-label-text">TOTAL VENDORS</span>
            <span className="vendor-stat-number-text">{stats.total_vendors}</span>
          </div>
        </div>

        {/* Card 2: Active Vendors */}
        <div className="vendor-stat-box" id="vendor-stat-active">
          <div className="vendor-stat-icon-circle" style={{ backgroundColor: '#ECFDF5', color: '#10B981' }}>
            <CheckCircle2 size={22} strokeWidth={2.2} />
          </div>
          <div className="vendor-stat-text-block">
            <span className="vendor-stat-label-text">ACTIVE VENDORS</span>
            <span className="vendor-stat-number-text">{stats.active_vendors}</span>
          </div>
        </div>

        {/* Card 3: Pending Approvals */}
        <div className="vendor-stat-box" id="vendor-stat-pending">
          <div className="vendor-stat-icon-circle" style={{ backgroundColor: '#FFF7ED', color: '#F59E0B' }}>
            <Clock size={22} strokeWidth={2.2} />
          </div>
          <div className="vendor-stat-text-block">
            <span className="vendor-stat-label-text">PENDING APPROVALS</span>
            <span className="vendor-stat-number-text">{stats.pending_approvals}</span>
          </div>
        </div>

        {/* Card 4: Assigned Vendors */}
        <div className="vendor-stat-box" id="vendor-stat-assigned">
          <div className="vendor-stat-icon-circle" style={{ backgroundColor: '#F5F3FF', color: '#7C3AED' }}>
            <Building2 size={22} strokeWidth={2.2} />
          </div>
          <div className="vendor-stat-text-block">
            <span className="vendor-stat-label-text">ASSIGNED VENDORS</span>
            <span className="vendor-stat-number-text">{stats.assigned_vendors}</span>
          </div>
        </div>

        {/* Card 5: Active Contracts */}
        <div className="vendor-stat-box" id="vendor-stat-contracts">
          <div className="vendor-stat-icon-circle" style={{ backgroundColor: '#F0FDF4', color: '#16A34A' }}>
            <FileText size={22} strokeWidth={2.2} />
          </div>
          <div className="vendor-stat-text-block">
            <span className="vendor-stat-label-text">ACTIVE CONTRACTS</span>
            <span className="vendor-stat-number-text">{stats.active_contracts}</span>
          </div>
        </div>

        {/* Card 6: Expiring Contracts */}
        <div className="vendor-stat-box" id="vendor-stat-expiring">
          <div className="vendor-stat-icon-circle" style={{ backgroundColor: '#FEF2F2', color: '#DC2626' }}>
            <AlertTriangle size={22} strokeWidth={2.2} />
          </div>
          <div className="vendor-stat-text-block">
            <span className="vendor-stat-label-text">EXPIRING CONTRACTS</span>
            <span className="vendor-stat-number-text">{stats.expiring_contracts}</span>
          </div>
        </div>
      </div>

      {/* 3. Section Navigation Tabs */}
      <div className="vendor-tabs-bar">
        <button
          className={`vendor-tab-btn ${activeSubTab === 'directory' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('directory')}
        >
          <Store size={16} />
          <span>Vendor Directory & Registrations</span>
          <span className="vendor-tab-badge">{vendors.length}</span>
        </button>

        <button
          className={`vendor-tab-btn ${activeSubTab === 'assignments' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('assignments')}
        >
          <Briefcase size={16} />
          <span>Vendor Event Assignments</span>
          <span className="vendor-tab-badge">{assignments.length}</span>
        </button>

        <button
          className={`vendor-tab-btn ${activeSubTab === 'contracts' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('contracts')}
        >
          <FileCheck size={16} />
          <span>Vendor Contract Management</span>
          <span className="vendor-tab-badge">{contracts.length}</span>
        </button>

        <button
          className={`vendor-tab-btn ${activeSubTab === 'notifications' ? 'active' : ''}`}
          onClick={() => setActiveSubTab('notifications')}
        >
          <Bell size={16} />
          <span>Vendor Communication & Notifications</span>
          {unreadCount > 0 && <span className="vendor-tab-badge vendor-tab-badge-alert">{unreadCount} new</span>}
        </button>
      </div>

      {/* =========================================================================
          TAB 1: VENDOR DIRECTORY & REGISTRATIONS
          ========================================================================= */}
      {activeSubTab === 'directory' && (
        <div className="vendor-directory-card">
          {/* Toolbar & Filters */}
          <div className="vendor-directory-toolbar">
            <div className="vendor-directory-title-area">
              <span className="vendor-dir-title">Registered Vendors</span>
              <span className="vendor-dir-sep">|</span>
              <span className="vendor-dir-count">{filteredVendors.length} matching</span>
            </div>

            <div className="vendor-dir-controls">
              {/* Search input */}
              <div className="vendor-search-container">
                <Search size={15} className="vendor-search-icon-inside" />
                <input
                  type="text"
                  className="vendor-search-input-field"
                  placeholder="Search by vendor, company, email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              {/* Category Dropdown */}
              <select
                className="vendor-select-dropdown"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
              >
                {categoryOptions.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              {/* Approval Status Dropdown */}
              <select
                className="vendor-select-dropdown"
                value={selectedApprovalStatus}
                onChange={(e) => {
                  setSelectedApprovalStatus(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="">All Approval Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>

              {/* Contract Status Dropdown */}
              <select
                className="vendor-select-dropdown"
                value={selectedContractStatus}
                onChange={(e) => {
                  setSelectedContractStatus(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="">All Contract Statuses</option>
                <option value="Active">Active Contract</option>
                <option value="Pending">Pending Contract</option>
                <option value="Expired">Expired Contract</option>
                <option value="Terminated">Terminated</option>
                <option value="Draft">Draft</option>
              </select>

              <button
                className="btn-vendor-export-action"
                onClick={fetchAllData}
                title="Refresh database"
              >
                <RefreshCw size={14} className={loading ? 'spin' : ''} />
              </button>
            </div>
          </div>

          {/* Vendors Table */}
          <div className="vendor-table-container">
            {loading ? (
              <div style={{ padding: '3rem', textAlign: 'center' }}>
                <LoadingIndicator text="Loading vendors from MySQL database..." />
              </div>
            ) : paginatedVendors.length > 0 ? (
              <table className="vendor-data-table">
                <thead>
                  <tr>
                    <th>Vendor ID</th>
                    <th>Vendor Name</th>
                    <th>Company Name</th>
                    <th>Contact Email</th>
                    <th>Phone Number</th>
                    <th>Service Category</th>
                    <th>Approval Status</th>
                    <th>Contract Status</th>
                    <th>Assigned Events</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedVendors.map((vd) => {
                    const isApproved = vd.approval_status === 'Approved';
                    const isPending = vd.approval_status === 'Pending';
                    const isRejected = vd.approval_status === 'Rejected';

                    const contractStatus = vd.contract_status || 'No Contract';
                    const isContractActive = contractStatus === 'Active';
                    const isContractExpired = contractStatus === 'Expired';
                    const isContractPending = contractStatus === 'Pending';

                    return (
                      <tr key={vd.id}>
                        {/* 1. Vendor ID */}
                        <td className="cell-vendor-id" style={{ fontWeight: 700, color: '#3B82F6' }}>
                          {vd.code || `#${String(vd.id).padStart(3, '0')}`}
                        </td>

                        {/* 2. Vendor Name */}
                        <td style={{ fontWeight: 600, color: '#1E293B' }}>
                          {vd.vendor_name || vd.contact_person || vd.name || '—'}
                        </td>

                        {/* 3. Company Name */}
                        <td className="cell-company-name" style={{ fontWeight: 700, color: '#0F172A' }}>
                          {vd.company_name || vd.name || '—'}
                        </td>

                        {/* 4. Contact Email */}
                        <td style={{ fontSize: '0.84rem', color: '#475569' }}>
                          {vd.email ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Mail size={13} color="#64748B" />
                              <a href={`mailto:${vd.email}`} style={{ color: '#2563EB', textDecoration: 'none' }}>
                                {vd.email}
                              </a>
                            </span>
                          ) : '—'}
                        </td>

                        {/* 5. Phone Number */}
                        <td style={{ fontSize: '0.84rem', color: '#475569' }}>
                          {vd.phone ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <Phone size={13} color="#64748B" />
                              <span>{vd.phone}</span>
                            </span>
                          ) : '—'}
                        </td>

                        {/* 6. Service Category */}
                        <td>
                          <span className="vendor-category-badge" style={{ backgroundColor: '#F1F5F9', color: '#334155', border: '1px solid #E2E8F0' }}>
                            {vd.service_category || vd.service_type || 'General'}
                          </span>
                        </td>

                        {/* 7. Approval Status */}
                        <td>
                          {isApproved && (
                            <span className="badge-status badge-approved">
                              <CheckCircle2 size={12} />
                              <span>Approved</span>
                            </span>
                          )}
                          {isPending && (
                            <span className="badge-status badge-pending">
                              <Clock size={12} />
                              <span>Pending</span>
                            </span>
                          )}
                          {isRejected && (
                            <span className="badge-status badge-rejected">
                              <X size={12} />
                              <span>Rejected</span>
                            </span>
                          )}
                          {!isApproved && !isPending && !isRejected && (
                            <span className="badge-status badge-contract-draft">
                              {vd.approval_status || 'Pending'}
                            </span>
                          )}
                        </td>

                        {/* 8. Contract Status */}
                        <td>
                          {isContractActive && (
                            <span className="badge-status badge-contract-active">
                              <CheckCircle2 size={12} />
                              <span>Active</span>
                            </span>
                          )}
                          {isContractExpired && (
                            <span className="badge-status badge-contract-expired">
                              <AlertCircle size={12} />
                              <span>Expired</span>
                            </span>
                          )}
                          {isContractPending && (
                            <span className="badge-status badge-pending">
                              <Clock size={12} />
                              <span>Pending</span>
                            </span>
                          )}
                          {contractStatus === 'Terminated' && (
                            <span className="badge-status badge-contract-terminated">
                              <span>Terminated</span>
                            </span>
                          )}
                          {contractStatus === 'Draft' && (
                            <span className="badge-status badge-contract-draft">
                              <span>Draft</span>
                            </span>
                          )}
                          {contractStatus === 'No Contract' && (
                            <span className="badge-status badge-contract-none">
                              <span>No Contract</span>
                            </span>
                          )}
                        </td>

                        {/* 9. Assigned Events */}
                        <td>
                          {vd.assigned_events_count > 0 ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                              <span style={{
                                backgroundColor: '#EFF6FF',
                                color: '#1D4ED8',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                fontSize: '0.75rem',
                                fontWeight: 700
                              }}>
                                {vd.assigned_events_count} Event{vd.assigned_events_count > 1 ? 's' : ''}
                              </span>
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>Unassigned</span>
                          )}
                        </td>

                        {/* 10. Actions */}
                        <td>
                          <div className="vendor-action-group" style={{ justifyContent: 'center' }}>
                            {/* View Details */}
                            <button
                              className="btn-vendor-action-square"
                              style={{ backgroundColor: '#64748B' }}
                              onClick={() => {
                                setSelectedVendorForView(vd);
                                setIsViewModalOpen(true);
                              }}
                              title="View Vendor Details"
                            >
                              <Eye size={15} />
                            </button>

                            {/* Edit Vendor */}
                            <button
                              className="btn-vendor-action-square btn-vendor-square-edit"
                              onClick={() => handleOpenEditModal(vd)}
                              title="Edit Vendor Information"
                            >
                              <Pencil size={15} />
                            </button>

                            {/* Assign to Event (enabled if Approved) */}
                            {isApproved && (
                              <button
                                className="btn-vendor-action-square"
                                style={{ backgroundColor: '#10B981' }}
                                onClick={() => handleOpenAssignModal(vd)}
                                title="Assign Vendor to Event"
                              >
                                <Briefcase size={15} />
                              </button>
                            )}

                            {/* Quick Approve / Reject for Pending */}
                            {isPending && (
                              <>
                                <button
                                  className="btn-vendor-action-square"
                                  style={{ backgroundColor: '#059669' }}
                                  onClick={() => handleApproveVendor(vd)}
                                  title="Approve Vendor Application"
                                >
                                  <Check size={15} />
                                </button>
                                <button
                                  className="btn-vendor-action-square"
                                  style={{ backgroundColor: '#D97706' }}
                                  onClick={() => handleRejectVendor(vd)}
                                  title="Reject Vendor Application"
                                >
                                  <X size={15} />
                                </button>
                              </>
                            )}

                            {/* Delete Vendor */}
                            <button
                              className="btn-vendor-action-square btn-vendor-square-delete"
                              onClick={() => setDeletingItem({ type: 'vendor', item: vd })}
                              title="Delete Vendor"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '3.5rem', textAlign: 'center' }}>
                <Store size={44} color="#94A3B8" style={{ marginBottom: '0.85rem' }} />
                <p style={{ fontWeight: 700, color: '#334155', fontSize: '1rem' }}>No vendors found matching your criteria</p>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.25rem' }}>
                  Try adjusting search keywords, category filters, or register a new vendor.
                </p>
                <button
                  className="btn-primary"
                  style={{ marginTop: '1rem' }}
                  onClick={handleOpenRegisterModal}
                >
                  <Plus size={16} />
                  <span>Register First Vendor</span>
                </button>
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          {filteredVendors.length > pageSize && (
            <div className="vendor-pagination-bar">
              <span className="vendor-pagination-text">
                Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, filteredVendors.length)} of {filteredVendors.length} vendors
              </span>
              <div className="vendor-pagination-controls">
                <button
                  className="btn-vendor-page-nav"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                >
                  Previous
                </button>
                <span className="vendor-page-indicator">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  className="btn-vendor-page-nav"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: VENDOR EVENT ASSIGNMENTS
          ========================================================================= */}
      {activeSubTab === 'assignments' && (
        <div className="vendor-directory-card">
          <div className="vendor-directory-toolbar">
            <div className="vendor-directory-title-area">
              <span className="vendor-dir-title">Vendor Event Assignments</span>
              <span className="vendor-dir-sep">|</span>
              <span className="vendor-dir-count">{filteredAssignments.length} Assignments</span>
            </div>

            <div className="vendor-dir-controls">
              <div className="vendor-search-container">
                <Search size={15} className="vendor-search-icon-inside" />
                <input
                  type="text"
                  className="vendor-search-input-field"
                  placeholder="Search assignments..."
                  value={assignmentSearch}
                  onChange={(e) => setAssignmentSearch(e.target.value)}
                />
              </div>

              {/* Event Filter */}
              <select
                className="vendor-select-dropdown"
                value={selectedAssignEvent}
                onChange={(e) => setSelectedAssignEvent(e.target.value)}
              >
                <option value="">All Events</option>
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>{ev.name}</option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                className="vendor-select-dropdown"
                value={selectedAssignStatus}
                onChange={(e) => setSelectedAssignStatus(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              <button className="btn-primary" onClick={() => handleOpenAssignModal()}>
                <Plus size={16} />
                <span>New Event Assignment</span>
              </button>
            </div>
          </div>

          <div className="vendor-table-container">
            {filteredAssignments.length > 0 ? (
              <table className="vendor-data-table">
                <thead>
                  <tr>
                    <th>Vendor Name</th>
                    <th>Company Name</th>
                    <th>Event Name</th>
                    <th>Service Category</th>
                    <th>Assignment Date</th>
                    <th>Agreed Amount</th>
                    <th>Assignment Status</th>
                    <th>Contract Status</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAssignments.map((as) => (
                    <tr key={as.id}>
                      <td style={{ fontWeight: 600, color: '#1E293B' }}>{as.vendor_name || '—'}</td>
                      <td style={{ fontWeight: 700, color: '#0F172A' }}>{as.company_name || '—'}</td>
                      <td style={{ fontWeight: 600, color: '#2563EB' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Calendar size={13} color="#3B82F6" />
                          <span>{as.event_name}</span>
                        </span>
                      </td>
                      <td>
                        <span className="vendor-category-badge">{as.service_category}</span>
                      </td>
                      <td style={{ fontSize: '0.84rem', color: '#64748B' }}>
                        {as.assignment_date || '—'}
                      </td>
                      <td style={{ fontWeight: 700, color: '#047857' }}>
                        ${Number(as.agreed_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td>
                        {as.assignment_status === 'Confirmed' && (
                          <span className="badge-status badge-assignment-confirmed">
                            <CheckCircle2 size={12} />
                            <span>Confirmed</span>
                          </span>
                        )}
                        {as.assignment_status === 'In Progress' && (
                          <span className="badge-status badge-assignment-inprogress">
                            <Clock size={12} />
                            <span>In Progress</span>
                          </span>
                        )}
                        {as.assignment_status === 'Completed' && (
                          <span className="badge-status badge-assignment-completed">
                            <Check size={12} />
                            <span>Completed</span>
                          </span>
                        )}
                        {as.assignment_status === 'Cancelled' && (
                          <span className="badge-status badge-assignment-cancelled">
                            <X size={12} />
                            <span>Cancelled</span>
                          </span>
                        )}
                        {as.assignment_status === 'Pending' && (
                          <span className="badge-status badge-assignment-pending">
                            <Clock size={12} />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="badge-status badge-contract-active">
                          {as.contract_status || 'Active'}
                        </span>
                      </td>
                      <td>
                        <div className="vendor-action-group" style={{ justifyContent: 'center' }}>
                          {/* Update Status */}
                          <button
                            className="btn-vendor-action-square btn-vendor-square-edit"
                            onClick={() => handleOpenStatusModal(as)}
                            title="Update Assignment Status"
                          >
                            <Pencil size={14} />
                          </button>

                          {/* Cancel Assignment */}
                          {as.assignment_status !== 'Cancelled' && (
                            <button
                              className="btn-vendor-action-square"
                              style={{ backgroundColor: '#D97706' }}
                              onClick={() => handleCancelAssignment(as)}
                              title="Cancel Assignment"
                            >
                              <X size={14} />
                            </button>
                          )}

                          {/* Delete Assignment */}
                          <button
                            className="btn-vendor-action-square btn-vendor-square-delete"
                            onClick={() => setDeletingItem({ type: 'assignment', item: as })}
                            title="Delete Assignment"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '3.5rem', textAlign: 'center' }}>
                <Briefcase size={44} color="#94A3B8" style={{ marginBottom: '0.85rem' }} />
                <p style={{ fontWeight: 700, color: '#334155', fontSize: '1rem' }}>No event assignments found</p>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.25rem' }}>
                  Assign registered, approved vendors to events to track coordination schedules.
                </p>
                <button
                  className="btn-primary"
                  style={{ marginTop: '1rem' }}
                  onClick={() => handleOpenAssignModal()}
                >
                  <Plus size={16} />
                  <span>Create First Assignment</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: VENDOR CONTRACT MANAGEMENT
          ========================================================================= */}
      {activeSubTab === 'contracts' && (
        <div className="vendor-directory-card">
          <div className="vendor-directory-toolbar">
            <div className="vendor-directory-title-area">
              <span className="vendor-dir-title">Vendor Contract Management</span>
              <span className="vendor-dir-sep">|</span>
              <span className="vendor-dir-count">{filteredContracts.length} Contracts</span>
            </div>

            <div className="vendor-dir-controls">
              <div className="vendor-search-container">
                <Search size={15} className="vendor-search-icon-inside" />
                <input
                  type="text"
                  className="vendor-search-input-field"
                  placeholder="Search contracts..."
                  value={contractSearch}
                  onChange={(e) => setContractSearch(e.target.value)}
                />
              </div>

              {/* Contract Status Filter */}
              <select
                className="vendor-select-dropdown"
                value={selectedContractFilterStatus}
                onChange={(e) => setSelectedContractFilterStatus(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Expired">Expired</option>
                <option value="Terminated">Terminated</option>
                <option value="Draft">Draft</option>
              </select>

              {/* Expiring Soon Toggle */}
              <button
                className={`btn-vendor-export-action ${expiringOnlyFilter ? 'active' : ''}`}
                style={{
                  backgroundColor: expiringOnlyFilter ? '#FEF2F2' : '#FFFFFF',
                  color: expiringOnlyFilter ? '#DC2626' : '#334155',
                  borderColor: expiringOnlyFilter ? '#FCA5A5' : '#E2E8F0'
                }}
                onClick={() => setExpiringOnlyFilter(prev => !prev)}
              >
                <AlertTriangle size={15} />
                <span>Expiring Soon (&le;30 Days)</span>
              </button>
            </div>
          </div>

          <div className="vendor-table-container">
            {filteredContracts.length > 0 ? (
              <table className="vendor-data-table">
                <thead>
                  <tr>
                    <th>Vendor Name</th>
                    <th>Company Name</th>
                    <th>Contract Start Date</th>
                    <th>Contract End Date</th>
                    <th>Contract Amount</th>
                    <th>Payment Terms</th>
                    <th>Contract Status</th>
                    <th>Expiry Warning / Days Left</th>
                    <th>Document</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContracts.map((c) => {
                    const isExpiring = c.is_expiring_soon;
                    const daysLeft = c.days_until_expiry;
                    return (
                      <tr key={c.id}>
                        <td style={{ fontWeight: 600, color: '#1E293B' }}>{c.vendor_name || '—'}</td>
                        <td style={{ fontWeight: 700, color: '#0F172A' }}>{c.company_name || '—'}</td>
                        <td style={{ fontSize: '0.84rem', color: '#475569' }}>{c.contract_start_date}</td>
                        <td style={{ fontSize: '0.84rem', color: '#475569', fontWeight: 600 }}>{c.contract_end_date}</td>
                        <td style={{ fontWeight: 700, color: '#047857' }}>
                          ${Number(c.contract_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ fontSize: '0.84rem', color: '#64748B' }}>{c.payment_terms || 'Net 30'}</td>
                        <td>
                          <span className={`badge-status badge-contract-${c.contract_status.toLowerCase()}`}>
                            {c.contract_status}
                          </span>
                        </td>
                        <td>
                          {c.expiry_warning ? (
                            <span className="badge-status badge-contract-expiring" title={c.expiry_warning}>
                              <AlertTriangle size={12} />
                              <span>{c.expiry_warning}</span>
                            </span>
                          ) : daysLeft !== null && daysLeft > 30 ? (
                            <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 600 }}>
                              {daysLeft} days remaining
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>—</span>
                          )}
                        </td>
                        <td>
                          {c.document ? (
                            <a
                              href={c.document}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                color: '#2563EB',
                                fontSize: '0.8rem',
                                textDecoration: 'none',
                                fontWeight: 600
                              }}
                            >
                              <ExternalLink size={13} />
                              <span>View Doc</span>
                            </a>
                          ) : (
                            <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>None</span>
                          )}
                        </td>
                        <td>
                          <div className="vendor-action-group" style={{ justifyContent: 'center' }}>
                            {/* Renew Contract */}
                            <button
                              className="btn-vendor-action-square"
                              style={{ backgroundColor: '#2563EB' }}
                              onClick={() => handleOpenRenewModal(c)}
                              title="Renew Contract"
                            >
                              <RefreshCw size={14} />
                            </button>

                            {/* Delete Contract */}
                            <button
                              className="btn-vendor-action-square btn-vendor-square-delete"
                              onClick={() => setDeletingItem({ type: 'contract', item: c })}
                              title="Delete Contract"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '3.5rem', textAlign: 'center' }}>
                <FileText size={44} color="#94A3B8" style={{ marginBottom: '0.85rem' }} />
                <p style={{ fontWeight: 700, color: '#334155', fontSize: '1rem' }}>No contracts found</p>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.25rem' }}>
                  Establish vendor contracts during registration or update agreement terms.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: IN-APP VENDOR NOTIFICATIONS & COMMUNICATION
          ========================================================================= */}
      {activeSubTab === 'notifications' && (
        <div className="vendor-directory-card">
          <div className="vendor-directory-toolbar">
            <div className="vendor-directory-title-area">
              <span className="vendor-dir-title">Vendor Notifications & Communications</span>
              <span className="vendor-dir-sep">|</span>
              <span className="vendor-dir-count">{filteredNotifications.length} Notifications</span>
            </div>

            <div className="vendor-dir-controls">
              <button
                className={`btn-vendor-export-action ${notificationsUnreadOnly ? 'active' : ''}`}
                onClick={() => setNotificationsUnreadOnly(p => !p)}
              >
                <span>{notificationsUnreadOnly ? 'Show All' : 'Show Unread Only'}</span>
              </button>

              {unreadCount > 0 && (
                <button
                  className="btn-primary"
                  onClick={handleMarkAllNotificationsRead}
                >
                  <Check size={16} />
                  <span>Mark All Read</span>
                </button>
              )}
            </div>
          </div>

          <div className="vendor-notifications-list">
            {filteredNotifications.length > 0 ? (
              filteredNotifications.map((notif) => {
                const isUnread = !notif.is_read;
                let notifColor = '#2563EB';
                let notifBg = '#EFF6FF';
                if (notif.notification_type === 'Confirmation') {
                  notifColor = '#059669';
                  notifBg = '#ECFDF5';
                } else if (notif.notification_type === 'Contract Expiry') {
                  notifColor = '#DC2626';
                  notifBg = '#FEF2F2';
                } else if (notif.notification_type === 'Schedule Change') {
                  notifColor = '#D97706';
                  notifBg = '#FFFBEB';
                }

                return (
                  <div
                    key={notif.id}
                    className={`vendor-notification-item ${isUnread ? 'unread' : ''}`}
                  >
                    <div className="vendor-notification-left">
                      <div className="vendor-notification-icon" style={{ backgroundColor: notifBg, color: notifColor }}>
                        <Bell size={18} />
                      </div>
                      <div className="vendor-notification-content">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span className="vendor-notification-title">{notif.title}</span>
                          <span className="badge-status" style={{ backgroundColor: notifBg, color: notifColor, border: 'none' }}>
                            {notif.notification_type}
                          </span>
                        </div>
                        <p className="vendor-notification-msg">{notif.message}</p>
                        <div className="vendor-notification-meta">
                          <span>Vendor: <strong>{notif.company_name || notif.vendor_name}</strong></span>
                          <span>&bull;</span>
                          <span>{new Date(notif.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      {isUnread && (
                        <button
                          className="btn-vendor-export-action"
                          style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }}
                          onClick={() => handleMarkNotificationRead(notif.id)}
                        >
                          <Check size={13} />
                          <span>Mark Read</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '3.5rem', textAlign: 'center' }}>
                <Bell size={44} color="#94A3B8" style={{ marginBottom: '0.85rem' }} />
                <p style={{ fontWeight: 700, color: '#334155', fontSize: '1rem' }}>No notifications found</p>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.25rem' }}>
                  In-app notifications trigger automatically on event assignments, confirmations, schedule changes, and contract expirations.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 1: REGISTER / EDIT VENDOR MODAL
          ========================================================================= */}
      {isFormModalOpen && (
        <Modal
          isOpen={isFormModalOpen}
          onClose={() => {
            setIsFormModalOpen(false);
            if (onModalClosed) onModalClosed();
          }}
          title={editingVendor ? `Edit Vendor: ${editingVendor.company_name || editingVendor.name}` : 'Register New Vendor'}
          size="lg"
        >
          <form onSubmit={handleSaveVendor} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {formErrors.submit && (
              <AlertBanner type="danger" message={formErrors.submit} onClose={() => setFormErrors(prev => ({ ...prev, submit: null }))} />
            )}

            {/* Section A: Basic Information */}
            <div style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '1rem' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1E293B', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Store size={16} color="#2563EB" />
                <span>A. Basic Information</span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Vendor Name <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className={`form-input ${formErrors.vendor_name ? 'is-invalid' : ''}`}
                    placeholder="e.g. John Doe"
                    value={formData.vendor_name}
                    onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })}
                  />
                  {formErrors.vendor_name && <span className="form-error-msg">{formErrors.vendor_name}</span>}
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Company Name <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className={`form-input ${formErrors.company_name ? 'is-invalid' : ''}`}
                    placeholder="e.g. Royal Feast Catering Co."
                    value={formData.company_name}
                    onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  />
                  {formErrors.company_name && <span className="form-error-msg">{formErrors.company_name}</span>}
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Email Address <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <input
                    type="email"
                    className={`form-input ${formErrors.email ? 'is-invalid' : ''}`}
                    placeholder="contact@company.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                  {formErrors.email && <span className="form-error-msg">{formErrors.email}</span>}
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Phone Number <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <input
                    type="tel"
                    className={`form-input ${formErrors.phone ? 'is-invalid' : ''}`}
                    placeholder="+1 555-0199"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                  {formErrors.phone && <span className="form-error-msg">{formErrors.phone}</span>}
                </div>

                <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Business Address
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Suite 500, Metro Financial Center, City"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section B: Service Information */}
            <div style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '1rem' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1E293B', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Briefcase size={16} color="#2563EB" />
                <span>B. Service Information</span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Service Category <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <select
                    className={`form-select ${formErrors.service_category ? 'is-invalid' : ''}`}
                    value={formData.service_category}
                    onChange={(e) => setFormData({ ...formData, service_category: e.target.value })}
                  >
                    {modalCategoryChoices.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {formErrors.service_category && <span className="form-error-msg">{formErrors.service_category}</span>}
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Service Location
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. San Francisco Bay Area & On-Site"
                    value={formData.service_location}
                    onChange={(e) => setFormData({ ...formData, service_location: e.target.value })}
                  />
                </div>

                <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    Service Description
                  </label>
                  <textarea
                    rows={2}
                    className="form-textarea"
                    placeholder="Describe specific vendor services, packages, equipment capacities, dietary certifications, etc."
                    value={formData.service_description}
                    onChange={(e) => setFormData({ ...formData, service_description: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section C: Contract Information */}
            <div style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '1rem' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1E293B', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <FileText size={16} color="#2563EB" />
                <span>C. Contract Information</span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>Contract Start Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={formData.contract_start_date}
                    onChange={(e) => setFormData({ ...formData, contract_start_date: e.target.value })}
                  />
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>Contract End Date</label>
                  <input
                    type="date"
                    className={`form-input ${formErrors.contract_end_date ? 'is-invalid' : ''}`}
                    value={formData.contract_end_date}
                    onChange={(e) => setFormData({ ...formData, contract_end_date: e.target.value })}
                  />
                  {formErrors.contract_end_date && <span className="form-error-msg">{formErrors.contract_end_date}</span>}
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>Contract Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    className={`form-input ${formErrors.contract_amount ? 'is-invalid' : ''}`}
                    placeholder="0.00"
                    value={formData.contract_amount}
                    onChange={(e) => setFormData({ ...formData, contract_amount: e.target.value })}
                  />
                  {formErrors.contract_amount && <span className="form-error-msg">{formErrors.contract_amount}</span>}
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>Payment Terms</label>
                  <select
                    className="form-select"
                    value={formData.payment_terms}
                    onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                  >
                    <option value="Net 15">Net 15</option>
                    <option value="Net 30">Net 30</option>
                    <option value="Net 60">Net 60</option>
                    <option value="50% Advance, 50% on Completion">50% Advance, 50% on Completion</option>
                    <option value="100% Upfront">100% Upfront</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>Contract Status</label>
                  <select
                    className="form-select"
                    value={formData.initial_contract_status}
                    onChange={(e) => setFormData({ ...formData, initial_contract_status: e.target.value })}
                  >
                    <option value="Active">Active</option>
                    <option value="Pending">Pending</option>
                    <option value="Draft">Draft</option>
                    <option value="Expired">Expired</option>
                    <option value="Terminated">Terminated</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section D & E: Vendor Approval & Documents */}
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    D. Approval Status
                  </label>
                  <select
                    className="form-select"
                    value={formData.approval_status}
                    onChange={(e) => setFormData({ ...formData, approval_status: e.target.value })}
                  >
                    <option value="Approved">Approved (Ready for Event Assignments)</option>
                    <option value="Pending">Pending (Requires Administrative Review)</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    E. Business Documents (PDF, PNG, JPG)
                  </label>
                  <input
                    type="file"
                    className="form-input"
                    accept=".pdf,image/png,image/jpeg"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setFormData({ ...formData, document: e.target.files[0] });
                      }
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Form Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
              <button
                type="button"
                className="btn-vendor-export-action"
                onClick={() => setFormData(initialForm)}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn-vendor-export-action"
                onClick={() => setIsFormModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span>Saving...</span>
                ) : (
                  <span>{editingVendor ? 'Update Vendor' : 'Save Vendor'}</span>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 2: ASSIGN VENDOR TO EVENT MODAL
          ========================================================================= */}
      {isAssignModalOpen && (
        <Modal
          isOpen={isAssignModalOpen}
          onClose={() => setIsAssignModalOpen(false)}
          title="Assign Vendor to Event"
          size="md"
        >
          <form onSubmit={handleSaveAssignment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {assignErrors.submit && (
              <AlertBanner type="danger" message={assignErrors.submit} onClose={() => setAssignErrors(prev => ({ ...prev, submit: null }))} />
            )}

            <div>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                Select Approved Vendor <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <select
                className={`form-select ${assignErrors.vendor ? 'is-invalid' : ''}`}
                value={assignForm.vendor}
                onChange={(e) => {
                  const vId = e.target.value;
                  const found = vendors.find(v => String(v.id) === String(vId));
                  setAssignForm({
                    ...assignForm,
                    vendor: vId,
                    service_category: found ? (found.service_category || 'Catering') : assignForm.service_category
                  });
                }}
              >
                <option value="">-- Choose Approved Vendor --</option>
                {approvedVendorsList.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.company_name} ({v.service_category}) - {v.vendor_name}
                  </option>
                ))}
              </select>
              {assignErrors.vendor && <span className="form-error-msg">{assignErrors.vendor}</span>}
              {approvedVendorsList.length === 0 && (
                <span style={{ fontSize: '0.78rem', color: '#D97706', marginTop: '0.25rem', display: 'block' }}>
                  No approved vendors found. Only vendors with "Approved" status can be assigned.
                </span>
              )}
            </div>

            <div>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                Select Event <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <select
                className={`form-select ${assignErrors.event ? 'is-invalid' : ''}`}
                value={assignForm.event}
                onChange={(e) => {
                  const evId = e.target.value;
                  const foundEv = events.find(ev => String(ev.id) === String(evId));
                  setAssignForm({
                    ...assignForm,
                    event: evId,
                    service_start_date: foundEv ? foundEv.start_at?.split('T')[0] : assignForm.service_start_date,
                    service_end_date: foundEv ? foundEv.end_at?.split('T')[0] : assignForm.service_end_date
                  });
                }}
              >
                <option value="">-- Choose Event --</option>
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.start_at ? new Date(ev.start_at).toLocaleDateString() : ''})
                  </option>
                ))}
              </select>
              {assignErrors.event && <span className="form-error-msg">{assignErrors.event}</span>}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  Service Category <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <select
                  className="form-select"
                  value={assignForm.service_category}
                  onChange={(e) => setAssignForm({ ...assignForm, service_category: e.target.value })}
                >
                  {modalCategoryChoices.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  Agreed Amount ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="form-input"
                  placeholder="0.00"
                  value={assignForm.agreed_amount}
                  onChange={(e) => setAssignForm({ ...assignForm, agreed_amount: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  Service Start Date <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="date"
                  className={`form-input ${assignErrors.service_start_date ? 'is-invalid' : ''}`}
                  value={assignForm.service_start_date}
                  onChange={(e) => setAssignForm({ ...assignForm, service_start_date: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  Service End Date <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="date"
                  className={`form-input ${assignErrors.service_end_date ? 'is-invalid' : ''}`}
                  value={assignForm.service_end_date}
                  onChange={(e) => setAssignForm({ ...assignForm, service_end_date: e.target.value })}
                />
                {assignErrors.service_end_date && <span className="form-error-msg">{assignErrors.service_end_date}</span>}
              </div>
            </div>

            <div>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                Assignment Status
              </label>
              <select
                className="form-select"
                value={assignForm.assignment_status}
                onChange={(e) => setAssignForm({ ...assignForm, assignment_status: e.target.value })}
              >
                <option value="Confirmed">Confirmed</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                Assignment Notes
              </label>
              <textarea
                rows={2}
                className="form-textarea"
                placeholder="Specific delivery times, point of contact, gate access instructions..."
                value={assignForm.assignment_notes}
                onChange={(e) => setAssignForm({ ...assignForm, assignment_notes: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn-vendor-export-action"
                onClick={() => setIsAssignModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting || approvedVendorsList.length === 0}
              >
                {isSubmitting ? <span>Assigning...</span> : <span>Confirm Assignment</span>}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 3: CONTRACT RENEWAL MODAL
          ========================================================================= */}
      {isRenewModalOpen && selectedContractForRenew && (
        <Modal
          isOpen={isRenewModalOpen}
          onClose={() => setIsRenewModalOpen(false)}
          title={`Renew Contract: ${selectedContractForRenew.company_name}`}
          size="md"
        >
          <form onSubmit={handleSaveRenewal} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {renewError && <AlertBanner type="danger" message={renewError} onClose={() => setRenewError(null)} />}

            <div style={{ backgroundColor: '#F8FAFC', padding: '0.85rem', borderRadius: '8px', fontSize: '0.85rem' }}>
              <p>Current Vendor: <strong>{selectedContractForRenew.company_name}</strong></p>
              <p style={{ marginTop: '0.2rem', color: '#64748B' }}>
                Previous Term: {selectedContractForRenew.contract_start_date} to {selectedContractForRenew.contract_end_date}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  New Term Start Date
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={renewForm.contract_start_date}
                  onChange={(e) => setRenewForm({ ...renewForm, contract_start_date: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  New Term End Date <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="date"
                  className="form-input"
                  value={renewForm.contract_end_date}
                  onChange={(e) => setRenewForm({ ...renewForm, contract_end_date: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  Contract Amount ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="form-input"
                  value={renewForm.contract_amount}
                  onChange={(e) => setRenewForm({ ...renewForm, contract_amount: e.target.value })}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                  Payment Terms
                </label>
                <select
                  className="form-select"
                  value={renewForm.payment_terms}
                  onChange={(e) => setRenewForm({ ...renewForm, payment_terms: e.target.value })}
                >
                  <option value="Net 15">Net 15</option>
                  <option value="Net 30">Net 30</option>
                  <option value="Net 60">Net 60</option>
                  <option value="50% Advance, 50% on Completion">50% Advance, 50% on Completion</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn-vendor-export-action"
                onClick={() => setIsRenewModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? <span>Renewing...</span> : <span>Confirm Contract Renewal</span>}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 4: VENDOR VIEW DETAILS MODAL
          ========================================================================= */}
      {isViewModalOpen && selectedVendorForView && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Vendor Profile: ${selectedVendorForView.company_name}`}
          size="lg"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #E2E8F0', paddingBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Store size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                    {selectedVendorForView.company_name}
                  </h3>
                  <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.2rem' }}>
                    Contact Person: <strong>{selectedVendorForView.vendor_name || selectedVendorForView.name}</strong> &bull; Code: {selectedVendorForView.code}
                  </p>
                </div>
              </div>

              <span className={`badge-status badge-${selectedVendorForView.approval_status.toLowerCase()}`}>
                {selectedVendorForView.approval_status}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', backgroundColor: '#F8FAFC', padding: '1rem', borderRadius: '10px' }}>
              <div>
                <span style={{ fontSize: '0.74rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>Service Category</span>
                <p style={{ fontWeight: 600, color: '#0F172A', marginTop: '0.2rem' }}>{selectedVendorForView.service_category || 'Catering'}</p>
              </div>

              <div>
                <span style={{ fontSize: '0.74rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>Email Address</span>
                <p style={{ fontWeight: 600, color: '#0F172A', marginTop: '0.2rem' }}>{selectedVendorForView.email || '—'}</p>
              </div>

              <div>
                <span style={{ fontSize: '0.74rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>Phone Number</span>
                <p style={{ fontWeight: 600, color: '#0F172A', marginTop: '0.2rem' }}>{selectedVendorForView.phone || '—'}</p>
              </div>

              <div>
                <span style={{ fontSize: '0.74rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>Service Location</span>
                <p style={{ fontWeight: 600, color: '#0F172A', marginTop: '0.2rem' }}>{selectedVendorForView.service_location || '—'}</p>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ fontSize: '0.74rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>Business Address</span>
                <p style={{ fontWeight: 600, color: '#0F172A', marginTop: '0.2rem' }}>{selectedVendorForView.address || '—'}</p>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ fontSize: '0.74rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>Service Description</span>
                <p style={{ fontSize: '0.85rem', color: '#334155', marginTop: '0.2rem', lineHeight: 1.5 }}>
                  {selectedVendorForView.service_description || 'No detailed service notes entered.'}
                </p>
              </div>
            </div>

            {/* Contract Info */}
            <div style={{ border: '1px solid #E2E8F0', padding: '1rem', borderRadius: '10px' }}>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.65rem' }}>
                Current Active Contract
              </h4>
              {selectedVendorForView.active_contract ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', fontSize: '0.84rem' }}>
                  <div>
                    <span style={{ color: '#64748B' }}>Contract Period:</span>
                    <p style={{ fontWeight: 600 }}>{selectedVendorForView.active_contract.contract_start_date} to {selectedVendorForView.active_contract.contract_end_date}</p>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Agreed Amount:</span>
                    <p style={{ fontWeight: 700, color: '#047857' }}>${Number(selectedVendorForView.active_contract.contract_amount).toLocaleString()}</p>
                  </div>
                  <div>
                    <span style={{ color: '#64748B' }}>Payment Terms:</span>
                    <p style={{ fontWeight: 600 }}>{selectedVendorForView.active_contract.payment_terms}</p>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>No contract record currently attached to this vendor.</p>
              )}
            </div>

            {/* Assigned Events List */}
            <div style={{ border: '1px solid #E2E8F0', padding: '1rem', borderRadius: '10px' }}>
              <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.65rem' }}>
                Event Assignments ({selectedVendorForView.assigned_events?.length || 0})
              </h4>
              {selectedVendorForView.assigned_events && selectedVendorForView.assigned_events.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {selectedVendorForView.assigned_events.map(as => (
                    <div key={as.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0.75rem', backgroundColor: '#F8FAFC', borderRadius: '6px', fontSize: '0.84rem' }}>
                      <span><strong>{as.event_name}</strong> ({as.service_category})</span>
                      <span className={`badge-status badge-assignment-${as.assignment_status.toLowerCase().replace(' ', '')}`}>
                        {as.assignment_status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>No events assigned yet.</p>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button className="btn-primary" onClick={() => setIsViewModalOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 5: UPDATE ASSIGNMENT STATUS MODAL
          ========================================================================= */}
      {isStatusModalOpen && selectedAssignmentForStatus && (
        <Modal
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          title={`Update Status: ${selectedAssignmentForStatus.event_name}`}
          size="sm"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ fontSize: '0.85rem', color: '#475569' }}>
              Update assignment status for vendor <strong>{selectedAssignmentForStatus.company_name}</strong>:
            </p>

            <div>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '0.84rem' }}>Select New Status</label>
              <select
                className="form-select"
                value={newStatusValue}
                onChange={(e) => setNewStatusValue(e.target.value)}
              >
                <option value="Confirmed">Confirmed</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button className="btn-vendor-export-action" onClick={() => setIsStatusModalOpen(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSaveStatusUpdate} disabled={isSubmitting}>
                {isSubmitting ? <span>Updating...</span> : <span>Save Status</span>}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 6: CONFIRM DELETE MODAL
          ========================================================================= */}
      {deletingItem && (
        <ConfirmModal
          isOpen={!!deletingItem}
          onClose={() => setDeletingItem(null)}
          onConfirm={handleConfirmDelete}
          title={`Confirm Delete ${deletingItem.type}`}
          message={
            deletingItem.type === 'vendor'
              ? `Are you sure you want to delete vendor "${deletingItem.item.company_name}"? All related contracts and assignments will also be deleted from MySQL.`
              : deletingItem.type === 'assignment'
              ? `Are you sure you want to delete this event assignment for "${deletingItem.item.company_name}"?`
              : 'Are you sure you want to delete this contract?'
          }
          confirmText="Yes, Delete"
          cancelText="Cancel"
          danger={true}
        />
      )}
    </div>
  );
}
