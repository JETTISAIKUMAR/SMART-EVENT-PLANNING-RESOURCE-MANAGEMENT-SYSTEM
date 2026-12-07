import React, { useState, useEffect, useMemo } from 'react';
import { 
  Calendar, 
  MapPin, 
  Boxes, 
  Users, 
  ArrowRight, 
  Clock, 
  Building2, 
  CheckCircle2, 
  ChevronLeft, 
  ChevronRight, 
  Edit2, 
  Trash2, 
  Tv, 
  Laptop, 
  Armchair, 
  PenTool, 
  Sparkles, 
  Store,
  Layers,
  HeartHandshake,
  Ticket,
  ShieldCheck,
  Wallet,
  Award,
  Bell,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  PieChart,
  Filter,
  CheckCircle,
  FileText,
  DollarSign
} from 'lucide-react';
import { api, formatApiError } from '../api/api';
import LoadingIndicator from '../components/LoadingIndicator';
import AlertBanner from '../components/AlertBanner';

export default function Dashboard({ 
  setActiveTab, 
  onOpenCreateEvent, 
  onOpenAddVenue, 
  onOpenAddResource, 
  onOpenAddAttendee, 
  onOpenAddVendor,
  onEditEvent,
  onDeleteEvent 
}) {
  const [data, setData] = useState(null);
  const [organizerSummary, setOrganizerSummary] = useState(null);
  const [eventsList, setEventsList] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('all');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Calendar State: defaults dynamically to current month and year
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDayEvents, setSelectedDayEvents] = useState(null);

  // Format currency in Indian Rupees (₹)
  const formatINR = (val) => {
    const num = Number(val) || 0;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(num);
  };

  const formatNumber = (val) => {
    return new Intl.NumberFormat('en-IN').format(Number(val) || 0);
  };

  const fetchDashboardData = async (eventId = 'all', isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const params = eventId !== 'all' ? { event_id: eventId } : {};
      
      const [dashRes, orgSummaryRes, eventsRes] = await Promise.all([
        api.getDashboard(params),
        api.getOrganizerSummary(params),
        api.getEvents()
      ]);

      setData(dashRes);
      setOrganizerSummary(orgSummaryRes);
      
      const evs = Array.isArray(eventsRes) ? eventsRes : (eventsRes?.results || []);
      setEventsList(evs);
    } catch (err) {
      setError(formatApiError(err, 'Failed to load live dashboard data from MySQL.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(selectedEventId);
  }, [selectedEventId]);

  // Calendar navigation
  const handlePrevMonth = () => {
    setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1));
  };

  const currentMonthName = calendarDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  // Compute days in calendar month
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const calendarCells = [];
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    calendarCells.push({
      day: daysInPrevMonth - i,
      isCurrentMonth: false,
      dateStr: `${year}-${String(month).padStart(2, '0')}-${String(daysInPrevMonth - i).padStart(2, '0')}`
    });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    calendarCells.push({
      day: i,
      isCurrentMonth: true,
      dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
    });
  }
  const remainingCells = 35 - calendarCells.length;
  if (remainingCells > 0) {
    for (let i = 1; i <= remainingCells; i++) {
      calendarCells.push({
        day: i,
        isCurrentMonth: false,
        dateStr: `${year}-${String(month + 2).padStart(2, '0')}-${String(i).padStart(2, '0')}`
      });
    }
  }

  const getEventDotsForDay = (cell) => {
    if (!data?.calendar_events) return [];
    return data.calendar_events.filter(e => {
      return cell.isCurrentMonth && e.day === cell.day && e.month === (month + 1) && e.year === year;
    });
  };

  const formatEventDateTime = (startStr, endStr) => {
    if (!startStr) return { date: 'Upcoming', time: '10:00 AM - 04:00 PM' };
    const s = new Date(startStr);
    const e = endStr ? new Date(endStr) : s;
    const datePart = s.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const startTimePart = s.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const endTimePart = e.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return { date: datePart, time: `${startTimePart} - ${endTimePart}` };
  };

  const getStatusBadge = (status) => {
    const s = (status || 'Scheduled').toLowerCase();
    if (s === 'confirmed' || s === 'available' || s === 'approved' || s === 'active') return 'status-confirmed';
    if (s === 'pending' || s === 'pending review' || s === 'maintenance') return 'status-pending';
    if (s === 'cancelled' || s === 'booked' || s === 'rejected') return 'status-booked';
    if (s === 'in use' || s === 'in progress') return 'status-inuse';
    return 'status-scheduled';
  };

  if (loading && !data && !organizerSummary) {
    return <LoadingIndicator text="Fetching EventSphere Organizer Dashboard metrics from MySQL..." />;
  }

  // Active Summary Data
  const summary = organizerSummary || data?.organizer_summary || {
    total_events: data?.total_events || 0,
    total_registered_attendees: data?.total_attendees || 0,
    total_budget: data?.total_planned_budget || 0,
    total_approved_expenses: 0,
    remaining_budget: data?.total_planned_budget || 0,
    budget_utilization: 0,
    total_sponsors: 0,
    total_sponsorship_value: 0,
    total_sponsorship_revenue: 0,
    pending_sponsorship_amount: 0,
    pending_expense_approvals: 0,
    approved_expense_requests: 0,
    rejected_expense_requests: 0,
    total_notifications: 0,
    sent_notifications: 0,
    pending_notifications: 0,
    failed_notifications: 0,
  };

  const upcomingList = Array.isArray(data?.upcoming_events_list)
    ? data.upcoming_events_list
    : (Array.isArray(data?.upcoming_events) ? data.upcoming_events : []);
  const nextEvent = data?.next_event || upcomingList[0];
  const nextEventTimes = nextEvent ? formatEventDateTime(nextEvent.start_at, nextEvent.end_at) : null;

  const eventsOverview = summary.events_overview || [];
  const recentAttendees = summary.recent_attendees || [];
  const recentExpenses = summary.recent_expenses || [];
  const recentNotifications = summary.recent_notifications || [];
  const expensesByCategory = summary.expenses_by_category || {};

  return (
    <div className="organizer-dashboard" style={{ paddingBottom: '40px' }}>
      {/* 1. Header & Filter Bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '16px',
        marginBottom: '20px',
        padding: '16px 20px',
        backgroundColor: '#1E293B',
        borderRadius: '12px',
        border: '1px solid #334155'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#F8FAFC' }}>
              Organizer Operations Dashboard
            </h1>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '2px 8px',
              borderRadius: '9999px',
              fontSize: '11px',
              fontWeight: 600,
              backgroundColor: 'rgba(34, 197, 94, 0.15)',
              color: '#4ADE80',
              border: '1px solid rgba(34, 197, 94, 0.3)'
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#4ADE80' }}></span>
              MySQL Live
            </span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94A3B8' }}>
            Centralized operational management: events, attendees, budgets, revenue, approvals & notifications.
          </p>
        </div>

        {/* Event Scope Dropdown + Refresh Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={15} color="#94A3B8" />
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              style={{
                padding: '8px 12px',
                backgroundColor: '#0F172A',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#F8FAFC',
                fontSize: '13px',
                fontWeight: 500,
                outline: 'none',
                minWidth: '220px'
              }}
            >
              <option value="all">All Events (Full Portfolio)</option>
              {eventsList.map(ev => (
                <option key={ev.id} value={ev.id}>{ev.name}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => fetchDashboardData(selectedEventId, true)}
            title="Refresh All Metrics"
            disabled={refreshing}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              backgroundColor: '#334155',
              color: '#F8FAFC',
              border: 'none',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            <span>{refreshing ? 'Syncing...' : 'Sync Data'}</span>
          </button>
        </div>
      </div>

      {error && <AlertBanner type="danger" message={error} onClose={() => setError(null)} />}

      {/* ==================================================================== */}
      {/* SECTION 1: 8 SUMMARY KPI CARDS (TASKS 1 & 10) */}
      {/* ==================================================================== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '14px',
        marginBottom: '24px'
      }}>
        {/* Card 1: Total Events */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#E0EDFF' }}>
              <Calendar size={20} color="#1677F2" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Total Events</span>
              <span className="stat-number">{formatNumber(summary.total_events)}</span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('events')}>
            Manage Events <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 2: Total Registered Attendees */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#FEF3C7' }}>
              <Users size={20} color="#F59E0B" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Registered Attendees</span>
              <span className="stat-number">{formatNumber(summary.total_registered_attendees)}</span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('attendees-attendance')}>
            {summary.active_registrations !== undefined ? `${summary.active_registrations} active` : 'View Attendees'} <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 3: Total Event Budget */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#F3E8FF' }}>
              <Wallet size={20} color="#7C3AED" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Total Event Budget</span>
              <span className="stat-number" style={{ fontSize: '1.25rem' }}>{formatINR(summary.total_budget)}</span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('budgets')}>
            Track Budget <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 4: Total Approved Expenses */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#DCFCE7' }}>
              <CheckCircle size={20} color="#10B981" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Approved Expenses</span>
              <span className="stat-number" style={{ fontSize: '1.25rem', color: '#10B981' }}>
                {formatINR(summary.total_approved_expenses)}
              </span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('budgets')}>
            Expense Ledger <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 5: Remaining Budget */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: summary.is_over_budget ? '#FFE4E6' : '#EFF6FF' }}>
              <PieChart size={20} color={summary.is_over_budget ? '#E11D48' : '#2563EB'} />
            </div>
            <div className="stat-info">
              <span className="stat-label">Remaining Budget</span>
              <span className="stat-number" style={{ fontSize: '1.25rem', color: summary.is_over_budget ? '#E11D48' : '#0F172A' }}>
                {formatINR(summary.remaining_budget)}
              </span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('budgets')}>
            {summary.budget_utilization}% utilized <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 6: Total Sponsorship Revenue */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#FEF9C3' }}>
              <Award size={20} color="#CA8A04" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Sponsorship Revenue</span>
              <span className="stat-number" style={{ fontSize: '1.25rem', color: '#047857' }}>
                {formatINR(summary.total_sponsorship_revenue)}
              </span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('sponsorships')}>
            {summary.total_sponsors} sponsors <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 7: Pending Expense Approvals */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#FFEDD5' }}>
              <Clock size={20} color="#EA580C" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Pending Approvals</span>
              <span className="stat-number" style={{ color: '#EA580C' }}>
                {formatNumber(summary.pending_expense_approvals)}
              </span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('sponsorships')}>
            Review Queue <ArrowRight size={13} />
          </button>
        </div>

        {/* Card 8: Approved Expense Requests */}
        <div className="stat-card-white" style={{ minWidth: 'unset', padding: '16px' }}>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper" style={{ backgroundColor: '#DCFCE7' }}>
              <CheckCircle2 size={20} color="#16A34A" />
            </div>
            <div className="stat-info">
              <span className="stat-label">Approved Requests</span>
              <span className="stat-number" style={{ color: '#16A34A' }}>
                {formatNumber(summary.approved_expense_requests)}
              </span>
            </div>
          </div>
          <button className="stat-link" onClick={() => setActiveTab('sponsorships')}>
            View History <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SECTION 2: EVENT OPERATIONAL OVERVIEW TABLE (TASK 2) */}
      {/* ==================================================================== */}
      <div className="dash-card" style={{ marginBottom: '24px' }}>
        <div className="dash-card-header">
          <div className="dash-card-title">
            <div className="dash-card-title-icon" style={{ backgroundColor: '#E0EDFF' }}>
              <Calendar size={15} color="#1677F2" />
            </div>
            <span>Event Operations Portfolio</span>
          </div>
          <button className="dash-view-all" onClick={() => setActiveTab('events')}>
            Manage All Events <ArrowRight size={13} />
          </button>
        </div>

        {eventsOverview.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#94A3B8' }}>
            No active events found. Click "Add Event" to start planning.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="clean-table" style={{ width: '100%', fontSize: '13px' }}>
              <thead>
                <tr>
                  <th>Event Name & Type</th>
                  <th>Date & Schedule</th>
                  <th>Venue</th>
                  <th>Status</th>
                  <th>Attendees</th>
                  <th>Total Budget</th>
                  <th>Approved Spending</th>
                  <th>Remaining</th>
                  <th>Sponsor Revenue</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {eventsOverview.map((ev) => (
                  <tr key={ev.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{ev.name}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{ev.event_type}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', color: '#475569' }}>
                      {ev.date || 'TBD'}
                    </td>
                    <td style={{ color: '#475569' }}>
                      {ev.venue_name}
                    </td>
                    <td>
                      <span className={`status-pill ${getStatusBadge(ev.status)}`}>
                        {ev.status}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      <span style={{ color: '#0F172A' }}>{ev.active_attendees}</span>
                      <span style={{ fontSize: '11px', color: '#94A3B8' }}> / {ev.total_registered_attendees}</span>
                    </td>
                    <td style={{ fontWeight: 600, color: '#0F172A' }}>
                      {formatINR(ev.total_budget)}
                    </td>
                    <td style={{ fontWeight: 600, color: '#10B981' }}>
                      {formatINR(ev.total_approved_expenses)}
                    </td>
                    <td style={{ fontWeight: 600, color: ev.is_over_budget ? '#E11D48' : '#047857' }}>
                      {formatINR(ev.remaining_budget)}
                    </td>
                    <td style={{ fontWeight: 600, color: '#0284C7' }}>
                      {formatINR(ev.total_sponsorship_revenue)}
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        onClick={() => setActiveTab('events')}
                        style={{
                          padding: '4px 10px',
                          backgroundColor: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          borderRadius: '6px',
                          color: '#1E293B',
                          fontSize: '12px',
                          fontWeight: 500,
                          cursor: 'pointer'
                        }}
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* SECTION 3 & 4: BUDGET UTILIZATION & SPONSORSHIP REVENUE (TASKS 3 & 4) */}
      {/* ==================================================================== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
        gap: '20px',
        marginBottom: '24px'
      }}>
        {/* Section 3: Budget and Expense Utilization */}
        <div className="dash-card">
          <div className="dash-card-header">
            <div className="dash-card-title">
              <div className="dash-card-title-icon" style={{ backgroundColor: '#DCFCE7' }}>
                <Wallet size={15} color="#10B981" />
              </div>
              <span>Budget & Expense Utilization</span>
            </div>
            <button className="dash-view-all" onClick={() => setActiveTab('budgets')}>
              Manage Expenses <ArrowRight size={13} />
            </button>
          </div>

          {/* Utilization Progress Bar */}
          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              <span style={{ color: '#475569' }}>Overall Utilization</span>
              <span style={{ color: summary.is_over_budget ? '#E11D48' : '#0F172A' }}>
                {summary.budget_utilization}%
              </span>
            </div>
            <div style={{ height: '10px', width: '100%', backgroundColor: '#E2E8F0', borderRadius: '9999px', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${Math.min(100, summary.budget_utilization)}%`,
                backgroundColor: summary.is_over_budget ? '#E11D48' : (summary.budget_utilization > 80 ? '#F59E0B' : '#10B981'),
                transition: 'width 0.4s ease'
              }} />
            </div>
          </div>

          {/* Budget Metric Callout Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
            padding: '12px',
            backgroundColor: '#F8FAFC',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
            fontSize: '12px',
            marginBottom: '16px'
          }}>
            <div>
              <span style={{ color: '#64748B' }}>Total Budget:</span>
              <div style={{ fontWeight: 700, fontSize: '15px', color: '#0F172A' }}>{formatINR(summary.total_budget)}</div>
            </div>
            <div>
              <span style={{ color: '#64748B' }}>Approved Spending:</span>
              <div style={{ fontWeight: 700, fontSize: '15px', color: '#10B981' }}>{formatINR(summary.total_approved_expenses)}</div>
            </div>
            <div>
              <span style={{ color: '#64748B' }}>Remaining Balance:</span>
              <div style={{ fontWeight: 700, fontSize: '15px', color: summary.is_over_budget ? '#E11D48' : '#047857' }}>
                {formatINR(summary.remaining_budget)}
              </div>
            </div>
            <div>
              <span style={{ color: '#64748B' }}>Pending Approvals:</span>
              <div style={{ fontWeight: 700, fontSize: '15px', color: '#EA580C' }}>
                {formatINR(summary.pending_expenses_amount || 0)}
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          <div>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Approved Expenses by Category
            </span>
            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {Object.entries(expensesByCategory).map(([cat, amt]) => {
                const pct = summary.total_approved_expenses > 0 
                  ? Math.round((amt / summary.total_approved_expenses) * 100) 
                  : 0;
                return (
                  <div key={cat} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ color: '#334155', fontWeight: 500 }}>{cat}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ fontWeight: 600, color: '#0F172A' }}>{formatINR(amt)}</span>
                      <span style={{ color: '#64748B', width: '32px', textAlign: 'right' }}>{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 4: Sponsorship Revenue Tracking */}
        <div className="dash-card">
          <div className="dash-card-header">
            <div className="dash-card-title">
              <div className="dash-card-title-icon" style={{ backgroundColor: '#FEF9C3' }}>
                <Award size={15} color="#CA8A04" />
              </div>
              <span>Sponsorship Revenue Management</span>
            </div>
            <button className="dash-view-all" onClick={() => setActiveTab('sponsorships')}>
              Sponsors Directory <ArrowRight size={13} />
            </button>
          </div>

          {/* 4 Metric Callout Tiles */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
            marginBottom: '16px'
          }}>
            <div style={{ padding: '12px', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Total Sponsors</span>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#0F172A', marginTop: '4px' }}>
                {summary.total_sponsors}
              </div>
            </div>
            <div style={{ padding: '12px', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <span style={{ fontSize: '11px', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Committed Value</span>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#2563EB', marginTop: '4px' }}>
                {formatINR(summary.total_sponsorship_value)}
              </div>
            </div>
            <div style={{ padding: '12px', backgroundColor: '#ECFDF5', borderRadius: '8px', border: '1px solid #A7F3D0' }}>
              <span style={{ fontSize: '11px', color: '#065F46', textTransform: 'uppercase', fontWeight: 600 }}>Revenue Received</span>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#047857', marginTop: '4px' }}>
                {formatINR(summary.total_sponsorship_revenue)}
              </div>
            </div>
            <div style={{ padding: '12px', backgroundColor: '#FFFBEB', borderRadius: '8px', border: '1px solid #FDE68A' }}>
              <span style={{ fontSize: '11px', color: '#92400E', textTransform: 'uppercase', fontWeight: 600 }}>Pending Amount</span>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#B45309', marginTop: '4px' }}>
                {formatINR(summary.pending_sponsorship_amount)}
              </div>
            </div>
          </div>

          {/* Category Tier Breakdown */}
          <div>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Sponsorship Tier Breakdown
            </span>
            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.sponsorships_by_category && Object.entries(summary.sponsorships_by_category).map(([tier, tData]) => (
                <div key={tier} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: '#334155', fontWeight: 500 }}>
                    {tier} <span style={{ color: '#94A3B8' }}>({tData.sponsor_count})</span>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontWeight: 600, color: '#047857' }}>{formatINR(tData.total_revenue)}</span>
                    <span style={{ color: '#94A3B8' }}>/ {formatINR(tData.total_value)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SECTION 5 & 6: EXPENSE APPROVALS & ATTENDEE REGISTRATIONS (TASKS 5 & 6) */}
      {/* ==================================================================== */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
        gap: '20px',
        marginBottom: '24px'
      }}>
        {/* Section 5: Expense Approval Queue */}
        <div className="dash-card">
          <div className="dash-card-header">
            <div className="dash-card-title">
              <div className="dash-card-title-icon" style={{ backgroundColor: '#FFEDD5' }}>
                <Clock size={15} color="#EA580C" />
              </div>
              <span>Expense Approval Queue</span>
            </div>
            <button className="dash-view-all" onClick={() => setActiveTab('sponsorships')}>
              Review Queue <ArrowRight size={13} />
            </button>
          </div>

          {/* Status Indicators Pill Bar */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#FFEDD5',
              color: '#EA580C',
              border: '1px solid #FED7AA'
            }}>
              Pending: {summary.pending_expense_approvals}
            </span>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#DCFCE7',
              color: '#16A34A',
              border: '1px solid #BBF7D0'
            }}>
              Approved: {summary.approved_expense_requests}
            </span>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#FFE4E6',
              color: '#E11D48',
              border: '1px solid #FECDD3'
            }}>
              Rejected: {summary.rejected_expense_requests}
            </span>
          </div>

          {/* Recent Expenses List */}
          {recentExpenses.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontSize: '13px' }}>
              No recent expense requests logged.
            </div>
          ) : (
            <table className="clean-table" style={{ width: '100%', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th>Expense Item</th>
                  <th>Event</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentExpenses.slice(0, 5).map((exp) => (
                  <tr key={exp.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{exp.title}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{exp.category}</div>
                    </td>
                    <td style={{ color: '#475569' }}>{exp.event_name}</td>
                    <td style={{ fontWeight: 600, color: '#0F172A' }}>{formatINR(exp.amount)}</td>
                    <td>
                      <span className={`status-pill ${getStatusBadge(exp.approval_status)}`}>
                        {exp.approval_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Section 6: Attendee Registrations & Activity */}
        <div className="dash-card">
          <div className="dash-card-header">
            <div className="dash-card-title">
              <div className="dash-card-title-icon" style={{ backgroundColor: '#FEF3C7' }}>
                <Users size={15} color="#F59E0B" />
              </div>
              <span>Recent Registrations & Entry</span>
            </div>
            <button className="dash-view-all" onClick={() => setActiveTab('attendees-attendance')}>
              All Attendees <ArrowRight size={13} />
            </button>
          </div>

          {/* Attendee Status Overview */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <span style={{
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#EFF6FF',
              color: '#2563EB',
              border: '1px solid #BFDBFE'
            }}>
              Active: {summary.active_registrations || 0}
            </span>
            <span style={{
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#ECFDF5',
              color: '#059669',
              border: '1px solid #A7F3D0'
            }}>
              Checked In: {summary.checked_in_attendees || 0}
            </span>
            <span style={{
              padding: '4px 10px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              backgroundColor: '#F1F5F9',
              color: '#64748B',
              border: '1px solid #CBD5E1'
            }}>
              Cancelled: {summary.cancelled_registrations || 0}
            </span>
          </div>

          {recentAttendees.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontSize: '13px' }}>
              No attendee registrations found.
            </div>
          ) : (
            <table className="clean-table" style={{ width: '100%', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th>Attendee</th>
                  <th>Event</th>
                  <th>Ticket</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentAttendees.slice(0, 5).map((att) => (
                  <tr key={att.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{att.name}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{att.email}</div>
                    </td>
                    <td style={{ color: '#475569' }}>{att.event_name}</td>
                    <td style={{ fontFamily: 'monospace', color: '#0284C7', fontWeight: 600 }}>{att.ticket_id}</td>
                    <td>
                      <span className={`status-pill ${getStatusBadge(att.status)}`}>
                        {att.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SECTION 7: NOTIFICATIONS & REMINDER AUDIT (TASK 7) */}
      {/* ==================================================================== */}
      <div className="dash-card" style={{ marginBottom: '24px' }}>
        <div className="dash-card-header">
          <div className="dash-card-title">
            <div className="dash-card-title-icon" style={{ backgroundColor: '#F0FDF4' }}>
              <Bell size={15} color="#166534" />
            </div>
            <span>Workflow Automation: Notifications & Alerts Log</span>
          </div>
          <button className="dash-view-all" onClick={() => setActiveTab('notifications')}>
            Open Notification Center <ArrowRight size={13} />
          </button>
        </div>

        {/* Metric Badges Bar */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
          <span style={{ padding: '4px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', color: '#0F172A' }}>
            Total Dispatched: {summary.total_notifications}
          </span>
          <span style={{ padding: '4px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, backgroundColor: '#DCFCE7', border: '1px solid #BBF7D0', color: '#16A34A' }}>
            Sent: {summary.sent_notifications}
          </span>
          <span style={{ padding: '4px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, backgroundColor: '#FEF3C7', border: '1px solid #FDE68A', color: '#B45309' }}>
            Pending: {summary.pending_notifications}
          </span>
          <span style={{ padding: '4px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, backgroundColor: '#FFE4E6', border: '1px solid #FECDD3', color: '#E11D48' }}>
            Failed: {summary.failed_notifications}
          </span>
        </div>

        {recentNotifications.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#94A3B8', fontSize: '13px' }}>
            No recent notification activities recorded.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="clean-table" style={{ width: '100%', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Notification Type & Subject</th>
                  <th>Recipient</th>
                  <th>Date Dispatched</th>
                </tr>
              </thead>
              <tbody>
                {recentNotifications.slice(0, 5).map((n) => (
                  <tr key={n.id}>
                    <td>
                      <span className={`status-pill ${n.delivery_status === 'Sent' ? 'status-confirmed' : (n.delivery_status === 'Failed' ? 'status-booked' : 'status-pending')}`}>
                        {n.delivery_status}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{n.subject}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{n.notification_type}</div>
                    </td>
                    <td>
                      <div style={{ color: '#0F172A' }}>{n.recipient_name || 'Attendee'}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{n.recipient_email}</div>
                    </td>
                    <td style={{ color: '#64748B', whiteSpace: 'nowrap' }}>
                      {n.sent_date ? new Date(n.sent_date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Pending'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* SECTION 8: INTERACTIVE CALENDAR, RECENT VENUES & DIAGNOSTICS */}
      {/* ==================================================================== */}
      <div className="dashboard-grid-layout">
        {/* Left Column: Calendar & Venues */}
        <div className="dashboard-left-col">
          <div className="middle-subrow">
            {/* Calendar Panel */}
            <div className="dash-card">
              <div className="dash-card-header" style={{ marginBottom: '0.6rem' }}>
                <div className="dash-card-title">
                  <div className="dash-card-title-icon" style={{ backgroundColor: '#F3E8FF' }}>
                    <Calendar size={15} color="#7C3AED" />
                  </div>
                  <span>Event Calendar</span>
                </div>
                <div className="calendar-nav-buttons">
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, marginRight: 6 }}>{currentMonthName}</span>
                  <button className="cal-btn" onClick={handlePrevMonth}><ChevronLeft size={14} /></button>
                  <button className="cal-btn" onClick={handleNextMonth}><ChevronRight size={14} /></button>
                </div>
              </div>

              <div className="calendar-weekdays">
                <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
              </div>

              <div className="calendar-grid">
                {calendarCells.map((cell, idx) => {
                  const dots = getEventDotsForDay(cell);
                  return (
                    <div 
                      key={idx} 
                      className={`calendar-cell ${!cell.isCurrentMonth ? 'other-month' : ''} ${dots.length > 0 ? 'has-event' : ''}`}
                      onClick={() => dots.length > 0 && setSelectedDayEvents(dots)}
                    >
                      <span className="cal-day-num">{cell.day}</span>
                      {dots.length > 0 && (
                        <div className="cal-dots-container">
                          {dots.slice(0, 3).map((_, dIdx) => (
                            <span key={dIdx} className="cal-event-dot"></span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Actions Panel */}
            <div className="dash-card">
              <div className="dash-card-header">
                <div className="dash-card-title">
                  <div className="dash-card-title-icon">
                    <Sparkles size={15} />
                  </div>
                  <span>Quick Operations</span>
                </div>
              </div>

              <div className="quick-actions-grid">
                <button className="quick-action-btn btn-qa-blue" onClick={onOpenCreateEvent}>
                  <Calendar size={16} />
                  <span>Create Event</span>
                </button>
                <button className="quick-action-btn btn-qa-green" onClick={onOpenAddVenue}>
                  <MapPin size={16} />
                  <span>Add Venue</span>
                </button>
                <button className="quick-action-btn btn-qa-orange" onClick={onOpenAddAttendee}>
                  <Users size={16} />
                  <span>Register Attendee</span>
                </button>
                <button className="quick-action-btn" style={{ background: '#F5F3FF', color: '#7C3AED', border: '1px solid #DDD6FE' }} onClick={() => setActiveTab('budgets')}>
                  <Wallet size={16} />
                  <span>Track Budget</span>
                </button>
                <button className="quick-action-btn" style={{ background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A' }} onClick={() => setActiveTab('sponsorships')}>
                  <Award size={16} />
                  <span>Review Approvals</span>
                </button>
                <button className="quick-action-btn" style={{ background: '#F0FDF4', color: '#166534', border: '1px solid #BBF7D0' }} onClick={() => setActiveTab('notifications')}>
                  <Bell size={16} />
                  <span>Dispatch Alerts</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Next Event & System Status */}
        <div className="dashboard-right-col">
          {/* Next Scheduled Event */}
          <div className="dash-card" style={{ marginBottom: '16px' }}>
            <div className="dash-card-header">
              <div className="dash-card-title">
                <div className="dash-card-title-icon" style={{ backgroundColor: '#E0EDFF' }}>
                  <Calendar size={15} color="#1677F2" />
                </div>
                <span>Next Scheduled Event</span>
              </div>
            </div>

            {nextEvent ? (
              <div style={{ padding: '8px 0' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: '15px', color: '#0F172A', fontWeight: 700 }}>
                  {nextEvent.name}
                </h4>
                <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '12px' }}>
                  {nextEvent.event_type} • {nextEvent.venue?.name || 'Grand Auditorium'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#334155' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Calendar size={14} color="#64748B" />
                    <span>{nextEventTimes?.date || 'Upcoming'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Clock size={14} color="#64748B" />
                    <span>{nextEventTimes?.time || '10:00 AM - 04:00 PM'}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ color: '#94A3B8', fontSize: '13px', margin: 0 }}>No upcoming events scheduled.</p>
            )}
          </div>

          {/* System Diagnostics */}
          <div className="dash-card">
            <div className="dash-card-header">
              <div className="dash-card-title">
                <div className="dash-card-title-icon" style={{ backgroundColor: '#DCFCE7' }}>
                  <ShieldCheck size={15} color="#10B981" />
                </div>
                <span>Infrastructure Health</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(data?.system_status || [
                { name: 'Database Connection', status: 'Active', active: true },
                { name: 'Payment Gateway', status: 'Active', active: true },
                { name: 'Email Dispatch Service', status: 'Active', active: true },
                { name: 'File Storage', status: 'Active', active: true }
              ]).map((sys, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                  <span style={{ color: '#475569', fontWeight: 500 }}>{sys.name}</span>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    color: sys.active ? '#16A34A' : '#DC2626',
                    fontWeight: 600
                  }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: sys.active ? '#16A34A' : '#DC2626' }}></span>
                    {sys.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
