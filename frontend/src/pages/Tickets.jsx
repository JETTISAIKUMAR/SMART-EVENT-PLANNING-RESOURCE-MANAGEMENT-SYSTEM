import React, { useState, useEffect } from 'react';
import { 
  Ticket as TicketIcon, 
  Search, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  XCircle, 
  Eye, 
  ShieldCheck, 
  Ban, 
  Download, 
  Printer, 
  Calendar,
  Filter,
  UserCheck,
  RotateCcw
} from 'lucide-react';
import { api } from '../api/api';
import DigitalTicketCard from '../components/DigitalTicketCard';
import Pagination from '../components/Pagination';

export default function Tickets({ initialSelectedTicketId = null, setActiveTab, onVerifyTicket }) {
  const [tickets, setTickets] = useState([]);
  const [events, setEvents] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    valid: 0,
    used: 0,
    cancelled: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');

  // Selected ticket for full digital pass view
  const [activeTicket, setActiveTicket] = useState(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    loadTickets();
  }, [searchTerm, statusFilter, eventFilter]);

  const loadTickets = async () => {
    try {
      setLoading(true);
      setError(null);

      const [ticketsRes, statsRes, eventsRes] = await Promise.all([
        api.getTickets({
          search: searchTerm,
          status: statusFilter,
          event: eventFilter
        }),
        api.getTicketStats(),
        api.getEvents()
      ]);

      const ticketList = Array.isArray(ticketsRes) ? ticketsRes : [];
      setTickets(ticketList);
      setStats(statsRes || { total: 0, valid: 0, used: 0, cancelled: 0 });
      setEvents(Array.isArray(eventsRes) ? eventsRes : []);

      // If initial ticket ID passed, auto-select it
      if (initialSelectedTicketId) {
        const found = ticketList.find(t => t.ticket_id === initialSelectedTicketId);
        if (found) {
          setActiveTicket(found);
        } else {
          // Fetch directly
          try {
            const single = await api.getTicket(initialSelectedTicketId);
            if (single) setActiveTicket(single);
          } catch (e) {
            console.error('Failed to load initial ticket', e);
          }
        }
      }

    } catch (err) {
      setError(err.message || 'Failed to load tickets.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelTicket = async (ticket) => {
    if (!window.confirm(`Are you sure you want to cancel ticket ${ticket.ticket_id} for ${ticket.attendee_name}? This action cannot be undone.`)) {
      return;
    }

    try {
      await api.cancelTicket(ticket.ticket_id);
      loadTickets();
      if (activeTicket && activeTicket.ticket_id === ticket.ticket_id) {
        setActiveTicket(prev => ({ ...prev, status: 'CANCELLED' }));
      }
    } catch (err) {
      alert(err.message || 'Failed to cancel ticket.');
    }
  };

  const handleVerify = (ticketId) => {
    if (onVerifyTicket) {
      onVerifyTicket(ticketId);
    } else if (setActiveTab) {
      // Pass ticket ID via URL param or tab state
      window.history.pushState({}, '', `/?tab=ticket-verification&ticket_id=${ticketId}`);
      setActiveTab('ticket-verification');
    }
  };

  // If viewing a single digital ticket, render the dedicated DigitalTicketCard view
  if (activeTicket) {
    return (
      <DigitalTicketCard 
        ticket={activeTicket} 
        onBack={() => setActiveTicket(null)}
        onVerify={handleVerify}
      />
    );
  }

  // Paging
  const totalPages = Math.ceil(tickets.length / pageSize) || 1;
  const pagedTickets = tickets.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="tickets-management-page">
      
      {/* Top Page Header */}
      <div className="tickets-page-header">
        <div>
          <h1 className="tickets-title">Digital Tickets & Passes</h1>
          <p className="tickets-subtitle">
            Manage all automatically generated tickets, inspect QR codes, and monitor gate credentials.
          </p>
        </div>
        <div className="tickets-header-actions">
          <button 
            className="btn btn-primary"
            onClick={() => setActiveTab && setActiveTab('ticket-verification')}
          >
            <ShieldCheck size={16} />
            <span>Verify Ticket</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="ticket-stats-grid">
        <div className="ticket-stat-card total-card">
          <div className="stat-icon-wrapper">
            <TicketIcon size={20} />
          </div>
          <div className="stat-text-group">
            <span className="stat-label">Total Issued Passes</span>
            <span className="stat-number">{stats.total}</span>
          </div>
        </div>

        <div className="ticket-stat-card valid-card">
          <div className="stat-icon-wrapper text-green">
            <CheckCircle2 size={20} />
          </div>
          <div className="stat-text-group">
            <span className="stat-label">Valid for Entry</span>
            <span className="stat-number">{stats.valid}</span>
          </div>
        </div>

        <div className="ticket-stat-card used-card">
          <div className="stat-icon-wrapper text-orange">
            <UserCheck size={20} />
          </div>
          <div className="stat-text-group">
            <span className="stat-label">Checked In / Used</span>
            <span className="stat-number">{stats.used}</span>
          </div>
        </div>

        <div className="ticket-stat-card cancelled-card">
          <div className="stat-icon-wrapper text-red">
            <Ban size={20} />
          </div>
          <div className="stat-text-group">
            <span className="stat-label">Cancelled Passes</span>
            <span className="stat-number">{stats.cancelled}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="tickets-table-controls">
        <div className="tickets-search-box">
          <Search size={16} className="search-icon" />
          <input 
            type="text" 
            placeholder="Search by Ticket ID, Attendee, or Event..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="tickets-search-input"
          />
        </div>

        <div className="tickets-filters-row">
          <select 
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="tickets-select"
          >
            <option value="">All Statuses</option>
            <option value="VALID">VALID</option>
            <option value="USED">USED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>

          <select 
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="tickets-select"
          >
            <option value="">All Events</option>
            {events.map(ev => (
              <option key={ev.id} value={ev.id}>{ev.name}</option>
            ))}
          </select>

          {(searchTerm || statusFilter || eventFilter) && (
            <button 
              className="btn btn-secondary btn-reset-filters"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('');
                setEventFilter('');
                setCurrentPage(1);
              }}
              title="Reset all filters"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Tickets Table */}
      <div className="tickets-table-container">
        <table className="tickets-table">
          <thead>
            <tr>
              <th style={{ width: '45px' }}>#</th>
              <th>TICKET ID</th>
              <th>ATTENDEE NAME</th>
              <th>EVENT NAME</th>
              <th>CATEGORY</th>
              <th>STATUS</th>
              <th>ISSUED DATE</th>
              <th style={{ textAlign: 'right' }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="tickets-empty-cell">
                  <div className="tickets-loading-inline">
                    <span className="loading-spinner"></span>
                    <span>Loading tickets from MySQL...</span>
                  </div>
                </td>
              </tr>
            ) : pagedTickets.length === 0 ? (
              <tr>
                <td colSpan={8} className="tickets-empty-cell">
                  No tickets found matching your query.
                </td>
              </tr>
            ) : (
              pagedTickets.map((t, idx) => {
                const serial = (currentPage - 1) * pageSize + idx + 1;
                const dateStr = new Date(t.generated_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                });

                return (
                  <tr key={t.id} className="tickets-table-row">
                    <td className="cell-serial">{serial}</td>
                    
                    <td className="cell-ticket-id">
                      <span className="ticket-id-badge">
                        <TicketIcon size={13} />
                        <strong>{t.ticket_id}</strong>
                      </span>
                    </td>

                    <td className="cell-attendee">
                      <div className="attendee-cell-block">
                        <span className="attendee-name">{t.attendee_name}</span>
                        <span className="attendee-email">{t.attendee_email}</span>
                      </div>
                    </td>

                    <td className="cell-event">
                      <span className="event-name-text">{t.event_name}</span>
                      <span className="venue-name-subtext">{t.venue_name}</span>
                    </td>

                    <td className="cell-category">
                      <span className="category-pill">{t.category}</span>
                    </td>

                    <td className="cell-status">
                      <span className={`status-pill status-${t.status.toLowerCase()}`}>
                        <span className="status-dot"></span>
                        {t.status}
                      </span>
                    </td>

                    <td className="cell-date">
                      {dateStr}
                    </td>

                    <td className="cell-actions" style={{ textAlign: 'right' }}>
                      <div className="actions-flex">
                        <button
                          className="btn-action-view"
                          onClick={() => setActiveTicket(t)}
                          title="View Digital Ticket Pass"
                        >
                          <Eye size={14} />
                          <span>View Ticket</span>
                        </button>

                        {t.status === 'VALID' && (
                          <button
                            className="btn-action-verify"
                            onClick={() => handleVerify(t.ticket_id)}
                            title="Verify at gate"
                          >
                            <ShieldCheck size={14} />
                          </button>
                        )}

                        {t.status !== 'CANCELLED' && (
                          <button
                            className="btn-action-cancel"
                            onClick={() => handleCancelTicket(t)}
                            title="Cancel Ticket"
                          >
                            <Ban size={14} />
                          </button>
                        )}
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
        totalItems={tickets.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
      />
    </div>
  );
}
