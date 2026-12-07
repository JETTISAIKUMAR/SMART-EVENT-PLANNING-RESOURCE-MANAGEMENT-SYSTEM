
import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  Wallet,
  TrendingDown,
  RefreshCw,
  Filter,
  Layers,
  TrendingUp,
  PieChart,
  BarChart3,
  AlertCircle,
  Search,
  ChevronDown,
  ArrowUpRight,
  ExternalLink,
  ShieldCheck,
  Building2,
  Check,
  ChevronRight
} from 'lucide-react';
import { api } from '../api/api';
import LoadingIndicator from '../components/LoadingIndicator';
import AlertBanner from '../components/AlertBanner';

export default function Analytics({ globalSearch = '', setActiveTab }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState('all');
  const [tableSearch, setTableSearch] = useState('');
  const [activeTooltip, setActiveTooltip] = useState(null);

  // Fetch analytics from backend API
  const fetchAnalytics = async (eventId = selectedEventId) => {
    try {
      setLoading(true);
      setError(null);
      const params = {};
      if (eventId && eventId !== 'all') {
        params.event_id = eventId;
      }
      const res = await api.getAnalytics(params);
      setData(res);
    } catch (err) {
      console.error('Failed to load analytics dashboard data:', err);
      setError(err.message || 'Failed to fetch analytics metrics from the database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(selectedEventId);
  }, [selectedEventId]);

  // Currency formatter in Indian Rupees (₹)
  const formatCurrency = (amount) => {
    const val = Number(amount || 0);
    return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  };

  // Date and Time formatter
  const formatDateTime = (isoString) => {
    if (!isoString) return 'Just now';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Recent';
    }
  };

  // Safe extract summary cards data with fallbacks
  const summary = data?.summary_cards || {
    total_events: data?.total_events || 0,
    total_registered_attendees: data?.total_registered_attendees || 0,
    active_attendees: data?.active_attendees || 0,
    completed_events: data?.completed_events || 0,
    upcoming_events: data?.upcoming_events || 0,
    ongoing_events: data?.ongoing_events || 0,
    cancelled_events: data?.cancelled_events || 0,
    total_budget: data?.total_budget || 0,
    total_approved_expenses: data?.total_approved_expenses || 0,
    total_pending_expenses: data?.total_pending_expenses || 0,
    remaining_budget: data?.remaining_budget || 0,
    budget_utilization_percentage: data?.budget_utilization_percentage || 0,
    checked_in_attendees: data?.checked_in_attendees || 0,
  };

  const eventStats = data?.event_statistics || { breakdown: [], total: 0 };
  const attendeeAnalytics = data?.attendee_registration_analytics || { by_event: [] };
  const budgetUtilization = data?.budget_utilization || { total_budget: 0, approved_expenses: 0, remaining_budget: 0, utilization_percentage: 0, by_event: [] };
  const categoryDist = data?.event_category_distribution || { distribution: [] };
  const eventsList = data?.events_list || [];

  // Filtered list of events for breakdown table
  const filteredEvents = useMemo(() => {
    const list = attendeeAnalytics.by_event || [];
    const query = (tableSearch || globalSearch).toLowerCase().trim();
    if (!query) return list;
    return list.filter(item =>
      item.event_name.toLowerCase().includes(query) ||
      (item.event_type && item.event_type.toLowerCase().includes(query))
    );
  }, [attendeeAnalytics.by_event, tableSearch, globalSearch]);

  // Color schemes for status breakdown
  const statusColorMap = {
    'Scheduled': { bg: '#3B82F6', light: '#EFF6FF', text: '#1D4ED8', border: '#DBEAFE' },
    'In Progress': { bg: '#F59E0B', light: '#FFFBEB', text: '#B45309', border: '#FEF3C7' },
    'Completed': { bg: '#10B981', light: '#ECFDF5', text: '#047857', border: '#D1FAE5' },
    'Cancelled': { bg: '#EF4444', light: '#FEF2F2', text: '#B91C1C', border: '#FEE2E2' },
    'Pending': { bg: '#8B5CF6', light: '#FAF5FF', text: '#6D28D9', border: '#EDE9FE' },
  };

  // Color palette for categories
  const categoryPalette = [
    '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899',
    '#06B6D4', '#6366F1', '#14B8A6', '#F97316', '#64748B'
  ];

  return (
    <div className="analytics-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* 1. Header & Controls */}
      <div
        className="analytics-header"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          paddingBottom: '0.5rem',
          borderBottom: '1px solid #E2E8F0'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #1677F2 0%, #0B4FB8 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 6px rgba(22, 119, 242, 0.3)'
              }}
            >
              <TrendingUp size={20} />
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Analytics Dashboard
            </h1>
          </div>
          <p style={{ fontSize: '0.875rem', color: '#64748B', marginTop: '0.25rem' }}>
            Real-time event performance, attendance statistics, and financial intelligence from MySQL
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Event Filter Dropdown */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Filter size={14} style={{ position: 'absolute', left: '10px', color: '#64748B', pointerEvents: 'none' }} />
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              style={{
                padding: '0.55rem 1.85rem 0.55rem 2rem',
                fontSize: '0.85rem',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                fontWeight: 500,
                cursor: 'pointer',
                appearance: 'none',
                minWidth: '220px',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)'
              }}
            >
              <option value="all">📊 All Events (Consolidated View)</option>
              {eventsList.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({ev.event_type || 'Event'})
                </option>
              ))}
            </select>
            <ChevronDown size={14} style={{ position: 'absolute', right: '10px', color: '#64748B', pointerEvents: 'none' }} />
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => fetchAnalytics(selectedEventId)}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.55rem 0.95rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              backgroundColor: '#FFFFFF',
              color: '#1E293B',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)'
            }}
            title="Refresh analytics data"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <AlertBanner
          type="error"
          message={error}
          actionLabel="Retry"
          onAction={() => fetchAnalytics(selectedEventId)}
        />
      )}

      {/* Loading Indicator */}
      {loading && !data && (
        <LoadingIndicator message="Fetching real-time analytics and MySQL aggregations..." />
      )}

      {/* 2. Six Dynamic Statistics Cards */}
      <div
        className="analytics-kpi-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Card 1: Total Events */}
        <div
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            cursor: 'default'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Events
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#EFF6FF',
                color: '#1D4ED8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #DBEAFE'
              }}
            >
              <Calendar size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#0F172A', lineHeight: 1.1 }}>
            {summary.total_events}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
            <span style={{ color: '#2563EB', fontWeight: 600 }}>{summary.ongoing_events} active</span>
            <span>•</span>
            <span>{summary.scheduled_events} scheduled</span>
          </div>
        </div>

        {/* Card 2: Total Registered Attendees */}
        <div
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Attendees
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#FAF5FF',
                color: '#7E22CE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #F3E8FF'
              }}
            >
              <Users size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#0F172A', lineHeight: 1.1 }}>
            {summary.total_registered_attendees}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
            <span style={{ color: '#7E22CE', fontWeight: 600 }}>{summary.active_attendees} active</span>
            <span>•</span>
            <span>{summary.checked_in_attendees} checked-in</span>
          </div>
        </div>

        {/* Card 3: Completed Events */}
        <div
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Completed Events
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#ECFDF5',
                color: '#047857',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #D1FAE5'
              }}
            >
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#047857', lineHeight: 1.1 }}>
            {summary.completed_events}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
            <span>Successfully executed</span>
          </div>
        </div>

        {/* Card 4: Upcoming Events */}
        <div
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Upcoming Events
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#FFFBEB',
                color: '#B45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #FEF3C7'
              }}
            >
              <Clock size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#B45309', lineHeight: 1.1 }}>
            {summary.upcoming_events}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
            <span>Ready in calendar</span>
          </div>
        </div>

        {/* Card 5: Total Budget */}
        <div
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Budget
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#EEF2FF',
                color: '#4338CA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #E0E7FF'
              }}
            >
              <Wallet size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#0F172A', lineHeight: 1.1 }}>
            {formatCurrency(summary.total_budget)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
            <span>Allocated resource budget</span>
          </div>
        </div>

        {/* Card 6: Total Expenses */}
        <div
          className="dash-card"
          style={{
            padding: '1.25rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Expenses
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#FFF1F2',
                color: '#BE123C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #FFE4E6'
              }}
            >
              <TrendingDown size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#BE123C', lineHeight: 1.1 }}>
            {formatCurrency(summary.total_approved_expenses)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748B' }}>
            <span style={{ color: '#059669', fontWeight: 600 }}>Approved</span>
            <span>•</span>
            <span style={{ color: '#D97706' }}>{formatCurrency(summary.total_pending_expenses)} pending</span>
          </div>
        </div>
      </div>

      {/* 3. Four Interactive Analytics Charts */}
      <div
        className="analytics-charts-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))',
          gap: '1.5rem',
        }}
      >
        {/* CHART 1: Event Statistics Breakdown */}
        <div
          className="dash-card"
          style={{
            padding: '1.5rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <BarChart3 size={18} color="#1677F2" />
                Event Statistics
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem' }}>
                Lifecycle state breakdown across all events ({eventStats.total} total)
              </p>
            </div>
          </div>

          {/* Segmented Progress Bar */}
          <div
            style={{
              height: '14px',
              width: '100%',
              borderRadius: '9999px',
              backgroundColor: '#F1F5F9',
              overflow: 'hidden',
              display: 'flex',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.06)'
            }}
          >
            {eventStats.breakdown.map((item, idx) => {
              if (item.percentage <= 0) return null;
              const color = statusColorMap[item.status]?.bg || '#94A3B8';
              return (
                <div
                  key={idx}
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor: color,
                    height: '100%',
                    transition: 'width 0.4s ease',
                    position: 'relative'
                  }}
                  title={`${item.status}: ${item.count} (${item.percentage}%)`}
                />
              );
            })}
          </div>

          {/* Detailed Status Breakdown Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {eventStats.breakdown.map((item, idx) => {
              const scheme = statusColorMap[item.status] || { bg: '#64748B', light: '#F8FAFC', text: '#334155', border: '#E2E8F0' };
              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.85rem',
                    borderRadius: '8px',
                    backgroundColor: scheme.light,
                    border: `1px solid ${scheme.border}`
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: scheme.bg }} />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: scheme.text }}>
                      {item.status}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A' }}>
                      {item.count} {item.count === 1 ? 'event' : 'events'}
                    </span>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor: '#FFFFFF',
                        padding: '0.15rem 0.45rem',
                        borderRadius: '4px',
                        border: `1px solid ${scheme.border}`,
                        color: scheme.text,
                        minWidth: '45px',
                        textAlign: 'center'
                      }}
                    >
                      {item.percentage}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CHART 2: Attendee Registration Analytics */}
        <div
          className="dash-card"
          style={{
            padding: '1.5rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={18} color="#7E22CE" />
                Attendee Registration Analytics
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem' }}>
                Registrations and check-in volume by event
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', fontSize: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#3B82F6' }} />
                <span style={{ color: '#64748B' }}>Total</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#10B981' }} />
                <span style={{ color: '#64748B' }}>Checked In</span>
              </div>
            </div>
          </div>

          {/* Bar Chart Container */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxHeight: '310px', overflowY: 'auto', paddingRight: '0.25rem' }}>
            {attendeeAnalytics.by_event && attendeeAnalytics.by_event.length > 0 ? (
              attendeeAnalytics.by_event.slice(0, 6).map((item, idx) => {
                const maxAttendees = Math.max(...attendeeAnalytics.by_event.map(e => e.attendee_count), 1);
                const totalPct = Math.round((item.attendee_count / maxAttendees) * 100);
                const checkedPct = Math.round((item.checked_in_count / maxAttendees) * 100);

                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                      <span
                        style={{
                          fontWeight: 600,
                          color: '#1E293B',
                          maxWidth: '240px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                        title={item.event_name}
                      >
                        {item.event_name}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748B', fontSize: '0.75rem' }}>
                        <span style={{ color: '#1E293B', fontWeight: 600 }}>{item.attendee_count} reg</span>
                        <span>•</span>
                        <span style={{ color: '#059669', fontWeight: 600 }}>{item.checked_in_count} ({item.check_in_rate}%)</span>
                      </div>
                    </div>

                    <div style={{ position: 'relative', height: '12px', width: '100%', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                      {/* Total Registered Bar */}
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          height: '100%',
                          width: `${totalPct}%`,
                          backgroundColor: '#3B82F6',
                          borderRadius: '4px',
                          opacity: 0.85,
                          transition: 'width 0.4s ease'
                        }}
                      />
                      {/* Checked In Bar */}
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          height: '100%',
                          width: `${checkedPct}%`,
                          backgroundColor: '#10B981',
                          borderRadius: '4px',
                          transition: 'width 0.4s ease'
                        }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.875rem' }}>
                No attendee registration records available yet.
              </div>
            )}
          </div>
        </div>

        {/* CHART 3: Budget Utilization & Financial Health */}
        <div
          className="dash-card"
          style={{
            padding: '1.5rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Wallet size={18} color="#059669" />
                Budget Utilization
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem' }}>
                Approved spending vs remaining allocation
              </p>
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.25rem 0.65rem',
                borderRadius: '9999px',
                backgroundColor: summary.is_over_budget ? '#FEE2E2' : '#DCFCE7',
                color: summary.is_over_budget ? '#B91C1C' : '#15803D',
                border: `1px solid ${summary.is_over_budget ? '#FECACA' : '#BBF7D0'}`
              }}
            >
              {summary.is_over_budget ? '⚠️ Over Budget' : '✓ Optimal Health'}
            </span>
          </div>

          {/* Central Circular / Gauge Visualization */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0.5rem 0' }}>
            <div style={{ position: 'relative', width: '160px', height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="160" height="160" viewBox="0 0 160 160">
                {/* Background Track Circle */}
                <circle
                  cx="80"
                  cy="80"
                  r="65"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="14"
                />
                {/* Foreground Utilization Stroke */}
                <circle
                  cx="80"
                  cy="80"
                  r="65"
                  fill="none"
                  stroke={
                    summary.budget_utilization_percentage > 90
                      ? '#EF4444'
                      : summary.budget_utilization_percentage > 70
                        ? '#F59E0B'
                        : '#10B981'
                  }
                  strokeWidth="14"
                  strokeDasharray={2 * Math.PI * 65}
                  strokeDashoffset={
                    (2 * Math.PI * 65) -
                    ((2 * Math.PI * 65) * Math.min(summary.budget_utilization_percentage, 100)) / 100
                  }
                  strokeLinecap="round"
                  transform="rotate(-90 80 80)"
                  style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                />
              </svg>
              {/* Center Content */}
              <div style={{ position: 'absolute', textAlign: 'center' }}>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>
                  {summary.budget_utilization_percentage}%
                </div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: '0.2rem' }}>
                  Utilized
                </div>
              </div>
            </div>
          </div>

          {/* Financial Breakdown Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', borderTop: '1px solid #F1F5F9', paddingTop: '1rem' }}>
            <div style={{ textAlign: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>Total Budget</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>
                {formatCurrency(summary.total_budget)}
              </span>
            </div>
            <div style={{ textAlign: 'center', borderLeft: '1px solid #F1F5F9', borderRight: '1px solid #F1F5F9' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>Approved Spent</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#BE123C' }}>
                {formatCurrency(summary.total_approved_expenses)}
              </span>
            </div>
            <div style={{ textAlign: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>Remaining</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#047857' }}>
                {formatCurrency(summary.remaining_budget)}
              </span>
            </div>
          </div>
        </div>

        {/* CHART 4: Event Category Distribution */}
        <div
          className="dash-card"
          style={{
            padding: '1.5rem',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <PieChart size={18} color="#F59E0B" />
                Event Category Distribution
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem' }}>
                Breakdown by event classification and type
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748B', backgroundColor: '#F8FAFC', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid #E2E8F0' }}>
              {categoryDist.total_categories || categoryDist.distribution?.length || 0} Categories
            </span>
          </div>

          {/* Category List & Distribution Bars */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '310px', overflowY: 'auto' }}>
            {categoryDist.distribution && categoryDist.distribution.length > 0 ? (
              categoryDist.distribution.map((cat, idx) => {
                const color = categoryPalette[idx % categoryPalette.length];
                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.825rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: color }} />
                        <span style={{ fontWeight: 600, color: '#1E293B' }}>{cat.category}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontWeight: 700, color: '#0F172A' }}>
                          {cat.count} {cat.count === 1 ? 'event' : 'events'}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: '#64748B', minWidth: '40px', textAlign: 'right' }}>
                          {cat.percentage}%
                        </span>
                      </div>
                    </div>
                    {/* Horizontal Percentage Bar */}
                    <div style={{ height: '8px', width: '100%', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${cat.percentage}%`,
                          backgroundColor: color,
                          borderRadius: '4px',
                          transition: 'width 0.4s ease'
                        }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.875rem' }}>
                No category data recorded.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Event-by-Event Analytics Performance Table */}
      <div
        className="dash-card"
        style={{
          borderRadius: '12px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)'
        }}
      >
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              Event Performance & Financial Breakdown
            </h3>
            <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem' }}>
              Granular analytics metrics per event stored in MySQL
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', color: '#64748B' }} />
              <input
                type="text"
                placeholder="Search events in table..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                style={{
                  padding: '0.45rem 0.85rem 0.45rem 2rem',
                  fontSize: '0.85rem',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  outline: 'none',
                  minWidth: '220px'
                }}
              />
            </div>
            {selectedEventId !== 'all' && (
              <button
                onClick={() => setSelectedEventId('all')}
                style={{
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  backgroundColor: '#EFF6FF',
                  color: '#1D4ED8',
                  border: '1px solid #BFDBFE',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Table Container */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                <th style={{ padding: '0.85rem 1.25rem', fontWeight: 600, color: '#475569' }}>Event Name</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Category</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Attendees</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Check-in Rate</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Total Budget</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Approved Spent</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Remaining</th>
                <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Utilization</th>
                <th style={{ padding: '0.85rem 1.25rem', fontWeight: 600, color: '#475569', textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.length > 0 ? (
                filteredEvents.map((item) => {
                  const budgetItem = budgetUtilization.by_event?.find(b => b.event_id === item.event_id) || {};
                  const eventBudget = budgetItem.total_budget || 0;
                  const approvedExpenses = budgetItem.approved_expenses || 0;
                  const remaining = budgetItem.remaining_budget || 0;
                  const utilPct = budgetItem.utilization_percentage || 0;
                  const isSelected = String(selectedEventId) === String(item.event_id);

                  return (
                    <tr
                      key={item.event_id}
                      style={{
                        borderBottom: '1px solid #F1F5F9',
                        backgroundColor: isSelected ? '#EFF6FF' : 'transparent',
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      <td style={{ padding: '0.9rem 1.25rem', fontWeight: 600, color: '#0F172A' }}>
                        {item.event_name}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#64748B' }}>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            backgroundColor: '#F1F5F9',
                            color: '#334155',
                            fontWeight: 500
                          }}
                        >
                          {item.event_type || 'Event'}
                        </span>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#1E293B', fontWeight: 500 }}>
                        {item.attendee_count} <span style={{ color: '#64748B', fontSize: '0.75rem' }}>({item.active_count} active)</span>
                      </td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontWeight: 600, color: '#059669' }}>{item.check_in_rate}%</span>
                          <span style={{ fontSize: '0.75rem', color: '#64748B' }}>({item.checked_in_count})</span>
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                        {formatCurrency(eventBudget)}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', fontWeight: 600, color: '#BE123C' }}>
                        {formatCurrency(approvedExpenses)}
                      </td>
                      <td style={{ padding: '0.9rem 1rem', fontWeight: 600, color: remaining >= 0 ? '#047857' : '#DC2626' }}>
                        {formatCurrency(remaining)}
                      </td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '100px' }}>
                          <div style={{ height: '6px', flex: 1, backgroundColor: '#E2E8F0', borderRadius: '3px', overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${Math.min(utilPct, 100)}%`,
                                backgroundColor: utilPct > 90 ? '#EF4444' : utilPct > 70 ? '#F59E0B' : '#10B981',
                                borderRadius: '3px'
                              }}
                            />
                          </div>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#334155' }}>
                            {utilPct}%
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem 1.25rem', textAlign: 'center' }}>
                        <button
                          onClick={() => setSelectedEventId(isSelected ? 'all' : item.event_id)}
                          style={{
                            padding: '0.35rem 0.65rem',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            borderRadius: '6px',
                            backgroundColor: isSelected ? '#1E293B' : '#F1F5F9',
                            color: isSelected ? '#FFFFFF' : '#334155',
                            border: '1px solid transparent',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {isSelected ? 'Reset' : 'Filter View'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="9" style={{ padding: '2.5rem', textAlign: 'center', color: '#94A3B8' }}>
                    No events matched your search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
