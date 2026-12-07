import React, { useState, useEffect, useMemo } from 'react';
import { 
  Bell, 
  Mail, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  RefreshCw, 
  Search, 
  Filter, 
  Send, 
  Eye, 
  RotateCcw, 
  Calendar, 
  User, 
  DollarSign, 
  FileText, 
  X,
  Play,
  Check,
  AlertCircle
} from 'lucide-react';
import { api, formatApiError } from '../api/api';

export default function Notifications({ globalSearch = '', setActiveTab }) {
  const [notifications, setNotifications] = useState([]);
  const [events, setEvents] = useState([]);
  const [statusStats, setStatusStats] = useState({
    total_notifications: 0,
    sent_notifications: 0,
    pending_notifications: 0,
    failed_notifications: 0,
    delivery_rate_percent: 100,
    by_type: {}
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState(globalSearch);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');

  // Modals
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isComposeModalOpen, setIsComposeModalOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState('html'); // 'html' or 'text'

  // Compose form state
  const [composeForm, setComposeForm] = useState({
    recipient_email: '',
    recipient_name: '',
    subject: '',
    notification_type: 'General Event Notification',
    message: '',
    event_id: '',
  });

  // Reminder trigger form state
  const [reminderConfig, setReminderConfig] = useState({
    days: '7, 3, 1',
    dry_run: false,
    force: false,
  });
  const [reminderResults, setReminderResults] = useState(null);

  useEffect(() => {
    if (globalSearch) {
      setSearchTerm(globalSearch);
    }
  }, [globalSearch]);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [notifsRes, statsRes, eventsRes] = await Promise.all([
        api.getNotifications(),
        api.getNotificationStatus(),
        api.getEvents()
      ]);

      const notifsList = Array.isArray(notifsRes) ? notifsRes : (notifsRes?.results || []);
      const eventsList = Array.isArray(eventsRes) ? eventsRes : (eventsRes?.results || []);

      setNotifications(notifsList);
      if (statsRes) {
        setStatusStats(statsRes);
      }
      setEvents(eventsList);
    } catch (err) {
      setError(formatApiError(err, 'Failed to load notifications data'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRetry = async (notificationId) => {
    setActionLoading(true);
    try {
      const res = await api.retryNotification(notificationId);
      showToast(res.message || 'Notification retried successfully', 'success');
      loadData();
      if (selectedNotification && selectedNotification.id === notificationId) {
        setSelectedNotification(res.notification);
      }
    } catch (err) {
      showToast(formatApiError(err, 'Failed to retry notification delivery'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleTriggerReminders = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    setReminderResults(null);
    try {
      const daysArray = reminderConfig.days
        .split(',')
        .map(d => parseInt(d.trim(), 10))
        .filter(n => !isNaN(n));

      const payload = {
        days: daysArray.length > 0 ? daysArray : [7, 3, 1],
        dry_run: reminderConfig.dry_run,
        force: reminderConfig.force,
      };

      const res = await api.triggerReminders(payload);
      setReminderResults(res.results);
      showToast(res.message || 'Reminders processed successfully', 'success');
      loadData();
    } catch (err) {
      showToast(formatApiError(err, 'Failed to trigger event reminders'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleComposeSubmit = async (e) => {
    e.preventDefault();
    if (!composeForm.recipient_email || !composeForm.subject || !composeForm.message) {
      showToast('Please fill in recipient email, subject, and message.', 'error');
      return;
    }

    setActionLoading(true);
    try {
      const payload = {
        recipient_email: composeForm.recipient_email,
        recipient_name: composeForm.recipient_name,
        subject: composeForm.subject,
        notification_type: composeForm.notification_type,
        message: composeForm.message,
        event: composeForm.event_id ? parseInt(composeForm.event_id, 10) : null,
      };

      await api.createNotification(payload);
      showToast('Notification dispatched successfully!', 'success');
      setIsComposeModalOpen(false);
      setComposeForm({
        recipient_email: '',
        recipient_name: '',
        subject: '',
        notification_type: 'General Event Notification',
        message: '',
        event_id: '',
      });
      loadData();
    } catch (err) {
      showToast(formatApiError(err, 'Failed to dispatch custom notification'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Filtered notifications
  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      // Type filter
      if (typeFilter !== 'all' && n.notification_type?.toLowerCase() !== typeFilter.toLowerCase()) {
        return false;
      }
      // Status filter
      if (statusFilter !== 'all' && n.delivery_status?.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      // Event filter
      if (eventFilter !== 'all' && String(n.event) !== String(eventFilter)) {
        return false;
      }
      // Search
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesSubject = n.subject?.toLowerCase().includes(term);
        const matchesEmail = n.recipient_email?.toLowerCase().includes(term);
        const matchesName = n.recipient_name?.toLowerCase().includes(term);
        const matchesMsg = n.message?.toLowerCase().includes(term);
        const matchesType = n.notification_type?.toLowerCase().includes(term);
        if (!matchesSubject && !matchesEmail && !matchesName && !matchesMsg && !matchesType) {
          return false;
        }
      }
      return true;
    });
  }, [notifications, typeFilter, statusFilter, eventFilter, searchTerm]);

  const getStatusBadge = (status) => {
    switch ((status || '').toLowerCase()) {
      case 'sent':
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 10px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
            backgroundColor: 'rgba(34, 197, 94, 0.15)',
            color: '#4ade80',
            border: '1px solid rgba(34, 197, 94, 0.3)'
          }}>
            <CheckCircle size={12} /> Sent
          </span>
        );
      case 'failed':
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 10px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
            backgroundColor: 'rgba(239, 68, 68, 0.15)',
            color: '#f87171',
            border: '1px solid rgba(239, 68, 68, 0.3)'
          }}>
            <AlertTriangle size={12} /> Failed
          </span>
        );
      case 'pending':
      default:
        return (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 10px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            color: '#fbbf24',
            border: '1px solid rgba(245, 158, 11, 0.3)'
          }}>
            <Clock size={12} /> Pending
          </span>
        );
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'Attendee Registration':
        return <User size={15} style={{ color: '#38bdf8' }} />;
      case 'Event Reminder':
        return <Calendar size={15} style={{ color: '#fbbf24' }} />;
      case 'Expense Approved':
        return <CheckCircle size={15} style={{ color: '#4ade80' }} />;
      case 'Expense Rejected':
        return <AlertTriangle size={15} style={{ color: '#f87171' }} />;
      default:
        return <Mail size={15} style={{ color: '#94a3b8' }} />;
    }
  };

  return (
    <div style={{ padding: '24px 32px', maxWidth: '1440px', margin: '0 auto', color: '#f1f5f9' }}>
      {/* Toast Alert */}
      {toastMessage && (
        <div style={{
          position: 'fixed',
          top: '24px',
          right: '24px',
          zIndex: 9999,
          padding: '12px 20px',
          borderRadius: '8px',
          backgroundColor: toastMessage.type === 'success' ? '#166534' : '#991b1b',
          color: '#ffffff',
          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '14px',
          fontWeight: 500,
          border: '1px solid rgba(255,255,255,0.2)'
        }}>
          {toastMessage.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
          <span>{toastMessage.message}</span>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ 
              width: '40px', 
              height: '40px', 
              borderRadius: '10px', 
              background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
            }}>
              <Bell size={22} color="#ffffff" />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: '#ffffff' }}>
                Workflow Automation & Notifications
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94a3b8' }}>
                Automated email delivery, attendee confirmations, upcoming event reminders, and expense alerts.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setIsReminderModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              backgroundColor: '#1e293b',
              color: '#38bdf8',
              border: '1px solid #334155',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            <Clock size={16} />
            <span>Schedule Reminders</span>
          </button>

          <button
            onClick={() => setIsComposeModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)',
              transition: 'all 0.2s'
            }}
          >
            <Mail size={16} />
            <span>Compose Notification</span>
          </button>

          <button
            onClick={loadData}
            title="Refresh Notification Records"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '38px',
              height: '38px',
              borderRadius: '8px',
              backgroundColor: '#1e293b',
              color: '#94a3b8',
              border: '1px solid #334155',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* KPI Cards (4 Cards) */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', 
        gap: '16px', 
        marginBottom: '24px' 
      }}>
        {/* Total Notifications */}
        <div style={{
          backgroundColor: '#1e293b',
          borderRadius: '12px',
          padding: '20px',
          border: '1px solid #334155',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 500 }}>Total Dispatches</span>
            <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#38bdf8' }}>
              <Mail size={18} />
            </div>
          </div>
          <div style={{ marginTop: '12px' }}>
            <div style={{ fontSize: '28px', fontWeight: 700, color: '#f8fafc' }}>
              {statusStats.total_notifications}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
              Overall notification log entries
            </div>
          </div>
        </div>

        {/* Successfully Sent */}
        <div style={{
          backgroundColor: '#1e293b',
          borderRadius: '12px',
          padding: '20px',
          border: '1px solid #334155',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 500 }}>Delivered / Sent</span>
            <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: 'rgba(34, 197, 94, 0.1)', color: '#4ade80' }}>
              <CheckCircle size={18} />
            </div>
          </div>
          <div style={{ marginTop: '12px' }}>
            <div style={{ fontSize: '28px', fontWeight: 700, color: '#4ade80' }}>
              {statusStats.sent_notifications}
            </div>
            <div style={{ fontSize: '12px', color: '#86efac', marginTop: '4px' }}>
              {statusStats.delivery_rate_percent}% delivery success rate
            </div>
          </div>
        </div>

        {/* Pending Delivery */}
        <div style={{
          backgroundColor: '#1e293b',
          borderRadius: '12px',
          padding: '20px',
          border: '1px solid #334155',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 500 }}>Queued / Pending</span>
            <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: 'rgba(245, 158, 11, 0.1)', color: '#fbbf24' }}>
              <Clock size={18} />
            </div>
          </div>
          <div style={{ marginTop: '12px' }}>
            <div style={{ fontSize: '28px', fontWeight: 700, color: '#fbbf24' }}>
              {statusStats.pending_notifications}
            </div>
            <div style={{ fontSize: '12px', color: '#fde68a', marginTop: '4px' }}>
              Awaiting transmission or retry
            </div>
          </div>
        </div>

        {/* Delivery Failures */}
        <div style={{
          backgroundColor: '#1e293b',
          borderRadius: '12px',
          padding: '20px',
          border: '1px solid #334155',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#94a3b8', fontWeight: 500 }}>Failed Attempts</span>
            <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#f87171' }}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div style={{ marginTop: '12px' }}>
            <div style={{ fontSize: '28px', fontWeight: 700, color: '#f87171' }}>
              {statusStats.failed_notifications}
            </div>
            <div style={{ fontSize: '12px', color: '#fca5a5', marginTop: '4px' }}>
              {statusStats.failed_notifications > 0 ? 'Retry action available' : 'Zero delivery errors'}
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{
        backgroundColor: '#1e293b',
        borderRadius: '12px',
        padding: '16px 20px',
        border: '1px solid #334155',
        marginBottom: '20px',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '12px',
        alignItems: 'center'
      }}>
        {/* Search */}
        <div style={{
          position: 'relative',
          flex: '1 1 240px',
          minWidth: '220px'
        }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input
            type="text"
            placeholder="Search subject, recipient email, name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px 8px 36px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none'
            }}
          />
        </div>

        {/* Type Filter */}
        <div style={{ flex: '0 1 200px', minWidth: '160px' }}>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none'
            }}
          >
            <option value="all">All Types</option>
            <option value="Attendee Registration">Attendee Registration</option>
            <option value="Event Reminder">Event Reminder</option>
            <option value="Expense Approved">Expense Approved</option>
            <option value="Expense Rejected">Expense Rejected</option>
            <option value="General Event Notification">General Notification</option>
          </select>
        </div>

        {/* Status Filter */}
        <div style={{ flex: '0 1 150px', minWidth: '130px' }}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none'
            }}
          >
            <option value="all">All Statuses</option>
            <option value="Sent">Sent</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        {/* Event Filter */}
        <div style={{ flex: '0 1 200px', minWidth: '160px' }}>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none'
            }}
          >
            <option value="all">All Events</option>
            {events.map(ev => (
              <option key={ev.id} value={ev.id}>{ev.name}</option>
            ))}
          </select>
        </div>

        {/* Clear Filters */}
        {(searchTerm || typeFilter !== 'all' || statusFilter !== 'all' || eventFilter !== 'all') && (
          <button
            onClick={() => {
              setSearchTerm('');
              setTypeFilter('all');
              setStatusFilter('all');
              setEventFilter('all');
            }}
            style={{
              padding: '8px 14px',
              backgroundColor: 'transparent',
              color: '#94a3b8',
              border: '1px dashed #475569',
              borderRadius: '8px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Main Table */}
      <div style={{
        backgroundColor: '#1e293b',
        borderRadius: '12px',
        border: '1px solid #334155',
        overflow: 'hidden',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.2)'
      }}>
        {loading ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: '#94a3b8' }}>
            <RefreshCw size={32} className="spin" style={{ margin: '0 auto 12px' }} />
            <p style={{ margin: 0 }}>Loading notification records...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: '#94a3b8' }}>
            <Mail size={40} style={{ margin: '0 auto 12px', color: '#475569' }} />
            <p style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 600, color: '#f1f5f9' }}>
              No notifications found
            </p>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
              Try adjusting your search query or trigger automated event reminders.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#0f172a', borderBottom: '1px solid #334155', color: '#94a3b8' }}>
                  <th style={{ padding: '14px 20px', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '14px 20px', fontWeight: 600 }}>Type & Subject</th>
                  <th style={{ padding: '14px 20px', fontWeight: 600 }}>Recipient</th>
                  <th style={{ padding: '14px 20px', fontWeight: 600 }}>Event</th>
                  <th style={{ padding: '14px 20px', fontWeight: 600 }}>Date</th>
                  <th style={{ padding: '14px 20px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredNotifications.map((n) => (
                  <tr 
                    key={n.id}
                    style={{ 
                      borderBottom: '1px solid #334155',
                      transition: 'background-color 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.02)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    {/* Status */}
                    <td style={{ padding: '14px 20px', whiteSpace: 'nowrap' }}>
                      {getStatusBadge(n.delivery_status)}
                    </td>

                    {/* Type & Subject */}
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {getTypeIcon(n.notification_type)}
                        <span style={{ 
                          fontSize: '11px', 
                          fontWeight: 600, 
                          color: '#94a3b8', 
                          textTransform: 'uppercase', 
                          letterSpacing: '0.5px' 
                        }}>
                          {n.notification_type}
                        </span>
                      </div>
                      <div style={{ 
                        marginTop: '4px', 
                        fontWeight: 600, 
                        color: '#f8fafc',
                        maxWidth: '360px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {n.subject}
                      </div>
                      {n.error_message && (
                        <div style={{ fontSize: '11px', color: '#f87171', marginTop: '3px' }}>
                          Err: {n.error_message}
                        </div>
                      )}
                    </td>

                    {/* Recipient */}
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ fontWeight: 500, color: '#f1f5f9' }}>
                        {n.recipient_name || 'Attendee / User'}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        {n.recipient_email}
                      </div>
                    </td>

                    {/* Event */}
                    <td style={{ padding: '14px 20px', color: '#cbd5e1' }}>
                      {n.event_name ? (
                        <span style={{ 
                          display: 'inline-block',
                          maxWidth: '180px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          {n.event_name}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b' }}>General / N/A</span>
                      )}
                    </td>

                    {/* Date */}
                    <td style={{ padding: '14px 20px', whiteSpace: 'nowrap', color: '#94a3b8', fontSize: '12px' }}>
                      {n.sent_date ? (
                        <div>
                          <div>{new Date(n.sent_date).toLocaleDateString()}</div>
                          <div style={{ color: '#64748b' }}>{new Date(n.sent_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                      ) : (
                        <div>
                          <div>{new Date(n.created_at).toLocaleDateString()}</div>
                          <div style={{ color: '#64748b' }}>Created</div>
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '14px 20px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button
                          onClick={() => {
                            setSelectedNotification(n);
                            setIsDetailModalOpen(true);
                          }}
                          title="View Details"
                          style={{
                            padding: '6px 10px',
                            backgroundColor: '#334155',
                            color: '#f8fafc',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '12px'
                          }}
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>

                        {(n.delivery_status === 'Failed' || n.delivery_status === 'Pending') && (
                          <button
                            onClick={() => handleRetry(n.id)}
                            disabled={actionLoading}
                            title="Retry Transmission"
                            style={{
                              padding: '6px 10px',
                              backgroundColor: 'rgba(59, 130, 246, 0.2)',
                              color: '#60a5fa',
                              border: '1px solid rgba(59, 130, 246, 0.4)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '12px'
                            }}
                          >
                            <RotateCcw size={13} />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* DETAIL PREVIEW MODAL */}
      {/* ==================================================================== */}
      {isDetailModalOpen && selectedNotification && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#1e293b',
            borderRadius: '16px',
            border: '1px solid #334155',
            width: '100%',
            maxWidth: '750px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#0f172a'
            }}>
              <div>
                <span style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}>
                  {selectedNotification.notification_type}
                </span>
                <h3 style={{ margin: '4px 0 0', fontSize: '18px', color: '#f8fafc', fontWeight: 600 }}>
                  {selectedNotification.subject}
                </h3>
              </div>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer'
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              {/* Metadata Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                marginBottom: '20px',
                padding: '16px',
                backgroundColor: '#0f172a',
                borderRadius: '8px',
                border: '1px solid #334155',
                fontSize: '13px'
              }}>
                <div>
                  <span style={{ color: '#64748b' }}>Recipient:</span>
                  <div style={{ color: '#f8fafc', fontWeight: 500, marginTop: '2px' }}>
                    {selectedNotification.recipient_name ? `${selectedNotification.recipient_name} ` : ''}
                    &lt;{selectedNotification.recipient_email}&gt;
                  </div>
                </div>

                <div>
                  <span style={{ color: '#64748b' }}>Delivery Status:</span>
                  <div style={{ marginTop: '2px' }}>
                    {getStatusBadge(selectedNotification.delivery_status)}
                  </div>
                </div>

                <div>
                  <span style={{ color: '#64748b' }}>Event:</span>
                  <div style={{ color: '#f8fafc', fontWeight: 500, marginTop: '2px' }}>
                    {selectedNotification.event_name || 'General Event'}
                  </div>
                </div>

                <div>
                  <span style={{ color: '#64748b' }}>Timestamp:</span>
                  <div style={{ color: '#f8fafc', fontWeight: 500, marginTop: '2px' }}>
                    {selectedNotification.sent_date 
                      ? new Date(selectedNotification.sent_date).toLocaleString() 
                      : new Date(selectedNotification.created_at).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Error banner if failed */}
              {selectedNotification.delivery_status === 'Failed' && (
                <div style={{
                  padding: '12px 16px',
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '8px',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#f87171', fontSize: '13px' }}>
                    <AlertTriangle size={16} />
                    <span>Error: {selectedNotification.error_message || 'Transmission failed.'}</span>
                  </div>
                  <button
                    onClick={() => handleRetry(selectedNotification.id)}
                    disabled={actionLoading}
                    style={{
                      padding: '5px 12px',
                      backgroundColor: '#ef4444',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Retry Now
                  </button>
                </div>
              )}

              {/* Content Preview Tabs */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', borderBottom: '1px solid #334155' }}>
                <button
                  onClick={() => setPreviewTab('html')}
                  style={{
                    padding: '8px 16px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: previewTab === 'html' ? '2px solid #3b82f6' : '2px solid transparent',
                    color: previewTab === 'html' ? '#60a5fa' : '#94a3b8',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  HTML Template View
                </button>
                <button
                  onClick={() => setPreviewTab('text')}
                  style={{
                    padding: '8px 16px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: previewTab === 'text' ? '2px solid #3b82f6' : '2px solid transparent',
                    color: previewTab === 'text' ? '#60a5fa' : '#94a3b8',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Plain-Text View
                </button>
              </div>

              {previewTab === 'html' && selectedNotification.html_message ? (
                <div style={{
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  backgroundColor: '#0f172a'
                }}>
                  <iframe
                    title="Notification Preview"
                    srcDoc={selectedNotification.html_message}
                    style={{
                      width: '100%',
                      height: '380px',
                      border: 'none',
                      backgroundColor: '#0f172a'
                    }}
                  />
                </div>
              ) : (
                <pre style={{
                  padding: '16px',
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#e2e8f0',
                  fontSize: '13px',
                  lineHeight: '1.6',
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'monospace'
                }}>
                  {selectedNotification.message}
                </pre>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '16px 24px',
              borderTop: '1px solid #334155',
              display: 'flex',
              justifyContent: 'flex-end',
              backgroundColor: '#0f172a'
            }}>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#334155',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* COMPOSE NOTIFICATION MODAL */}
      {/* ==================================================================== */}
      {isComposeModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#1e293b',
            borderRadius: '16px',
            border: '1px solid #334155',
            width: '100%',
            maxWidth: '600px',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
          }}>
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#0f172a'
            }}>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', fontWeight: 600 }}>
                Compose Event Notification
              </h3>
              <button
                onClick={() => setIsComposeModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleComposeSubmit} style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                    Recipient Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="attendee@example.com"
                    value={composeForm.recipient_email}
                    onChange={(e) => setComposeForm({ ...composeForm, recipient_email: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={composeForm.recipient_name}
                    onChange={(e) => setComposeForm({ ...composeForm, recipient_name: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                    Notification Type
                  </label>
                  <select
                    value={composeForm.notification_type}
                    onChange={(e) => setComposeForm({ ...composeForm, notification_type: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none'
                    }}
                  >
                    <option value="General Event Notification">General Event Notification</option>
                    <option value="Event Reminder">Event Reminder</option>
                    <option value="Attendee Registration">Attendee Registration</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                    Associated Event (Optional)
                  </label>
                  <select
                    value={composeForm.event_id}
                    onChange={(e) => setComposeForm({ ...composeForm, event_id: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '13px',
                      outline: 'none'
                    }}
                  >
                    <option value="">None / General</option>
                    {events.map(ev => (
                      <option key={ev.id} value={ev.id}>{ev.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Important Update regarding Upcoming Event"
                  value={composeForm.subject}
                  onChange={(e) => setComposeForm({ ...composeForm, subject: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none'
                  }}
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                  Message Content *
                </label>
                <textarea
                  required
                  rows={5}
                  placeholder="Enter notification message text..."
                  value={composeForm.message}
                  onChange={(e) => setComposeForm({ ...composeForm, message: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsComposeModalOpen(false)}
                  style={{
                    padding: '9px 16px',
                    backgroundColor: '#334155',
                    color: '#f8fafc',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  style={{
                    padding: '9px 18px',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Send size={15} />
                  <span>{actionLoading ? 'Dispatching...' : 'Send Notification'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TRIGGER REMINDERS MODAL */}
      {/* ==================================================================== */}
      {isReminderModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#1e293b',
            borderRadius: '16px',
            border: '1px solid #334155',
            width: '100%',
            maxWidth: '560px',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
          }}>
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#0f172a'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', color: '#f8fafc', fontWeight: 600 }}>
                  Automated Event Reminders Runner
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Dispatches upcoming event reminders to confirmed attendees.
                </p>
              </div>
              <button
                onClick={() => {
                  setIsReminderModalOpen(false);
                  setReminderResults(null);
                }}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleTriggerReminders} style={{ padding: '24px' }}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', color: '#94a3b8', marginBottom: '6px' }}>
                  Reminder Days Prior to Event Date (comma-separated):
                </label>
                <input
                  type="text"
                  value={reminderConfig.days}
                  onChange={(e) => setReminderConfig({ ...reminderConfig, days: e.target.value })}
                  placeholder="e.g. 7, 3, 1"
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none'
                  }}
                />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  Finds events occurring 7 days, 3 days, and 1 day from today.
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#cbd5e1', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={reminderConfig.dry_run}
                    onChange={(e) => setReminderConfig({ ...reminderConfig, dry_run: e.target.checked })}
                  />
                  <span><strong>Dry Run:</strong> Simulate reminder processing without sending emails or writing logs</span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#cbd5e1', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={reminderConfig.force}
                    onChange={(e) => setReminderConfig({ ...reminderConfig, force: e.target.checked })}
                  />
                  <span><strong>Force Send:</strong> Resend reminders even if already sent today for the same event</span>
                </label>
              </div>

              {reminderResults && (
                <div style={{
                  padding: '14px',
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  marginBottom: '20px',
                  fontSize: '12px'
                }}>
                  <div style={{ fontWeight: 600, color: '#f8fafc', marginBottom: '6px' }}>
                    Process Results Summary ({reminderResults.run_date}):
                  </div>
                  <div style={{ display: 'flex', gap: '16px', color: '#cbd5e1' }}>
                    <span>Sent: <strong style={{ color: '#4ade80' }}>{reminderResults.reminders_sent}</strong></span>
                    <span>Skipped: <strong style={{ color: '#fbbf24' }}>{reminderResults.reminders_skipped}</strong></span>
                    <span>Failed: <strong style={{ color: '#f87171' }}>{reminderResults.reminders_failed}</strong></span>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setIsReminderModalOpen(false);
                    setReminderResults(null);
                  }}
                  style={{
                    padding: '9px 16px',
                    backgroundColor: '#334155',
                    color: '#f8fafc',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  style={{
                    padding: '9px 18px',
                    backgroundColor: '#0284c7',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Play size={15} />
                  <span>{actionLoading ? 'Processing...' : 'Run Reminders Now'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

