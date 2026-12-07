import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, 
  CheckCircle, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  Star, 
  UserCheck, 
  UserX, 
  Ticket as TicketIcon, 
  Search, 
  Camera, 
  CameraOff, 
  Upload, 
  Download, 
  Printer, 
  Plus, 
  Edit2, 
  Trash2, 
  Eye, 
  AlertTriangle, 
  RotateCcw, 
  Calendar, 
  ShieldAlert, 
  Percent,
  AlertCircle,
  Tag,
  Mail,
  Phone
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../api/api';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import AlertBanner from '../components/AlertBanner';
import DigitalTicketCard from '../components/DigitalTicketCard';
import Pagination from '../components/Pagination';

// Helper for attendee avatar initials
const getInitials = (name) => {
  if (!name) return 'AT';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Deterministic pastel avatar colors
const getAvatarStyle = (name) => {
  const colors = [
    { bg: '#DBEAFE', text: '#1D4ED8' }, // Blue
    { bg: '#CCFBF1', text: '#0F766E' }, // Teal
    { bg: '#FEF3C7', text: '#B45309' }, // Amber
    { bg: '#E0E7FF', text: '#4338CA' }, // Indigo
    { bg: '#FCE7F3', text: '#BE185D' }, // Pink
    { bg: '#F3E8FF', text: '#7E22CE' }, // Purple
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

export default function AttendeeAttendance({ globalSearch = '', setActiveTab }) {
  // Statistics State
  const [stats, setStats] = useState({
    total_registered: 0,
    confirmed: 0,
    total_present: 0,
    total_absent: 0,
    total_cancelled: 0,
    vip_speakers: 0,
    attendance_percentage: 0.0,
    active_registered: 0,
  });

  // Events & Global Filters
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [searchTerm, setSearchTerm] = useState(globalSearch || '');
  const [selectedTicketType, setSelectedTicketType] = useState('');
  const [selectedRegStatus, setSelectedRegStatus] = useState('');
  const [selectedCheckInStatus, setSelectedCheckInStatus] = useState('');

  // Attendee List State
  const [attendees, setAttendees] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Feedback State
  const [successBanner, setSuccessBanner] = useState(null);
  const [errorBanner, setErrorBanner] = useState(null);

  // Check-In Section State (Dual Methods)
  const [ticketInput, setTicketInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [checkInResult, setCheckInResult] = useState(null);

  // QR Scanner State
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const html5QrCodeRef = useRef(null);
  const fileInputRef = useRef(null);

  // Modals State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [isRegisterSubmitting, setIsRegisterSubmitting] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    name: '',
    email: '',
    phone: '',
    event: '',
    category: 'General',
    ticket_type: 'General Admission',
    dietary_requirements: ''
  });
  const [registerError, setRegisterError] = useState(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingAttendee, setEditingAttendee] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    event: '',
    ticket_type: 'General Admission',
    status: 'Confirmed',
    check_in_status: 'Confirmed',
    dietary_requirements: ''
  });
  const [editError, setEditError] = useState(null);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  const [viewingTicket, setViewingTicket] = useState(null);
  const [cancellingAttendee, setCancellingAttendee] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [deletingAttendee, setDeletingAttendee] = useState(null);

  // Sync global search
  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== null) {
      setSearchTerm(globalSearch);
    }
  }, [globalSearch]);

  // Load events once on mount
  useEffect(() => {
    api.getEvents().then(res => {
      setEvents(res || []);
      if (res && res.length > 0 && !registerForm.event) {
        setRegisterForm(prev => ({ ...prev, event: res[0].id }));
      }
    }).catch(err => {
      console.error('Failed to load events:', err);
    });
  }, []);

  // Fetch Statistics dynamically from MySQL
  const loadStatistics = async () => {
    try {
      const res = await api.getAttendanceStatistics({ event: selectedEvent });
      if (res) {
        setStats(res);
      }
    } catch (err) {
      console.error('Failed to load statistics:', err);
    }
  };

  // Fetch Attendees list dynamically from MySQL
  const loadAttendees = async () => {
    try {
      setLoadingData(true);
      const res = await api.getAttendees({
        event: selectedEvent,
        search: searchTerm,
        ticket_type: selectedTicketType
      });
      setAttendees(res || []);
    } catch (err) {
      console.error('Failed to load attendees:', err);
      setErrorBanner('Failed to load attendee records from MySQL.');
    } finally {
      setLoadingData(false);
    }
  };

  // Refresh both statistics & attendee list
  const refreshAll = async () => {
    await Promise.all([loadStatistics(), loadAttendees()]);
  };

  useEffect(() => {
    refreshAll();
    setCurrentPage(1);
  }, [selectedEvent, searchTerm, selectedTicketType]);

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      stopCameraScanner();
    };
  }, []);

  // -------------------------------------------------------------
  // QR CODE SCANNER (METHOD 1)
  // -------------------------------------------------------------
  const startCameraScanner = async () => {
    setCameraError(null);
    try {
      if (!html5QrCodeRef.current) {
        html5QrCodeRef.current = new Html5Qrcode('unified-qr-reader');
      }

      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || cameras.length === 0) {
        setCameraError('No video camera detected on your device. Please use manual ticket entry.');
        return;
      }

      const cameraId = cameras.length > 1 ? cameras[cameras.length - 1].id : cameras[0].id;

      await html5QrCodeRef.current.start(
        cameraId,
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          stopCameraScanner();
          handleScannedCode(decodedText);
        },
        () => {}
      );

      setIsCameraActive(true);
    } catch (err) {
      console.error('Camera access error:', err);
      setIsCameraActive(false);
      setCameraError('Camera access denied or unavailable. Please grant camera permission or use manual ticket verification.');
    }
  };

  const stopCameraScanner = async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      } catch (err) {
        console.error('Failed to stop camera scanner:', err);
      }
    }
    setIsCameraActive(false);
  };

  const handleScannedCode = (decodedText) => {
    let ticketIdToVerify = decodedText.trim();
    try {
      const parsed = JSON.parse(decodedText);
      if (parsed.ticket_id) ticketIdToVerify = parsed.ticket_id;
      else if (parsed.qr_token) ticketIdToVerify = parsed.qr_token;
    } catch {
      // Plain ticket ID or token
    }

    setTicketInput(ticketIdToVerify);
    handleVerifyTicket(ticketIdToVerify);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    setVerifying(true);
    setCameraError(null);
    try {
      const html5Qr = new Html5Qrcode('unified-qr-file-cache');
      const decodedText = await html5Qr.scanFile(file, true);
      html5Qr.clear();
      handleScannedCode(decodedText);
    } catch (err) {
      setCameraError('Could not decode QR code from image. Please ensure the QR code is clearly visible.');
      setVerifying(false);
    }
  };

  // -------------------------------------------------------------
  // MANUAL TICKET VERIFICATION (METHOD 2) & CHECK-IN PIPELINE
  // -------------------------------------------------------------
  const handleVerifyTicket = async (overrideId) => {
    const query = (overrideId !== undefined ? overrideId : ticketInput).trim();
    if (!query) {
      setErrorBanner('Please enter a Ticket ID or scan an attendee QR code.');
      return;
    }

    setVerifying(true);
    setErrorBanner(null);
    setCheckInResult(null);

    try {
      const res = await api.verifyTicketForCheckIn({ ticket_id: query });
      setCheckInResult(res);
    } catch (err) {
      const errData = err.data || {};
      const statusType = errData.status || 'INVALID';
      const errMsg = errData.error || errData.message || err.message || 'Ticket verification failed.';

      setCheckInResult({
        status: statusType,
        valid: false,
        card_type: errData.card_type || 'error',
        message: errMsg,
        ticket_id: query,
        attendee_name: errData.attendee_name || 'N/A',
        event_name: errData.event_name || 'N/A',
        already_checked_in: errData.already_checked_in || false,
        check_in_date: errData.check_in_date,
        check_in_time: errData.check_in_time,
        check_in_location: errData.check_in_location
      });
    } finally {
      setVerifying(false);
    }
  };

  // Confirm Check-in action (shared by QR and Manual)
  const handleConfirmCheckIn = async (specificTicketId) => {
    const targetId = specificTicketId || (checkInResult?.attendee?.ticket_id) || ticketInput;
    if (!targetId) return;

    setConfirming(true);
    setErrorBanner(null);

    try {
      const res = await api.confirmAttendanceCheckIn({
        ticket_id: targetId,
        location: 'Main Entrance Gate'
      });

      setSuccessBanner(res.message || 'Attendance marked successfully! Welcome to the event.');

      setCheckInResult({
        status: 'SUCCESSFULLY_CHECKED_IN',
        valid: true,
        card_type: 'success',
        message: 'Attendance marked successfully! Welcome to the event.',
        attendee: {
          ...(checkInResult?.attendee || {}),
          name: res.attendee?.name || checkInResult?.attendee?.name || 'Attendee',
          ticket_id: targetId,
          ticket_status: 'USED',
          check_in_status: 'Checked In',
        },
        confirmed_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      // Instantly refresh list and statistics
      await refreshAll();

      setTimeout(() => setSuccessBanner(null), 5000);
    } catch (err) {
      const errData = err.data || {};
      setErrorBanner(errData.error || errData.message || err.message || 'Failed to complete check-in.');
    } finally {
      setConfirming(false);
    }
  };

  const handleResetCheckIn = () => {
    setTicketInput('');
    setCheckInResult(null);
    setCameraError(null);
    stopCameraScanner();
  };

  // Quick Table Check-in
  const handleTableQuickCheckIn = async (attendee) => {
    const tid = attendee.ticket_id || attendee.ticket_number || `EVT${attendee.id + 1000}`;
    await handleConfirmCheckIn(tid);
  };

  // -------------------------------------------------------------
  // REGISTRATION MANAGEMENT (MODAL)
  // -------------------------------------------------------------
  const handleOpenRegisterModal = () => {
    setRegisterForm({
      name: '',
      email: '',
      phone: '',
      event: selectedEvent || (events[0] ? events[0].id : ''),
      category: 'General',
      ticket_type: 'General Admission',
      dietary_requirements: ''
    });
    setRegisterError(null);
    setIsRegisterModalOpen(true);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setIsRegisterSubmitting(true);
    setRegisterError(null);
    try {
      const res = await api.createAttendee({
        name: registerForm.name,
        full_name: registerForm.name,
        email: registerForm.email,
        phone: registerForm.phone,
        event: registerForm.event,
        category: registerForm.category,
        ticket_type: registerForm.ticket_type,
        dietary_requirements: registerForm.dietary_requirements,
        status: 'Confirmed',
        check_in_status: 'Confirmed'
      });

      setIsRegisterModalOpen(false);
      setSuccessBanner(`Attendee "${registerForm.name}" registered successfully with Ticket ID: ${res.ticket_id || res.ticket?.ticket_id || 'EVT'}!`);
      setTimeout(() => setSuccessBanner(null), 5000);
      await refreshAll();
    } catch (err) {
      setRegisterError(err.message || 'Failed to register attendee.');
    } finally {
      setIsRegisterSubmitting(false);
    }
  };

  // -------------------------------------------------------------
  // EDIT ATTENDEE MODAL
  // -------------------------------------------------------------
  const handleOpenEditModal = (att) => {
    setEditingAttendee(att);
    setEditForm({
      name: att.name || '',
      email: att.email || '',
      phone: att.phone || '',
      event: att.event || (events[0] ? events[0].id : ''),
      ticket_type: att.ticket_type || 'General Admission',
      status: att.status || 'Confirmed',
      check_in_status: att.check_in_status || 'Confirmed',
      dietary_requirements: att.dietary_requirements || ''
    });
    setEditError(null);
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingAttendee) return;
    setIsEditSubmitting(true);
    setEditError(null);
    try {
      await api.updateAttendee(editingAttendee.id, editForm);
      setIsEditModalOpen(false);
      setEditingAttendee(null);
      setSuccessBanner(`Attendee "${editForm.name}" updated successfully.`);
      setTimeout(() => setSuccessBanner(null), 4000);
      await refreshAll();
    } catch (err) {
      setEditError(err.message || 'Failed to update attendee.');
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // -------------------------------------------------------------
  // REGISTRATION CANCELLATION & DELETION
  // -------------------------------------------------------------
  const handleConfirmCancelRegistration = async (forceOverride = false) => {
    if (!cancellingAttendee) return;
    setIsCancelling(true);
    try {
      await api.cancelAttendeeRegistration(cancellingAttendee.id, { force: forceOverride });
      setSuccessBanner(`Registration cancelled for ${cancellingAttendee.name}. Ticket marked CANCELLED.`);
      setCancellingAttendee(null);
      setTimeout(() => setSuccessBanner(null), 5000);
      await refreshAll();
    } catch (err) {
      setErrorBanner(err.message || 'Failed to cancel attendee registration.');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAttendee) return;
    try {
      await api.deleteAttendee(deletingAttendee.id);
      setSuccessBanner(`Attendee "${deletingAttendee.name}" deleted successfully.`);
      setDeletingAttendee(null);
      setTimeout(() => setSuccessBanner(null), 4000);
      await refreshAll();
    } catch (err) {
      setErrorBanner(err.message || 'Failed to delete attendee.');
    }
  };

  // -------------------------------------------------------------
  // REPORTS & EXPORT
  // -------------------------------------------------------------
  const handleExportCSV = () => {
    const exportUrl = api.getAttendanceExportUrl({
      search: searchTerm,
      event: selectedEvent,
      status: selectedCheckInStatus || selectedRegStatus,
      ticket_type: selectedTicketType
    });
    window.open(exportUrl, '_blank');
  };

  const handlePrintReport = () => {
    window.print();
  };

  // Filter attendees client-side for immediate responsive filtering
  const filteredAttendees = attendees.filter(att => {
    if (selectedRegStatus && selectedRegStatus !== 'all') {
      if ((att.status || 'Confirmed').toLowerCase() !== selectedRegStatus.toLowerCase()) return false;
    }
    if (selectedCheckInStatus && selectedCheckInStatus !== 'all') {
      const isCheckedIn = (att.check_in_status || att.status) === 'Checked In';
      const isCancelled = att.status === 'Cancelled';
      if (selectedCheckInStatus === 'Checked In' && !isCheckedIn) return false;
      if (selectedCheckInStatus === 'Not Checked In' && (isCheckedIn || isCancelled)) return false;
      if (selectedCheckInStatus === 'Cancelled' && !isCancelled) return false;
    }
    return true;
  });

  const totalPages = Math.ceil(filteredAttendees.length / pageSize) || 1;
  const pagedAttendees = filteredAttendees.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const isCancellingCheckedIn = cancellingAttendee && (
    cancellingAttendee.check_in_status === 'Checked In' || 
    cancellingAttendee.status === 'Checked In'
  );

  return (
    <div className="attendance-page-container">
      {/* Hidden file reader for QR code image upload */}
      <div id="unified-qr-file-cache" style={{ display: 'none' }}></div>

      {/* =========================================================
          1. UNIFIED PAGE HEADER
          ========================================================= */}
      <div className="attendance-header-wrapper">
        <div className="attendance-title-group">
          <div className="attendance-breadcrumb">
            <span>Dashboard</span>
            <span className="breadcrumb-separator">/</span>
            <span className="breadcrumb-current">Attendees & Attendance</span>
          </div>
          <h1 className="attendance-main-heading">Attendee & Attendance Management</h1>
          <p className="attendance-subtitle">
            Manage attendee registrations, verify tickets, scan QR codes, track attendance, and monitor check-in activity.
          </p>
        </div>

        {/* Header Action Buttons & Event Filter */}
        <div className="attendance-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Event Filter Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calendar size={16} style={{ color: '#64748B' }} />
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              className="attendance-control-select"
              style={{ minWidth: '180px', fontWeight: 600, color: '#1E293B', backgroundColor: '#FFFFFF', height: '38px' }}
            >
              <option value="">All Events</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </div>

          {/* Export CSV Button */}
          <button 
            className="btn-attendance-export"
            onClick={handleExportCSV}
            title="Export filtered attendees to CSV"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px', padding: '0 14px' }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          {/* Print Report Button */}
          <button 
            className="btn btn-secondary"
            onClick={handlePrintReport}
            title="Generate clean print-friendly attendance report"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px' }}
          >
            <Printer size={15} />
            <span>Print Report</span>
          </button>

          {/* Register Attendee Button */}
          <button 
            className="btn btn-primary"
            onClick={handleOpenRegisterModal}
            title="Register a new delegate"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px' }}
          >
            <Plus size={16} />
            <span>Register Attendee</span>
          </button>
        </div>
      </div>

      {/* Notification Banners */}
      {successBanner && (
        <AlertBanner 
          type="success" 
          message={successBanner} 
          onClose={() => setSuccessBanner(null)} 
        />
      )}
      {errorBanner && (
        <AlertBanner 
          type="error" 
          message={errorBanner} 
          onClose={() => setErrorBanner(null)} 
        />
      )}

      {/* =========================================================
          2. SUMMARY STATISTICS CARDS (6 CARDS + ATTENDANCE RATE)
          ========================================================= */}
      <div 
        className="attendance-stats-row" 
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
          gap: '1rem', 
          marginBottom: '1.75rem' 
        }}
      >
        {/* CARD 1: Total Registered */}
        <div className="attendance-stat-card">
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
            <Users size={22} />
          </div>
          <div className="attendance-stat-content">
            <span className="attendance-stat-title">Total Registered</span>
            <span className="attendance-stat-value" style={{ color: '#1E293B' }}>
              {stats.total_registered.toLocaleString()}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>
              All delegates
            </span>
          </div>
        </div>

        {/* CARD 2: Confirmed */}
        <div className="attendance-stat-card">
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#EFF6FF', color: '#3B82F6' }}>
            <CheckCircle size={22} />
          </div>
          <div className="attendance-stat-content">
            <span className="attendance-stat-title">Confirmed</span>
            <span className="attendance-stat-value" style={{ color: '#2563EB' }}>
              {(stats.confirmed || stats.total_confirmed || 0).toLocaleString()}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#3B82F6', marginTop: '2px' }}>
              Active registrations
            </span>
          </div>
        </div>

        {/* CARD 3: Checked In */}
        <div className="attendance-stat-card">
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#ECFDF5', color: '#059669' }}>
            <CheckCircle2 size={22} />
          </div>
          <div className="attendance-stat-content">
            <span className="attendance-stat-title">Checked In</span>
            <span className="attendance-stat-value" style={{ color: '#059669' }}>
              {(stats.total_present || 0).toLocaleString()}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
              Present at venue
            </span>
          </div>
        </div>

        {/* CARD 4: Absent */}
        <div className="attendance-stat-card">
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#FFFBEB', color: '#D97706' }}>
            <Clock size={22} />
          </div>
          <div className="attendance-stat-content">
            <span className="attendance-stat-title">Absent</span>
            <span className="attendance-stat-value" style={{ color: '#D97706' }}>
              {(stats.total_absent || 0).toLocaleString()}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#B45309', marginTop: '2px' }}>
              Pending check-in
            </span>
          </div>
        </div>

        {/* CARD 5: Cancelled */}
        <div className="attendance-stat-card">
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#FEF2F2', color: '#DC2626' }}>
            <XCircle size={22} />
          </div>
          <div className="attendance-stat-content">
            <span className="attendance-stat-title">Cancelled</span>
            <span className="attendance-stat-value" style={{ color: '#DC2626' }}>
              {(stats.total_cancelled || 0).toLocaleString()}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#EF4444', marginTop: '2px' }}>
              Voided passes
            </span>
          </div>
        </div>

        {/* CARD 6: VIP & Speakers */}
        <div className="attendance-stat-card">
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#F3E8FF', color: '#7E22CE' }}>
            <Star size={22} />
          </div>
          <div className="attendance-stat-content">
            <span className="attendance-stat-title">VIP & Speakers</span>
            <span className="attendance-stat-value" style={{ color: '#7E22CE' }}>
              {(stats.vip_speakers || 0).toLocaleString()}
            </span>
            <span style={{ fontSize: '0.72rem', color: '#9333EA', marginTop: '2px' }}>
              Executive passes
            </span>
          </div>
        </div>

        {/* CARD 7: Attendance Rate Progress */}
        <div className="attendance-stat-card" style={{ borderLeft: '4px solid #2563EB' }}>
          <div className="attendance-stat-icon-box" style={{ backgroundColor: '#EEF2FF', color: '#4F46E5' }}>
            <Percent size={22} />
          </div>
          <div className="attendance-stat-content" style={{ width: '100%' }}>
            <span className="attendance-stat-title">Attendance Rate</span>
            <span className="attendance-stat-value" style={{ color: '#4F46E5' }}>
              {stats.attendance_percentage || 0}%
            </span>
            <div style={{ width: '100%', height: '6px', backgroundColor: '#E2E8F0', borderRadius: '3px', marginTop: '6px', overflow: 'hidden' }}>
              <div 
                style={{ 
                  width: `${Math.min(100, Math.max(0, stats.attendance_percentage || 0))}%`, 
                  height: '100%', 
                  backgroundColor: (stats.attendance_percentage || 0) >= 75 ? '#10B981' : ((stats.attendance_percentage || 0) >= 40 ? '#2563EB' : '#F59E0B'),
                  borderRadius: '3px',
                  transition: 'width 0.4s ease'
                }} 
              />
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          3. ATTENDANCE CHECK-IN SECTION (TWO-COLUMN DESKTOP GRID)
          ========================================================= */}
      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '1.5rem', marginBottom: '1.75rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <div style={{ marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-flex', padding: '6px', borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB' }}>
              <TicketIcon size={20} />
            </span>
            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Attendance Check-In</h2>
              <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '2px 0 0 0' }}>
                Scan an attendee's digital ticket or manually enter their Ticket ID to verify registration and record attendance.
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
          
          {/* LEFT COLUMN: QR CODE SCANNER */}
          <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '1.25rem', backgroundColor: '#F8FAFC' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Camera size={16} style={{ color: '#2563EB' }} />
                QR Code Scanner
              </span>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Device Camera</span>
            </div>

            {/* Camera Viewport */}
            <div 
              style={{ 
                minHeight: '220px', 
                backgroundColor: '#0F172A', 
                borderRadius: '8px', 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                justifyContent: 'center',
                overflow: 'hidden',
                position: 'relative'
              }}
            >
              <div id="unified-qr-reader" style={{ width: '100%', display: isCameraActive ? 'block' : 'none' }}></div>

              {!isCameraActive && (
                <div style={{ padding: '1.5rem', textAlign: 'center', color: '#94A3B8' }}>
                  <div style={{ 
                    width: '54px', 
                    height: '54px', 
                    borderRadius: '50%', 
                    backgroundColor: 'rgba(255,255,255,0.1)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    margin: '0 auto 10px auto',
                    color: '#38BDF8'
                  }}>
                    <Camera size={26} />
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#F1F5F9', fontWeight: 600, marginBottom: '4px' }}>
                    Camera Scanner Inactive
                  </p>
                  <p style={{ fontSize: '0.75rem', color: '#94A3B8', margin: 0, maxWidth: '240px' }}>
                    Click "Start Scanner" to request camera permissions and read Day 2 digital passes.
                  </p>
                </div>
              )}
            </div>

            {/* Camera Error Message */}
            {cameraError && (
              <div style={{ marginTop: '0.75rem', padding: '0.75rem', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '6px', fontSize: '0.8rem', color: '#DC2626', display: 'flex', gap: '6px' }}>
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Scanner Controls */}
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
              {!isCameraActive ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={startCameraScanner}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '38px' }}
                >
                  <Camera size={16} />
                  <span>Start Scanner</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={stopCameraScanner}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '38px', backgroundColor: '#FEF2F2', color: '#DC2626', borderColor: '#FCA5A5' }}
                >
                  <CameraOff size={16} />
                  <span>Stop Scanner</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                title="Upload image containing QR Code"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '38px' }}
              >
                <Upload size={15} />
                <span>Upload QR</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*"
                style={{ display: 'none' }}
              />
            </div>
          </div>

          {/* RIGHT COLUMN: MANUAL TICKET VERIFICATION */}
          <div style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '1.25rem', backgroundColor: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Search size={16} style={{ color: '#2563EB' }} />
                Manual Ticket Verification
              </span>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Fast Lookup</span>
            </div>

            <p style={{ fontSize: '0.78rem', color: '#64748B', marginBottom: '1rem' }}>
              Enter the unique ticket identifier printed on the attendee's ticket (e.g., <strong>EVT1001</strong>). Press <strong>Enter</strong> to verify.
            </p>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleVerifyTicket();
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}
            >
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '5px' }}>
                  Ticket ID
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    value={ticketInput}
                    onChange={(e) => setTicketInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleVerifyTicket();
                      }
                    }}
                    placeholder="e.g. EVT1001"
                    className="attendance-control-input"
                    style={{ width: '100%', height: '42px', paddingLeft: '38px', textTransform: 'uppercase', fontWeight: 700, fontSize: '0.95rem', letterSpacing: '0.05em' }}
                  />
                  <TicketIcon size={16} style={{ position: 'absolute', left: '12px', top: '13px', color: '#94A3B8' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="submit"
                  disabled={verifying || !ticketInput.trim()}
                  className="btn btn-primary"
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '40px' }}
                >
                  <Search size={16} />
                  <span>{verifying ? 'Verifying Ticket...' : 'Verify Ticket'}</span>
                </button>

                {checkInResult && (
                  <button
                    type="button"
                    onClick={handleResetCheckIn}
                    className="btn btn-secondary"
                    title="Reset Form"
                    style={{ height: '40px', padding: '0 12px' }}
                  >
                    <RotateCcw size={16} />
                  </button>
                )}
              </div>
            </form>

            <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#F1F5F9', borderRadius: '6px', fontSize: '0.75rem', color: '#64748B' }}>
              <strong>Single Source of Truth:</strong> QR scanning and manual entry connect to the same atomic check-in transaction in MySQL, preventing duplicate records.
            </div>
          </div>

        </div>

        {/* VERIFICATION RESULT CARD NOTIFICATIONS */}
        {checkInResult && (
          <div style={{ marginTop: '1.5rem', animation: 'fadeIn 0.3s ease-in-out' }}>
            
            {/* VALID TICKET: Green Attendee Card with Check In Attendee button */}
            {checkInResult.valid && checkInResult.status === 'VALID' && checkInResult.attendee && (
              <div style={{ 
                backgroundColor: '#F0FDF4', 
                border: '1.5px solid #86EFAC', 
                borderRadius: '10px', 
                padding: '1.25rem',
                boxShadow: '0 2px 4px rgba(22, 163, 74, 0.08)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #DCFCE7', paddingBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CheckCircle2 size={22} style={{ color: '#16A34A' }} />
                    <span style={{ fontSize: '1rem', fontWeight: 700, color: '#15803D' }}>
                      Ticket Verified — Ready for Check-in
                    </span>
                  </div>
                  <span style={{ backgroundColor: '#DCFCE7', color: '#16A34A', padding: '3px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 700, border: '1px solid #86EFAC' }}>
                    VALID PASS
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Attendee Name</span>
                    <span style={{ fontSize: '0.95rem', color: '#0F172A', fontWeight: 700 }}>{checkInResult.attendee.attendee_name || checkInResult.attendee.name}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Email Address</span>
                    <span style={{ fontSize: '0.88rem', color: '#334155' }}>{checkInResult.attendee.email || 'delegate@eventsphere.com'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ticket ID</span>
                    <span style={{ fontSize: '0.95rem', color: '#2563EB', fontWeight: 700, fontFamily: 'monospace' }}>{checkInResult.attendee.ticket_id}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Registered Event</span>
                    <span style={{ fontSize: '0.95rem', color: '#0F172A', fontWeight: 600 }}>{checkInResult.attendee.event_name}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ticket Type</span>
                    <span style={{ fontSize: '0.95rem', color: '#4F46E5', fontWeight: 600 }}>{checkInResult.attendee.category || checkInResult.attendee.ticket_type}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748B', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ticket Status</span>
                    <span style={{ fontSize: '0.88rem', color: '#16A34A', fontWeight: 700 }}>VALID</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', alignItems: 'center', paddingTop: '0.75rem', borderTop: '1px solid #DCFCE7' }}>
                  <button
                    type="button"
                    onClick={handleResetCheckIn}
                    className="btn btn-secondary"
                    style={{ backgroundColor: '#FFFFFF' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmCheckIn()}
                    disabled={confirming}
                    className="btn btn-primary"
                    style={{ backgroundColor: '#16A34A', borderColor: '#16A34A', display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '0 20px', height: '42px', fontWeight: 700 }}
                  >
                    <CheckCircle2 size={18} />
                    <span>{confirming ? 'Recording Check-in...' : 'Check In Attendee'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* CONFIRMED STATE */}
            {checkInResult.status === 'SUCCESSFULLY_CHECKED_IN' && (
              <div style={{ backgroundColor: '#ECFDF5', border: '1.5px solid #10B981', borderRadius: '10px', padding: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem' }}>
                  <CheckCircle size={24} style={{ color: '#059669' }} />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#065F46', margin: 0 }}>
                    Attendance Marked Successfully!
                  </h3>
                </div>
                <p style={{ fontSize: '0.88rem', color: '#047857', margin: '0 0 1rem 0' }}>
                  Welcome to the event, <strong>{checkInResult.attendee?.name || checkInResult.attendee?.attendee_name}</strong>. Attendance record confirmed in MySQL at {checkInResult.confirmed_at}.
                </p>
                <button
                  type="button"
                  onClick={handleResetCheckIn}
                  className="btn btn-primary"
                  style={{ backgroundColor: '#059669', borderColor: '#059669', height: '36px' }}
                >
                  Verify Next Ticket
                </button>
              </div>
            )}

            {/* ALREADY CHECKED IN (ORANGE WARNING CARD) */}
            {checkInResult.status === 'ALREADY_CHECKED_IN' && (
              <div style={{ 
                backgroundColor: '#FFFBEB', 
                border: '1.5px solid #FCD34D', 
                borderRadius: '10px', 
                padding: '1.25rem',
                boxShadow: '0 2px 4px rgba(217, 119, 6, 0.08)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '0.5rem' }}>
                  <AlertTriangle size={24} style={{ color: '#D97706' }} />
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#92400E', margin: 0 }}>
                      Already Checked In!
                    </h3>
                    <p style={{ fontSize: '0.82rem', color: '#B45309', margin: '2px 0 0 0' }}>
                      {checkInResult.message || 'This attendee has already completed check-in for this event.'}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.75rem', padding: '0.75rem', backgroundColor: '#FEF3C7', borderRadius: '6px' }}>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#92400E', display: 'block', fontWeight: 600 }}>ATTENDEE</span>
                    <span style={{ fontSize: '0.88rem', color: '#78350F', fontWeight: 700 }}>{checkInResult.attendee_name || 'Attendee'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#92400E', display: 'block', fontWeight: 600 }}>TICKET ID</span>
                    <span style={{ fontSize: '0.88rem', color: '#78350F', fontWeight: 700, fontFamily: 'monospace' }}>{checkInResult.ticket_id}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#92400E', display: 'block', fontWeight: 600 }}>CHECK-IN DATE</span>
                    <span style={{ fontSize: '0.88rem', color: '#78350F' }}>{checkInResult.check_in_date || 'Today'}</span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#92400E', display: 'block', fontWeight: 600 }}>CHECK-IN TIME</span>
                    <span style={{ fontSize: '0.88rem', color: '#78350F' }}>{checkInResult.check_in_time || 'Recorded'}</span>
                  </div>
                </div>

                <div style={{ marginTop: '0.875rem', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={handleResetCheckIn}
                    className="btn btn-secondary"
                    style={{ backgroundColor: '#FFFFFF', borderColor: '#FCD34D', color: '#92400E' }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* INVALID TICKET (RED ERROR CARD) */}
            {checkInResult.status === 'INVALID' && (
              <div style={{ 
                backgroundColor: '#FEF2F2', 
                border: '1.5px solid #F87171', 
                borderRadius: '10px', 
                padding: '1.25rem',
                boxShadow: '0 2px 4px rgba(239, 68, 68, 0.08)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <XCircle size={24} style={{ color: '#DC2626' }} />
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#991B1B', margin: 0 }}>
                      Invalid Ticket!
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: '#B91C1C', margin: '2px 0 0 0' }}>
                      No registration found for ticket ID <strong>{checkInResult.ticket_id || ticketInput}</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* REGISTRATION CANCELLED (RED ERROR CARD) */}
            {checkInResult.status === 'REGISTRATION_CANCELLED' && (
              <div style={{ 
                backgroundColor: '#FEF2F2', 
                border: '1.5px solid #F87171', 
                borderRadius: '10px', 
                padding: '1.25rem',
                boxShadow: '0 2px 4px rgba(239, 68, 68, 0.08)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <XCircle size={24} style={{ color: '#DC2626' }} />
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#991B1B', margin: 0 }}>
                      Registration Cancelled!
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: '#B91C1C', margin: '2px 0 0 0' }}>
                      This ticket cannot be used for event entry. Registration for <strong>{checkInResult.attendee_name || 'the attendee'}</strong> was cancelled.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* CANCELLED TICKET (RED ERROR CARD) */}
            {checkInResult.status === 'TICKET_CANCELLED' && (
              <div style={{ 
                backgroundColor: '#FEF2F2', 
                border: '1.5px solid #F87171', 
                borderRadius: '10px', 
                padding: '1.25rem',
                boxShadow: '0 2px 4px rgba(239, 68, 68, 0.08)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <XCircle size={24} style={{ color: '#DC2626' }} />
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#991B1B', margin: 0 }}>
                      Cancelled Ticket!
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: '#B91C1C', margin: '2px 0 0 0' }}>
                      Entry is not permitted. Ticket <strong>{checkInResult.ticket_id}</strong> has been cancelled by the administrator.
                    </p>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}
      </div>

      {/* =========================================================
          4. ATTENDEE REGISTRATION & ATTENDANCE LIST TABLE
          ========================================================= */}
      <div className="attendance-table-card">
        {/* Table Header & Controls */}
        <div className="attendance-table-header">
          <div className="attendance-table-title-group">
            <h2 className="attendance-table-title">Attendee Registration & Attendance List</h2>
            <span className="attendance-total-badge">
              {filteredAttendees.length} Delegates
            </span>
          </div>

          <div className="attendance-table-controls" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {/* Search Input */}
            <div className="attendance-search-box">
              <Search size={15} className="control-icon" />
              <input
                type="text"
                placeholder="Search name, email, ticket..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="attendance-control-input"
              />
            </div>

            {/* Filter by Ticket Type */}
            <select
              value={selectedTicketType}
              onChange={(e) => setSelectedTicketType(e.target.value)}
              className="attendance-control-select"
            >
              <option value="">All Ticket Types</option>
              <option value="General Admission">General Admission</option>
              <option value="VIP Pass">VIP Pass</option>
              <option value="Keynote Speaker">Keynote Speaker</option>
              <option value="Early Bird">Early Bird</option>
            </select>

            {/* Filter by Registration Status */}
            <select
              value={selectedRegStatus}
              onChange={(e) => setSelectedRegStatus(e.target.value)}
              className="attendance-control-select"
            >
              <option value="">Registration: All</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            {/* Filter by Check-In Status */}
            <select
              value={selectedCheckInStatus}
              onChange={(e) => setSelectedCheckInStatus(e.target.value)}
              className="attendance-control-select"
            >
              <option value="">Check-in: All</option>
              <option value="Checked In">Checked In</option>
              <option value="Not Checked In">Not Checked In</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Table Body */}
        <div className="attendance-table-wrapper">
          <table className="attendance-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th>ATTENDEE NAME</th>
                <th>TICKET ID</th>
                <th>EVENT NAME</th>
                <th>TICKET TYPE</th>
                <th>REGISTERED DATE</th>
                <th>REGISTRATION STATUS</th>
                <th>CHECK-IN STATUS</th>
                <th style={{ textAlign: 'right', width: '140px' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loadingData ? (
                <tr>
                  <td colSpan={9} className="attendance-empty-cell">
                    <div className="attendance-loading-inline">
                      <span className="loading-spinner"></span>
                      <span>Loading delegate records from MySQL...</span>
                    </div>
                  </td>
                </tr>
              ) : pagedAttendees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="attendance-empty-cell">
                    No delegates found matching the applied filters.
                  </td>
                </tr>
              ) : (
                pagedAttendees.map((att, idx) => {
                  const serialNum = (currentPage - 1) * pageSize + idx + 1;
                  const isCheckedIn = (att.check_in_status || att.status) === 'Checked In';
                  const isCancelled = att.status === 'Cancelled';
                  const avatar = getAvatarStyle(att.name);
                  const isVIP = (att.ticket_type || '').toLowerCase().includes('vip') || (att.ticket_type || '').toLowerCase().includes('speaker');

                  return (
                    <tr key={att.id || idx} className="attendance-row">
                      <td className="cell-serial">{serialNum}</td>
                      <td className="cell-attendee-info">
                        <div className="attendee-flex">
                          <div 
                            className="attendee-avatar-circle"
                            style={{ 
                              backgroundColor: avatar.bg,
                              color: avatar.text
                            }}
                          >
                            {getInitials(att.name)}
                          </div>
                          <div className="attendee-text-block">
                            <span className="attendee-name-text">{att.name}</span>
                            <span className="attendee-email-text">{att.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="cell-ticket-id">
                        <span style={{ 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          gap: '4px', 
                          padding: '3px 8px', 
                          borderRadius: '6px', 
                          fontSize: '0.78rem', 
                          fontWeight: 700, 
                          fontFamily: 'monospace',
                          backgroundColor: '#F1F5F9',
                          color: '#1E293B',
                          border: '1px solid #E2E8F0'
                        }}>
                          <TicketIcon size={12} style={{ color: '#4F46E5' }} />
                          <span>{att.ticket_id || att.ticket_number || `EVT${att.id + 1000}`}</span>
                        </span>
                      </td>
                      <td className="cell-event-name">
                        {att.event_name || (att.event ? `Event #${att.event}` : 'Tech Conference 2026')}
                      </td>
                      <td className="cell-ticket-type">
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          backgroundColor: isVIP ? '#F3E8FF' : '#EFF6FF',
                          color: isVIP ? '#7E22CE' : '#2563EB',
                          border: `1px solid ${isVIP ? '#E9D5FF' : '#DBEAFE'}`
                        }}>
                          {att.ticket_type || 'General Admission'}
                        </span>
                      </td>
                      <td className="cell-reg-date">
                        {att.created_at ? new Date(att.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : 'Oct 31, 2026'}
                      </td>
                      {/* Registration Status */}
                      <td>
                        {isCancelled ? (
                          <span style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '4px', 
                            padding: '2px 8px', 
                            borderRadius: '12px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700,
                            backgroundColor: '#FEE2E2', 
                            color: '#B91C1C',
                            border: '1px solid #FCA5A5'
                          }}>
                            Cancelled
                          </span>
                        ) : (
                          <span style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '4px', 
                            padding: '2px 8px', 
                            borderRadius: '12px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700,
                            backgroundColor: '#DBEAFE', 
                            color: '#1D4ED8',
                            border: '1px solid #93C5FD'
                          }}>
                            Confirmed
                          </span>
                        )}
                      </td>
                      {/* Check-In Status */}
                      <td>
                        {isCheckedIn ? (
                          <span style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '5px', 
                            padding: '3px 9px', 
                            borderRadius: '12px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700,
                            backgroundColor: '#DCFCE7', 
                            color: '#15803D',
                            border: '1px solid #86EFAC'
                          }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16A34A' }}></span>
                            Checked In
                          </span>
                        ) : isCancelled ? (
                          <span style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '5px', 
                            padding: '3px 9px', 
                            borderRadius: '12px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700,
                            backgroundColor: '#FEE2E2', 
                            color: '#B91C1C',
                            border: '1px solid #FCA5A5'
                          }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#DC2626' }}></span>
                            Cancelled
                          </span>
                        ) : (
                          <span style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '5px', 
                            padding: '3px 9px', 
                            borderRadius: '12px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700,
                            backgroundColor: '#FEF3C7', 
                            color: '#B45309',
                            border: '1px solid #FCD34D'
                          }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#D97706' }}></span>
                            Not Checked In
                          </span>
                        )}
                      </td>
                      {/* Action Buttons */}
                      <td className="cell-actions" style={{ textAlign: 'right' }}>
                        <div className="action-buttons-group">
                          {/* View Ticket */}
                          <button
                            className="btn-action-icon"
                            onClick={() => setViewingTicket(att)}
                            title="View Digital Ticket"
                            style={{ color: '#4F46E5' }}
                          >
                            <TicketIcon size={15} />
                          </button>

                          {/* Quick Check-in (if not already checked in & not cancelled) */}
                          {!isCheckedIn && !isCancelled && (
                            <button
                              className="btn-action-icon"
                              onClick={() => handleTableQuickCheckIn(att)}
                              title="Quick Check-In Delegate"
                              style={{ color: '#16A34A' }}
                            >
                              <UserCheck size={15} />
                            </button>
                          )}

                          {/* Edit Attendee */}
                          <button
                            className="btn-action-icon"
                            onClick={() => handleOpenEditModal(att)}
                            title="Edit Attendee Information"
                          >
                            <Edit2 size={15} />
                          </button>

                          {/* Cancel Registration */}
                          {!isCancelled && (
                            <button
                              className="btn-action-icon btn-action-cancel"
                              onClick={() => setCancellingAttendee(att)}
                              title="Cancel Attendee Registration"
                              style={{ color: '#EF4444' }}
                            >
                              <UserX size={15} />
                            </button>
                          )}

                          {/* Delete Attendee */}
                          <button
                            className="btn-action-icon btn-action-delete"
                            onClick={() => setDeletingAttendee(att)}
                            title="Delete Attendee"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredAttendees.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* =========================================================
          5. MODALS (REGISTER, EDIT, CANCEL, DELETE, VIEW TICKET)
          ========================================================= */}

      {/* REGISTER ATTENDEE MODAL */}
      {isRegisterModalOpen && (
        <Modal
          isOpen={isRegisterModalOpen}
          onClose={() => setIsRegisterModalOpen(false)}
          title="Register New Attendee"
        >
          <form onSubmit={handleRegisterSubmit}>
            {registerError && (
              <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#DC2626', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem', display: 'flex', gap: '6px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{registerError}</span>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  required
                  value={registerForm.name}
                  onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                  placeholder="e.g. Sai Kumar"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address *</label>
                <input
                  type="email"
                  required
                  value={registerForm.email}
                  onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                  placeholder="e.g. sai@example.com"
                  className="form-input"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Phone Number *</label>
                <input
                  type="text"
                  required
                  value={registerForm.phone}
                  onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })}
                  placeholder="e.g. 9876543210"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Event Assignment *</label>
                <select
                  required
                  value={registerForm.event}
                  onChange={(e) => setRegisterForm({ ...registerForm, event: e.target.value })}
                  className="form-select"
                >
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Category / Ticket Tier</label>
                <select
                  value={registerForm.category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    setRegisterForm({
                      ...registerForm,
                      category: cat,
                      ticket_type: cat === 'VIP' ? 'VIP Pass' : (cat === 'Speaker' ? 'Keynote Speaker' : 'General Admission')
                    });
                  }}
                  className="form-select"
                >
                  <option value="General">General Admission</option>
                  <option value="VIP">VIP Pass</option>
                  <option value="Speaker">Keynote Speaker</option>
                  <option value="Guest">Special Guest</option>
                  <option value="Sponsor">Corporate Sponsor</option>
                  <option value="Volunteer">Volunteer</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Dietary Requirements</label>
                <input
                  type="text"
                  value={registerForm.dietary_requirements}
                  onChange={(e) => setRegisterForm({ ...registerForm, dietary_requirements: e.target.value })}
                  placeholder="e.g. Vegetarian, Gluten Free"
                  className="form-input"
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsRegisterModalOpen(false)}
                disabled={isRegisterSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isRegisterSubmitting}
              >
                {isRegisterSubmitting ? 'Registering...' : 'Register Attendee & Issue Ticket'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* EDIT ATTENDEE MODAL */}
      {isEditModalOpen && (
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          title="Edit Attendee Information"
        >
          <form onSubmit={handleEditSubmit}>
            {editError && (
              <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#DC2626', padding: '0.75rem', borderRadius: '6px', marginBottom: '1rem' }}>
                {editError}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                className="form-input"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label className="form-label">Email Address *</label>
              <input
                type="email"
                className="form-input"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label className="form-label">Phone Number *</label>
              <input
                type="text"
                className="form-input"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label className="form-label">Event Assignment *</label>
              <select
                className="form-select"
                value={editForm.event}
                onChange={(e) => setEditForm({ ...editForm, event: e.target.value })}
                required
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label className="form-label">Ticket Type</label>
              <select
                className="form-select"
                value={editForm.ticket_type}
                onChange={(e) => setEditForm({ ...editForm, ticket_type: e.target.value })}
              >
                <option value="General Admission">General Admission</option>
                <option value="VIP Pass">VIP Pass</option>
                <option value="Keynote Speaker">Keynote Speaker</option>
                <option value="Early Bird">Early Bird</option>
              </select>
            </div>

            <div className="modal-actions" style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsEditModalOpen(false)}
                disabled={isEditSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isEditSubmitting}
              >
                {isEditSubmitting ? 'Saving Changes...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* CANCEL REGISTRATION CONFIRMATION MODAL */}
      {cancellingAttendee && (
        <Modal
          isOpen={true}
          onClose={() => setCancellingAttendee(null)}
          title="Cancel Attendee Registration"
        >
          <div style={{ padding: '0.5rem 0' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ 
                width: '44px', 
                height: '44px', 
                borderRadius: '10px', 
                backgroundColor: '#FEE2E2', 
                color: '#EF4444', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <UserX size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#1E293B', marginBottom: '0.25rem' }}>
                  Are you sure you want to cancel this attendee's registration?
                </h3>
                <p style={{ fontSize: '0.875rem', color: '#64748B', lineHeight: 1.5 }}>
                  Cancelling the registration for <strong>{cancellingAttendee.name}</strong> (Ticket ID: {cancellingAttendee.ticket_id || cancellingAttendee.ticket_number || 'EVT'}) will mark their ticket as <strong>CANCELLED</strong>. They will no longer be permitted entry to <strong>{cancellingAttendee.event_name || 'the event'}</strong>.
                </p>
              </div>
            </div>

            {isCancellingCheckedIn && (
              <div style={{ 
                backgroundColor: '#FEF3C7', 
                border: '1px solid #FDE68A', 
                borderRadius: '8px', 
                padding: '0.875rem', 
                marginBottom: '1.25rem',
                display: 'flex',
                gap: '0.75rem',
                alignItems: 'flex-start'
              }}>
                <ShieldAlert size={20} style={{ color: '#D97706', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.85rem', color: '#92400E' }}>
                  <strong>Controlled Cancellation Notice:</strong> This attendee has already completed check-in. Cancellation requires explicit administrative override to preserve the attendance audit trail in MySQL.
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCancellingAttendee(null)}
                disabled={isCancelling}
              >
                Keep Registration
              </button>
              <button
                type="button"
                className="btn btn-danger"
                style={{ backgroundColor: '#EF4444', borderColor: '#EF4444', color: '#FFFFFF' }}
                onClick={() => handleConfirmCancelRegistration(isCancellingCheckedIn)}
                disabled={isCancelling}
              >
                {isCancelling ? 'Processing...' : isCancellingCheckedIn ? 'Confirm Administrative Override' : 'Yes, Cancel Registration'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* DELETE ATTENDEE MODAL */}
      <ConfirmModal
        isOpen={!!deletingAttendee}
        title="Delete Attendee"
        message={deletingAttendee ? `Are you sure you want to delete "${deletingAttendee.name}"? This action cannot be undone.` : ''}
        confirmText="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingAttendee(null)}
        isDestructive={true}
      />

      {/* VIEW DIGITAL TICKET MODAL */}
      {viewingTicket && (
        <Modal
          isOpen={true}
          onClose={() => setViewingTicket(null)}
          title={`Digital Event Ticket — ${viewingTicket.ticket_id || viewingTicket.ticket_number || 'EVT'}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1rem 0' }}>
            <DigitalTicketCard
              ticket={{
                ticket_id: viewingTicket.ticket_id || viewingTicket.ticket_number || `EVT${viewingTicket.id + 1000}`,
                attendee_name: viewingTicket.name,
                attendee_email: viewingTicket.email,
                event_name: viewingTicket.event_name || 'EventSphere Conference 2026',
                venue_name: viewingTicket.venue_name || 'Campus Auditorium',
                category: viewingTicket.category || viewingTicket.ticket_type || 'General',
                status: viewingTicket.status === 'Cancelled' ? 'CANCELLED' : (viewingTicket.check_in_status === 'Checked In' ? 'USED' : 'VALID'),
                qr_token: viewingTicket.ticket_details?.qr_token || viewingTicket.ticket_id || viewingTicket.ticket_number || 'EVT1001',
                registration_date: viewingTicket.registration_date || viewingTicket.created_at,
              }}
            />
          </div>
        </Modal>
      )}

    </div>
  );
}
