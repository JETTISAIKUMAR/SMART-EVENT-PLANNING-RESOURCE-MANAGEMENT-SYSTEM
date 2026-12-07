import React, { useState, useEffect, useMemo } from 'react';
import {
  LineChart as LineChartIcon,
  TrendingUp,
  BarChart2,
  Calendar,
  Users,
  MapPin,
  Box,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  RefreshCw,
  Search,
  Filter,
  Sparkles,
  ArrowRight,
  Info,
  ChevronRight,
  ShieldCheck,
  Check,
  Layers,
  HelpCircle
} from 'lucide-react';
import { api, formatApiError } from '../api/api';
import AlertBanner from '../components/AlertBanner';
import LoadingIndicator from '../components/LoadingIndicator';

export default function OperationalForecasting({ globalSearch = '', setActiveTab }) {
  // State
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Search
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState(globalSearch || '');
  const [activeViewTab, setActiveViewTab] = useState('all'); // 'all', 'attendance', 'venues', 'equipment', 'resources'

  // Load forecasting dashboard
  const loadForecastingData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getOperationalForecasting();
      setData(res);
    } catch (err) {
      console.error('Failed to load operational forecasting data:', err);
      setError(formatApiError(err, 'Failed to fetch operational forecasting data from backend.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecastingData();
  }, []);

  // Update local search if global search prop changes
  useEffect(() => {
    if (globalSearch) {
      setSearchTerm(globalSearch);
    }
  }, [globalSearch]);

  // Extract sections from API response
  const summary = data?.summary_cards || {};
  const historical = data?.historical_analysis || { historical_events: [], category_summary: [] };
  const upcomingAttendance = data?.attendance_forecasts || [];
  const venueForecasts = data?.venue_forecasts || [];
  const equipmentForecasts = data?.equipment_forecasts || [];
  const resourceDemands = data?.resource_demand || [];
  const charts = data?.charts || {};

  // Unique categories for filtering
  const availableCategories = useMemo(() => {
    const cats = new Set();
    upcomingAttendance.forEach((ev) => {
      if (ev.category) cats.add(ev.category);
    });
    historical.historical_events.forEach((ev) => {
      if (ev.category) cats.add(ev.category);
    });
    return Array.from(cats);
  }, [upcomingAttendance, historical]);

  // Filtered attendance forecasts
  const filteredAttendance = useMemo(() => {
    return upcomingAttendance.filter((ev) => {
      const matchCat = categoryFilter === 'ALL' || ev.category === categoryFilter;
      const matchSearch =
        !searchTerm ||
        ev.event_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ev.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (ev.venue_name && ev.venue_name.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [upcomingAttendance, categoryFilter, searchTerm]);

  // Filtered venue forecasts
  const filteredVenues = useMemo(() => {
    return venueForecasts.filter((vf) => {
      const matchCat = categoryFilter === 'ALL' || vf.category === categoryFilter;
      const matchSearch =
        !searchTerm ||
        vf.event_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (vf.current_venue_name && vf.current_venue_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (vf.recommended_venue_name && vf.recommended_venue_name.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [venueForecasts, categoryFilter, searchTerm]);

  // Filtered equipment forecasts
  const filteredEquipment = useMemo(() => {
    return equipmentForecasts.filter((ef) => {
      const matchCat = categoryFilter === 'ALL' || ef.category === categoryFilter;
      const matchSearch =
        !searchTerm ||
        ef.event_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ef.category.toLowerCase().includes(searchTerm.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [equipmentForecasts, categoryFilter, searchTerm]);

  // Filtered resource demand
  const filteredResources = useMemo(() => {
    return resourceDemands.filter((rd) => {
      const matchSearch =
        !searchTerm ||
        rd.resource_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rd.resource_category.toLowerCase().includes(searchTerm.toLowerCase());
      return matchSearch;
    });
  }, [resourceDemands, searchTerm]);

  return (
    <div className="page-container" style={{ padding: '1.5rem', maxWidth: '1440px', margin: '0 auto' }}>
      {/* ------------------------------------------------------------- */}
      {/* 1. Header & Controls */}
      {/* ------------------------------------------------------------- */}
      <div
        className="page-header"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          marginBottom: '1.5rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid #E2E8F0'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: '#EFF6FF',
                color: '#2563EB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <LineChartIcon size={20} />
            </div>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>
              Operational Forecasting
            </h1>
          </div>
          <p style={{ fontSize: '0.875rem', color: '#64748B', margin: 0 }}>
            Analyze historical event attendance, predict upcoming turnout, forecast venue & equipment requirements, and estimate future resource demand.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Category Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '6px', padding: '0.35rem 0.65rem' }}>
            <Filter size={14} color="#64748B" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{ border: 'none', background: 'transparent', fontSize: '0.8125rem', color: '#1E293B', outline: 'none', cursor: 'pointer', fontWeight: 600 }}
            >
              <option value="ALL">All Event Categories</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Search */}
          <div style={{ position: 'relative', width: '220px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
            <input
              type="text"
              placeholder="Search forecast..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                padding: '0.4rem 0.5rem 0.4rem 2rem',
                fontSize: '0.8125rem',
                border: '1px solid #CBD5E1',
                borderRadius: '6px',
                outline: 'none',
                color: '#1E293B',
                boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Refresh Button */}
          <button
            onClick={loadForecastingData}
            disabled={loading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: '#FFFFFF',
              color: '#334155',
              border: '1px solid #CBD5E1',
              padding: '0.4rem 0.85rem',
              borderRadius: '6px',
              fontSize: '0.8125rem',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && <AlertBanner type="error" message={error} style={{ marginBottom: '1.25rem' }} />}

      {/* Loading State */}
      {loading && !data && (
        <div style={{ padding: '3rem 0', textAlign: 'center' }}>
          <LoadingIndicator text="Loading operational forecasting models and historical data..." />
        </div>
      )}

      {/* Main Content */}
      {data && (
        <>
          {/* ------------------------------------------------------------- */}
          {/* 2. Forecast Summary KPI Cards */}
          {/* ------------------------------------------------------------- */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '1rem',
              marginBottom: '1.75rem'
            }}
          >
            {/* Card 1: Historical Events Analyzed */}
            <div className="dash-card" style={{ padding: '1.1rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', letterSpacing: '0.04em' }}>
                  Completed Events
                </span>
                <Calendar size={18} color="#6366F1" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0F172A', lineHeight: 1.2 }}>
                {summary.total_historical_events ?? 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Historical database records analyzed
              </div>
            </div>

            {/* Card 2: Historical Conversion Rate */}
            <div className="dash-card" style={{ padding: '1.1rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', letterSpacing: '0.04em' }}>
                  Avg Conversion Rate
                </span>
                <TrendingUp size={18} color="#10B981" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#10B981', lineHeight: 1.2 }}>
                {summary.overall_historical_rate ?? 0}%
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                (Actual Attendees ÷ Registrations) × 100
              </div>
            </div>

            {/* Card 3: Upcoming Events Forecasted */}
            <div className="dash-card" style={{ padding: '1.1rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', letterSpacing: '0.04em' }}>
                  Upcoming Events
                </span>
                <Layers size={18} color="#3B82F6" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.2 }}>
                {summary.upcoming_events_count ?? 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Scheduled & confirmed pipelines
              </div>
            </div>

            {/* Card 4: Total Predicted Attendees */}
            <div className="dash-card" style={{ padding: '1.1rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', letterSpacing: '0.04em' }}>
                  Predicted Attendees
                </span>
                <Users size={18} color="#8B5CF6" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#7C3AED', lineHeight: 1.2 }}>
                {summary.total_predicted_attendees ?? 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Sum of forecast projections
              </div>
            </div>

            {/* Card 5: Venue Shortfalls / Conflicts */}
            <div className="dash-card" style={{ padding: '1.1rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', letterSpacing: '0.04em' }}>
                  Venue Shortfalls
                </span>
                <MapPin size={18} color={summary.venue_shortfalls_count > 0 ? '#EF4444' : '#10B981'} />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: summary.venue_shortfalls_count > 0 ? '#EF4444' : '#10B981', lineHeight: 1.2 }}>
                {summary.venue_shortfalls_count ?? 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                {summary.venue_shortfalls_count > 0 ? 'Capacity deficits / unassigned' : 'All venues safely fit demand'}
              </div>
            </div>

            {/* Card 6: Equipment Shortages */}
            <div className="dash-card" style={{ padding: '1.1rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', letterSpacing: '0.04em' }}>
                  Equipment Shortages
                </span>
                <Box size={18} color={summary.equipment_shortages_count > 0 ? '#F59E0B' : '#10B981'} />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: summary.equipment_shortages_count > 0 ? '#F59E0B' : '#10B981', lineHeight: 1.2 }}>
                {summary.equipment_shortages_count ?? 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Items needing procurement / sharing
              </div>
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* 3. Interactive Forecasting Analytics Charts */}
          {/* ------------------------------------------------------------- */}
          <div style={{ marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0F172A', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <BarChart2 size={18} color="#2563EB" />
              Forecasting Analytics & Predictive Charts
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem' }}>
              {/* Chart 1: Historical Attendance Trends */}
              <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '0.925rem', fontWeight: 700, color: '#1E293B', margin: 0 }}>
                    Chart 1 – Historical Attendance Trends
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>Completed Events Over Time</span>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '1rem', lineHeight: 1.4 }}>
                  Actual verified attendance vs total registrations for past completed events.
                </p>

                {charts.historical_attendance_trends && charts.historical_attendance_trends.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {charts.historical_attendance_trends.map((item, idx) => {
                      const maxVal = Math.max(1, ...charts.historical_attendance_trends.map((x) => x.registrations));
                      const regPct = Math.round((item.registrations / maxVal) * 100);
                      const attPct = Math.round((item.actual_attendance / maxVal) * 100);
                      return (
                        <div key={idx} style={{ padding: '0.5rem', backgroundColor: '#F8FAFC', borderRadius: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: '#1E293B', marginBottom: '0.35rem' }}>
                            <span>{item.full_name}</span>
                            <span style={{ color: '#059669' }}>{item.attendance_rate}% conversion</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#64748B', width: '75px' }}>Regs ({item.registrations}):</span>
                            <div style={{ flex: 1, height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${regPct}%`, height: '100%', backgroundColor: '#94A3B8', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#64748B', width: '75px' }}>Actual ({item.actual_attendance}):</span>
                            <div style={{ flex: 1, height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${attPct}%`, height: '100%', backgroundColor: '#10B981', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                          <div style={{ fontSize: '0.68rem', color: '#94A3B8', marginTop: '0.25rem', textAlign: 'right' }}>
                            Date: {item.date}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.8rem' }}>
                    No completed event history recorded in database yet.
                  </div>
                )}
              </div>

              {/* Chart 2: Expected vs Registered Attendees */}
              <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '0.925rem', fontWeight: 700, color: '#1E293B', margin: 0 }}>
                    Chart 2 – Expected vs Registered Attendees
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>Upcoming Events</span>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '1rem', lineHeight: 1.4 }}>
                  Current confirmed registrations vs statistically predicted attendance for upcoming events.
                </p>

                {charts.attendance_comparison && charts.attendance_comparison.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {charts.attendance_comparison.map((item, idx) => {
                      const maxVal = Math.max(1, ...charts.attendance_comparison.map((x) => Math.max(x.current_registrations, x.predicted_attendance, x.planned_target || 0)));
                      const regPct = Math.round((item.current_registrations / maxVal) * 100);
                      const predPct = Math.round((item.predicted_attendance / maxVal) * 100);
                      return (
                        <div key={idx} style={{ padding: '0.5rem', backgroundColor: '#F8FAFC', borderRadius: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: '#1E293B', marginBottom: '0.35rem' }}>
                            <span>{item.full_name}</span>
                            <span style={{ color: '#2563EB' }}>Predicted: {item.predicted_attendance}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#64748B', width: '85px' }}>Current ({item.current_registrations}):</span>
                            <div style={{ flex: 1, height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${regPct}%`, height: '100%', backgroundColor: '#60A5FA', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#64748B', width: '85px' }}>Predicted ({item.predicted_attendance}):</span>
                            <div style={{ flex: 1, height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${predPct}%`, height: '100%', backgroundColor: '#2563EB', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                          {item.planned_target > 0 && (
                            <div style={{ fontSize: '0.68rem', color: '#64748B', marginTop: '0.25rem' }}>
                              Target Capacity: {item.planned_target} attendees
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.8rem' }}>
                    No upcoming events found.
                  </div>
                )}
              </div>

              {/* Chart 3: Venue Capacity Forecast */}
              <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '0.925rem', fontWeight: 700, color: '#1E293B', margin: 0 }}>
                    Chart 3 – Venue Capacity Forecast
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>Occupancy %</span>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '1rem', lineHeight: 1.4 }}>
                  Predicted attendees vs recommended/assigned venue seating capacities.
                </p>

                {charts.venue_capacity_forecast && charts.venue_capacity_forecast.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {charts.venue_capacity_forecast.map((item, idx) => {
                      const utilPct = Math.min(100, item.utilization_pct || 0);
                      const isHigh = utilPct > 90;
                      const isLow = utilPct < 30;
                      const barColor = isHigh ? '#EF4444' : isLow ? '#F59E0B' : '#10B981';

                      return (
                        <div key={idx} style={{ padding: '0.5rem', backgroundColor: '#F8FAFC', borderRadius: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: '#1E293B', marginBottom: '0.35rem' }}>
                            <span>{item.full_name}</span>
                            <span style={{ color: barColor }}>{item.utilization_pct}% capacity</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ flex: 1, height: '10px', backgroundColor: '#E2E8F0', borderRadius: '5px', overflow: 'hidden' }}>
                              <div style={{ width: `${utilPct}%`, height: '100%', backgroundColor: barColor, borderRadius: '5px' }}></div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748B', marginTop: '0.35rem' }}>
                            <span>Venue: {item.venue_name}</span>
                            <span>{item.predicted_attendance} / {item.venue_capacity} seats</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.8rem' }}>
                    No venue forecast data available.
                  </div>
                )}
              </div>

              {/* Chart 4: Future Resource Demand by Category */}
              <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '0.925rem', fontWeight: 700, color: '#1E293B', margin: 0 }}>
                    Chart 4 – Future Resource Demand
                  </h3>
                  <span style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>By Category</span>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '1rem', lineHeight: 1.4 }}>
                  Forecasted equipment demand vs available physical inventory by category.
                </p>

                {charts.resource_demand_by_category && charts.resource_demand_by_category.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {charts.resource_demand_by_category.map((item, idx) => {
                      const maxVal = Math.max(1, item.total_inventory, item.forecasted_demand);
                      const availPct = Math.round((item.available_quantity / maxVal) * 100);
                      const demandPct = Math.round((item.forecasted_demand / maxVal) * 100);
                      const hasDeficit = item.shortage_quantity > 0;

                      return (
                        <div key={idx} style={{ padding: '0.5rem', backgroundColor: '#F8FAFC', borderRadius: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: '#1E293B', marginBottom: '0.35rem' }}>
                            <span>{item.category}</span>
                            {hasDeficit ? (
                              <span style={{ color: '#EF4444', fontWeight: 700 }}>Shortage: {item.shortage_quantity} units</span>
                            ) : (
                              <span style={{ color: '#10B981' }}>Sufficient ({item.available_quantity} avail)</span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#64748B', width: '80px' }}>Available ({item.available_quantity}):</span>
                            <div style={{ flex: 1, height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${availPct}%`, height: '100%', backgroundColor: '#10B981', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#64748B', width: '80px' }}>Demand ({item.forecasted_demand}):</span>
                            <div style={{ flex: 1, height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${demandPct}%`, height: '100%', backgroundColor: hasDeficit ? '#EF4444' : '#6366F1', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.8rem' }}>
                    No resource categories found.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ------------------------------------------------------------- */}
          {/* Navigation Pill Tabs for Detailed Tables */}
          {/* ------------------------------------------------------------- */}
          <div
            style={{
              display: 'flex',
              gap: '0.5rem',
              borderBottom: '2px solid #E2E8F0',
              marginBottom: '1.5rem',
              overflowX: 'auto',
              paddingBottom: '0.25rem'
            }}
          >
            {[
              { id: 'all', label: 'All Forecasts' },
              { id: 'attendance', label: `1. Attendance Forecast (${filteredAttendance.length})` },
              { id: 'venues', label: `2. Venue Requirement Forecast (${filteredVenues.length})` },
              { id: 'equipment', label: `3. Equipment Requirements (${filteredEquipment.length})` },
              { id: 'resources', label: `4. Future Resource Demand (${filteredResources.length})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveViewTab(tab.id)}
                style={{
                  padding: '0.6rem 1.1rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  border: 'none',
                  borderBottom: activeViewTab === tab.id ? '2px solid #2563EB' : '2px solid transparent',
                  backgroundColor: 'transparent',
                  color: activeViewTab === tab.id ? '#2563EB' : '#64748B',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ------------------------------------------------------------- */}
          {/* SECTION 1: ATTENDANCE FORECAST */}
          {/* ------------------------------------------------------------- */}
          {(activeViewTab === 'all' || activeViewTab === 'attendance') && (
            <div className="dash-card" style={{ padding: '1.5rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    1. Attendance Forecast & Historical Conversion
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.25rem', marginBottom: 0 }}>
                    Formula: <strong>Expected Attendees = Current Registrations × Historical Attendance Rate</strong>. Clearly distinguishes actual registrations from forecast projections.
                  </p>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#059669', backgroundColor: '#ECFDF5', padding: '0.25rem 0.65rem', borderRadius: '4px', fontWeight: 600 }}>
                  Baseline Global Conversion Rate: {historical.overall_historical_rate}%
                </div>
              </div>

              {/* Attendance Forecast Table */}
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Event Name</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Category</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Event Schedule</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Current Regs</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Historical Rate</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Predicted Turnout</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Confidence / Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAttendance.length > 0 ? (
                      filteredAttendance.map((ev) => {
                        const confBg =
                          ev.confidence_badge === 'high'
                            ? '#ECFDF5'
                            : ev.confidence_badge === 'moderate'
                            ? '#EFF6FF'
                            : '#FFFBEB';
                        const confColor =
                          ev.confidence_badge === 'high'
                            ? '#065F46'
                            : ev.confidence_badge === 'moderate'
                            ? '#1E40AF'
                            : '#92400E';

                        return (
                          <tr key={ev.event_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                              {ev.event_name}
                              <div style={{ fontSize: '0.75rem', color: '#94A3B8', fontWeight: 400 }}>
                                Venue: {ev.venue_name}
                              </div>
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <span style={{ backgroundColor: '#F1F5F9', color: '#334155', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                                {ev.category}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                              <div>{ev.date_str}</div>
                              <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>{ev.time_str}</div>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 600, color: '#334155' }}>
                              {ev.current_registrations}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 600, color: '#059669' }}>
                              {ev.historical_attendance_rate}%
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                              <span style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8', padding: '0.25rem 0.65rem', borderRadius: '6px', fontWeight: 800, fontSize: '0.9rem' }}>
                                {ev.predicted_attendance}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <span style={{ backgroundColor: confBg, color: confColor, padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 700, display: 'inline-block', marginBottom: '0.2rem' }}>
                                {ev.forecast_confidence}
                              </span>
                              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                                {ev.forecast_basis}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>
                          No upcoming events match the current filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Historical Category Benchmarks Sub-panel */}
              {historical.category_summary && historical.category_summary.length > 0 && (
                <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Info size={14} color="#2563EB" />
                    Historical Category Benchmarks from Completed Database Records:
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                    {historical.category_summary.map((cat, idx) => (
                      <div key={idx} style={{ padding: '0.5rem 0.75rem', backgroundColor: '#FFFFFF', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '0.75rem' }}>
                        <div style={{ fontWeight: 700, color: '#1E293B' }}>{cat.category}</div>
                        <div style={{ color: '#059669', fontWeight: 600, marginTop: '0.2rem' }}>
                          Conversion Rate: {cat.average_attendance_rate}%
                        </div>
                        <div style={{ color: '#64748B', fontSize: '0.7rem' }}>
                          {cat.completed_events_count} past events | {cat.total_actual_attendance} check-ins / {cat.total_registrations} regs
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* SECTION 2: VENUE REQUIREMENT FORECAST */}
          {/* ------------------------------------------------------------- */}
          {(activeViewTab === 'all' || activeViewTab === 'venues') && (
            <div className="dash-card" style={{ padding: '1.5rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    2. Venue Requirement Forecast
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.25rem', marginBottom: 0 }}>
                    Formula: <strong>Capacity Utilization (%) = (Predicted Attendees ÷ Venue Capacity) × 100</strong>. Checks overlapping bookings and recommends right-sized venues without excessive waste.
                  </p>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Event Name</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Predicted Turnout</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Current Assigned Venue</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Capacity Utilization</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Current Status</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Recommended Venue</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Recommendation Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVenues.length > 0 ? (
                      filteredVenues.map((vf) => {
                        const statusColors = {
                          'Optimal Fit': { bg: '#ECFDF5', text: '#065F46' },
                          'Excessive Waste': { bg: '#FFFBEB', text: '#92400E' },
                          'Capacity Deficit': { bg: '#FEF2F2', text: '#991B1B' },
                          'Schedule Conflict': { bg: '#FEF2F2', text: '#991B1B' },
                          'Unassigned Venue': { bg: '#F1F5F9', text: '#475569' }
                        };
                        const sStyle = statusColors[vf.current_venue_status] || { bg: '#F1F5F9', text: '#334155' };

                        return (
                          <tr key={vf.event_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                              {vf.event_name}
                              <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>{vf.date_str}</div>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 800, color: '#2563EB' }}>
                              {vf.predicted_attendance}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', color: '#1E293B' }}>
                              <div style={{ fontWeight: 600 }}>{vf.current_venue_name}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Capacity: {vf.current_venue_capacity} seats</div>
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <div style={{ flex: 1, minWidth: '70px', height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
                                  <div
                                    style={{
                                      width: `${Math.min(100, vf.current_venue_utilization)}%`,
                                      height: '100%',
                                      backgroundColor: vf.current_venue_utilization > 90 ? '#EF4444' : vf.current_venue_utilization < 30 ? '#F59E0B' : '#10B981',
                                      borderRadius: '4px'
                                    }}
                                  ></div>
                                </div>
                                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>
                                  {vf.current_venue_utilization}%
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <span style={{ backgroundColor: sStyle.bg, color: sStyle.text, padding: '0.25rem 0.55rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 700 }}>
                                {vf.current_venue_status}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <div style={{ fontWeight: 700, color: '#059669', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                <CheckCircle2 size={14} />
                                {vf.recommended_venue_name}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                                {vf.recommended_venue_capacity} seats ({vf.recommended_venue_utilization}% occupancy)
                              </div>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', color: '#64748B', maxWidth: '240px' }}>
                              {vf.recommendation_reason}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>
                          No venue forecasts available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* SECTION 3: EQUIPMENT REQUIREMENT FORECAST */}
          {/* ------------------------------------------------------------- */}
          {(activeViewTab === 'all' || activeViewTab === 'equipment') && (
            <div className="dash-card" style={{ padding: '1.5rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    3. Equipment Requirement Forecast
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.25rem', marginBottom: 0 }}>
                    Estimates equipment needs per upcoming event from predicted attendees and category standards. Formula: <strong>Shortage Quantity = max(0, Required Quantity − Available Quantity)</strong>.
                  </p>
                </div>
              </div>

              {filteredEquipment.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {filteredEquipment.map((eventEq) => (
                    <div
                      key={eventEq.event_id}
                      style={{
                        border: '1px solid #E2E8F0',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        backgroundColor: '#FFFFFF'
                      }}
                    >
                      {/* Event Banner */}
                      <div
                        style={{
                          padding: '0.85rem 1.25rem',
                          backgroundColor: '#F8FAFC',
                          borderBottom: '1px solid #E2E8F0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.5rem'
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.95rem', marginRight: '0.6rem' }}>
                            {eventEq.event_name}
                          </span>
                          <span style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 600 }}>
                            {eventEq.category}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.78rem' }}>
                          <span style={{ color: '#64748B' }}>Schedule: {eventEq.date_str}</span>
                          <span style={{ color: '#2563EB', fontWeight: 700 }}>Predicted Turnout: {eventEq.predicted_attendance}</span>
                          {eventEq.total_shortages_count > 0 ? (
                            <span style={{ backgroundColor: '#FEF2F2', color: '#DC2626', padding: '0.2rem 0.55rem', borderRadius: '4px', fontWeight: 700 }}>
                              {eventEq.total_shortages_count} Shortages Detected
                            </span>
                          ) : (
                            <span style={{ backgroundColor: '#ECFDF5', color: '#059669', padding: '0.2rem 0.55rem', borderRadius: '4px', fontWeight: 700 }}>
                              All Equipment Available
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Equipment Table */}
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #F1F5F9', color: '#64748B', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                              <th style={{ padding: '0.6rem 1rem' }}>Equipment Item</th>
                              <th style={{ padding: '0.6rem 1rem' }}>Category</th>
                              <th style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>Required</th>
                              <th style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>Stock Avail</th>
                              <th style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>Shortage</th>
                              <th style={{ padding: '0.6rem 1rem' }}>Status</th>
                              <th style={{ padding: '0.6rem 1rem' }}>Sizing Logic / Reason</th>
                            </tr>
                          </thead>
                          <tbody>
                            {eventEq.equipment_items.map((item, idx) => {
                              const isShortage = item.shortage_quantity > 0;
                              return (
                                <tr key={idx} style={{ borderBottom: '1px solid #F8FAFC', backgroundColor: isShortage ? '#FFFDFD' : 'transparent' }}>
                                  <td style={{ padding: '0.65rem 1rem', fontWeight: 600, color: '#1E293B' }}>
                                    {item.equipment_name}
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem', color: '#64748B' }}>
                                    {item.category}
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: 700, color: '#2563EB' }}>
                                    {item.required_quantity}
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem', textAlign: 'right', color: '#475569' }}>
                                    {item.available_quantity} / {item.total_inventory}
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem', textAlign: 'right', fontWeight: 800, color: isShortage ? '#DC2626' : '#059669' }}>
                                    {item.shortage_quantity}
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem' }}>
                                    <span
                                      style={{
                                        backgroundColor: isShortage ? '#FEF2F2' : '#ECFDF5',
                                        color: isShortage ? '#B91C1C' : '#047857',
                                        padding: '0.2rem 0.5rem',
                                        borderRadius: '4px',
                                        fontSize: '0.7rem',
                                        fontWeight: 700
                                      }}
                                    >
                                      {item.recommendation_status}
                                    </span>
                                  </td>
                                  <td style={{ padding: '0.65rem 1rem', color: '#64748B', fontSize: '0.72rem' }}>
                                    {item.explanation}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>
                  No upcoming equipment forecasts match filter.
                </div>
              )}
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* SECTION 4: FUTURE RESOURCE DEMAND */}
          {/* ------------------------------------------------------------- */}
          {(activeViewTab === 'all' || activeViewTab === 'resources') && (
            <div className="dash-card" style={{ padding: '1.5rem', borderRadius: '10px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                    4. Future Resource Demand & Sharing Analysis
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.25rem', marginBottom: 0 }}>
                    Aggregates demand across all upcoming events, calculates peak concurrent requirement, identifies critical bottlenecks, and detects cross-event equipment reusability.
                  </p>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Resource Name</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Category</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Total Inventory</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Current Allocs</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Peak Demand</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Stock Available</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Shortage</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Demand Status</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Reusability & Sharing Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResources.length > 0 ? (
                      filteredResources.map((rd) => {
                        const statusColors = {
                          'Normal': { bg: '#ECFDF5', text: '#065F46' },
                          'High Demand': { bg: '#FFFBEB', text: '#92400E' },
                          'Critical Shortage': { bg: '#FEF2F2', text: '#991B1B' }
                        };
                        const sStyle = statusColors[rd.demand_status] || { bg: '#F1F5F9', text: '#334155' };

                        return (
                          <tr key={rd.resource_id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                              {rd.resource_name}
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <span style={{ backgroundColor: '#F1F5F9', color: '#475569', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem' }}>
                                {rd.resource_category}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 600, color: '#334155' }}>
                              {rd.total_inventory}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', color: '#64748B' }}>
                              {rd.current_allocations}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, color: '#2563EB' }}>
                              {rd.forecasted_demand}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 600, color: '#059669' }}>
                              {rd.available_quantity}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 800, color: rd.shortage_quantity > 0 ? '#DC2626' : '#64748B' }}>
                              {rd.shortage_quantity}
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              <span style={{ backgroundColor: sStyle.bg, color: sStyle.text, padding: '0.25rem 0.55rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 700 }}>
                                {rd.demand_status}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', color: '#64748B' }}>
                              {rd.reusability_note}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={9} style={{ padding: '2rem', textAlign: 'center', color: '#94A3B8' }}>
                          No resources found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------- */}
          {/* SECTION 5: CROSS-MODULE INTEGRATION ARCHITECTURE */}
          {/* ------------------------------------------------------------- */}
          <div
            style={{
              padding: '1.25rem',
              borderRadius: '10px',
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '1rem',
              fontSize: '0.8rem',
              color: '#475569'
            }}
          >
            <div>
              <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <ShieldCheck size={16} color="#2563EB" />
                Event & Attendee Analytics Integration
              </div>
              <p style={{ margin: 0, lineHeight: 1.5, fontSize: '0.75rem' }}>
                All new event registrations, status transitions, and check-in verifications automatically flow into historical conversion tables and update predicted turnout dynamically.
              </p>
            </div>

            <div>
              <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Box size={16} color="#10B981" />
                Resource Optimization & Inventory Sync
              </div>
              <p style={{ margin: 0, lineHeight: 1.5, fontSize: '0.75rem' }}>
                Equipment forecasts account for atomic database allocations, distinguishing peak concurrent demands from shared staggered event requirements to prevent double-counting.
              </p>
            </div>

            <div>
              <div style={{ fontWeight: 700, color: '#1E293B', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <TrendingUp size={16} color="#8B5CF6" />
                Financial Reports & Budget Consistency
              </div>
              <p style={{ margin: 0, lineHeight: 1.5, fontSize: '0.75rem' }}>
                Remaining budgets ($Budget - Approved Expenses$) and utilization percentages remain 100% unified across Reports, Analytics, and Forecasting modules.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
