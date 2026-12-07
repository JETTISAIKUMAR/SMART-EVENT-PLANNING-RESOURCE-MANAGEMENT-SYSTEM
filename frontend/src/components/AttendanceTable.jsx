import React from 'react';
import { Search, Download, Edit2, Trash2, CheckCircle2, UserCheck, Eye, Ticket as TicketIcon, UserX } from 'lucide-react';
import Pagination from './Pagination';

// Helper for initials
const getInitials = (name) => {
  if (!name) return 'AT';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Deterministic pastel avatar colors matching reference screenshot
const nameAvatarMap = {
  'Sarah Jenkins': { bg: '#DBEAFE', text: '#2563EB' }, // Blue
  'Marcus Chen': { bg: '#CCFBF1', text: '#0D9488' }, // Teal
  'Dr. Elena Rostova': { bg: '#FEF3C7', text: '#D97706' }, // Amber
  'Rahul Sharma': { bg: '#E0E7FF', text: '#4F46E5' }, // Indigo
  'Emily Watson': { bg: '#FCE7F3', text: '#DB2777' }, // Pink
};

const getAvatarStyle = (name) => {
  if (name && nameAvatarMap[name]) {
    return nameAvatarMap[name];
  }
  const colors = [
    { bg: '#DBEAFE', text: '#2563EB' }, // Blue
    { bg: '#CCFBF1', text: '#0D9488' }, // Teal
    { bg: '#FEF3C7', text: '#D97706' }, // Amber
    { bg: '#E0E7FF', text: '#4F46E5' }, // Indigo
    { bg: '#FCE7F3', text: '#DB2777' }, // Pink
    { bg: '#F3E8FF', text: '#9333EA' }, // Purple
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

// Ticket Type Badge Renderer
export function TicketBadge({ ticketType }) {
  const norm = (ticketType || 'General Admission').toLowerCase();
  let badgeClass = 'ticket-badge-default';

  if (norm.includes('vip')) {
    badgeClass = 'ticket-badge-vip';
  } else if (norm.includes('speaker')) {
    badgeClass = 'ticket-badge-speaker';
  } else if (norm.includes('early')) {
    badgeClass = 'ticket-badge-earlybird';
  } else if (norm.includes('general')) {
    badgeClass = 'ticket-badge-general';
  }

  return <span className={`ticket-badge ${badgeClass}`}>{ticketType || 'General Admission'}</span>;
}

// Check-in Status Badge Renderer with dot
export function AttendanceStatusBadge({ status }) {
  const norm = (status || 'Confirmed').toLowerCase();
  let badgeClass = 'attend-status-confirmed';
  let dotColor = '#2563EB';

  if (norm.includes('checked')) {
    badgeClass = 'attend-status-checkedin';
    dotColor = '#10B981';
  } else if (norm.includes('pending')) {
    badgeClass = 'attend-status-pending';
    dotColor = '#F59E0B';
  } else if (norm.includes('cancel')) {
    badgeClass = 'attend-status-cancelled';
    dotColor = '#EF4444';
  }

  return (
    <span className={`attend-status-badge ${badgeClass}`}>
      <span className="status-dot" style={{ backgroundColor: dotColor }}></span>
      {status || 'Confirmed'}
    </span>
  );
}

export default function AttendanceTable({
  attendees = [],
  totalCount = 0,
  events = [],
  searchTerm = '',
  onSearchChange,
  selectedEvent = '',
  onEventChange,
  selectedStatus = '',
  onStatusChange,
  selectedTicketType = '',
  onTicketTypeChange,
  onExport,
  onEdit,
  onDelete,
  onViewDetails,
  onViewTicket,
  onQuickCheckIn,
  onCancelRegistration,
  currentPage = 1,
  pageSize = 5,
  onPageChange,
  loading = false,
}) {
  const totalPages = Math.ceil((totalCount || attendees.length) / pageSize) || 1;
  const pagedAttendees = attendees.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="attendance-table-card">
      {/* Table Header & Filter Bar */}
      <div className="attendance-table-header">
        <div className="attendance-table-title-group">
          <h2 className="attendance-table-title">Attendee List</h2>
          <span className="attendance-total-badge">
            {totalCount.toLocaleString('en-US')} Total
          </span>
        </div>

        <div className="attendance-table-controls">
          <div className="attendance-search-box">
            <Search size={15} className="control-icon" />
            <input
              type="text"
              placeholder="Search by name, email, ticket..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="attendance-control-input"
            />
          </div>

          <select
            value={selectedEvent}
            onChange={(e) => onEventChange(e.target.value)}
            className="attendance-control-select"
          >
            <option value="">All Events</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value)}
            className="attendance-control-select"
          >
            <option value="">All Statuses</option>
            <option value="Checked In">Checked In</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <button
            onClick={onExport}
            className="btn-attendance-export"
            title="Export filtered attendees to CSV"
          >
            <Download size={14} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Table Body */}
      <div className="attendance-table-wrapper">
        <table className="attendance-table">
          <thead>
            <tr>
              <th style={{ width: '45px' }}>#</th>
              <th>ATTENDEE NAME</th>
              <th>TICKET ID</th>
              <th>EVENT NAME</th>
              <th>TICKET TYPE</th>
              <th>REGISTERED DATE</th>
              <th>CHECK-IN STATUS</th>
              <th style={{ textAlign: 'right', width: '120px' }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="attendance-empty-cell">
                  <div className="attendance-loading-inline">
                    <span className="loading-spinner"></span>
                    <span>Loading attendance records from MySQL...</span>
                  </div>
                </td>
              </tr>
            ) : pagedAttendees.length === 0 ? (
              <tr>
                <td colSpan={8} className="attendance-empty-cell">
                  No attendance records found matching your filters.
                </td>
              </tr>
            ) : (
              pagedAttendees.map((att, index) => {
                const serialNum = (currentPage - 1) * pageSize + index + 1;
                const avatar = getAvatarStyle(att.name);
                const isCheckedIn = (att.check_in_status || att.status) === 'Checked In';

                return (
                  <tr key={att.id} className="attendance-row">
                    <td className="cell-serial">{serialNum}</td>
                    <td className="cell-attendee-info">
                      <div className="attendee-flex">
                        <div
                          className="attendee-avatar-circle"
                          style={{ backgroundColor: avatar.bg, color: avatar.text }}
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
                      <span className="attendee-ticket-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600, background: '#F1F5F9', color: '#1E293B', border: '1px solid #E2E8F0' }}>
                        <TicketIcon size={12} style={{ color: '#6366F1' }} />
                        <span>{att.ticket_id || att.ticket_number || 'EVT1001'}</span>
                      </span>
                    </td>
                    <td className="cell-event-name">
                      {att.event_name || (att.event ? `Event #${att.event}` : 'Unassigned Event')}
                    </td>
                    <td className="cell-ticket-type">
                      <TicketBadge ticketType={att.ticket_type} />
                    </td>
                    <td className="cell-reg-date">
                      {formatDate(att.registration_date || att.created_at)}
                    </td>
                    <td className="cell-checkin-status">
                      <AttendanceStatusBadge status={att.check_in_status || att.status} />
                    </td>
                    <td className="cell-actions" style={{ textAlign: 'right' }}>
                      <div className="action-buttons-group">
                        {onViewTicket && (
                          <button
                            className="btn-action-icon"
                            onClick={() => onViewTicket(att)}
                            title="View Digital Event Ticket"
                            style={{ color: '#6366F1' }}
                          >
                            <TicketIcon size={15} />
                          </button>
                        )}
                        <button
                          className="btn-action-icon"
                          onClick={() => onEdit(att)}
                          title="Edit Attendee"
                        >
                          <Edit2 size={15} />
                        </button>
                        {onCancelRegistration && (att.status !== 'Cancelled') && (
                          <button
                            className="btn-action-icon btn-action-cancel"
                            onClick={() => onCancelRegistration(att)}
                            title="Cancel Attendee Registration"
                            style={{ color: '#EF4444' }}
                          >
                            <UserX size={15} />
                          </button>
                        )}
                        <button
                          className="btn-action-icon btn-action-delete"
                          onClick={() => onDelete(att)}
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
        totalItems={totalCount}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </div>
  );
}
