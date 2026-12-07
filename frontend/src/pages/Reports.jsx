import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileText, 
  Download, 
  Calendar, 
  Users, 
  Wallet, 
  Store, 
  Filter, 
  RefreshCw, 
  Search, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight, 
  PieChart, 
  BarChart3, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ArrowUpDown,
  Building2,
  FileSpreadsheet,
  Layers,
  TrendingUp,
  Receipt,
  Eye,
  X
} from 'lucide-react';
import { api } from '../api/api';
import LoadingIndicator from '../components/LoadingIndicator';
import AlertBanner from '../components/AlertBanner';

export default function Reports({ globalSearch = '', setActiveTab }) {
  // Active Report Type: 'events' | 'attendees' | 'budgets' | 'vendors'
  const [reportType, setReportType] = useState('events');

  // Filters State
  const [selectedEventId, setSelectedEventId] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [tableSearch, setTableSearch] = useState('');
  const [dateError, setDateError] = useState(null);
  const [selectedEventModal, setSelectedEventModal] = useState(null);

  // Data & State
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Sorting State
  const [sortField, setSortField] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  // Fetch Report Data from Backend API
  const fetchReportData = async (customParams = {}) => {
    try {
      setLoading(true);
      setError(null);
      setDateError(null);

      const params = {
        report_type: reportType,
        ...customParams
      };

      if (selectedEventId && selectedEventId !== 'all') {
        params.event_id = selectedEventId;
      }
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;
      if (categoryFilter && categoryFilter !== 'all') params.category = categoryFilter;
      if (globalSearch) params.search = globalSearch;

      const res = await api.getReports(params);
      if (res && res.date_error) {
        setDateError(res.date_error);
      }
      setReportData(res);
      setCurrentPage(1);
    } catch (err) {
      console.error('Failed to fetch reports data:', err);
      setError(err.message || 'Failed to fetch report data from the MySQL database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [reportType]);

  // Handle Filter Application
  const handleApplyFilters = () => {
    if (startDate && endDate && endDate < startDate) {
      setDateError('End date cannot be earlier than start date.');
      return;
    }
    setDateError(null);
    fetchReportData();
  };

  // Handle Reset Filters
  const handleResetFilters = () => {
    setSelectedEventId('all');
    setStartDate('');
    setEndDate('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setTableSearch('');
    setDateError(null);
    fetchReportData({
      event_id: 'all',
      start_date: '',
      end_date: '',
      status: 'all',
      category: 'all',
      search: ''
    });
  };

  // Indian Rupee Currency Formatter
  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  };

  // Date Formatter: "05 Dec 2026"
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Reliable file download helper preventing popup-blocker issues
  const triggerDownload = (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Human-readable report label
  const getReportNameLabel = () => {
    switch (reportType) {
      case 'events': return 'Event Performance';
      case 'budgets': return 'Budget Report';
      case 'attendees': return 'Attendee Registration';
      case 'vendors': return 'Vendor Performance';
      default: return 'Report';
    }
  };

  // Export handlers (supports whole report or single event override)
  const handleExportCsv = (overrideType = null, overrideEventId = null) => {
    const params = {
      report_type: overrideType || reportType,
      event_id: overrideEventId !== null && overrideEventId !== undefined ? overrideEventId : selectedEventId,
      start_date: startDate,
      end_date: endDate,
      status: statusFilter,
      category: categoryFilter,
      search: globalSearch || tableSearch
    };
    const url = api.getReportExportCsvUrl(params);
    triggerDownload(url);
  };

  const handleExportPdf = (overrideType = null, overrideEventId = null) => {
    const params = {
      report_type: overrideType || reportType,
      event_id: overrideEventId !== null && overrideEventId !== undefined ? overrideEventId : selectedEventId,
      start_date: startDate,
      end_date: endDate,
      status: statusFilter,
      category: categoryFilter,
      search: globalSearch || tableSearch
    };
    const url = api.getReportExportPdfUrl(params);
    triggerDownload(url);
  };

  // Extract events dropdown list
  const eventsList = reportData?.events_list || [];

  // Extract Active Report Records and Summary Cards
  const activeReport = useMemo(() => {
    if (!reportData) return { records: [], summary_cards: {}, charts: {} };
    if (reportType === 'attendees') return reportData.attendee_registration_report || {};
    if (reportType === 'budgets') return reportData.budget_report || {};
    if (reportType === 'vendors') return reportData.vendor_report || {};
    return reportData.event_performance_report || {};
  }, [reportData, reportType]);

  const rawRecords = activeReport.records || [];
  const summaryCards = activeReport.summary_cards || {};
  const charts = activeReport.charts || {};

  // Filtered & Sorted Table Records
  const filteredRecords = useMemo(() => {
    let list = [...rawRecords];
    const q = (tableSearch || globalSearch).toLowerCase().trim();
    if (q) {
      list = list.filter(item => {
        return Object.values(item).some(val => {
          if (val === null || val === undefined) return false;
          if (Array.isArray(val)) return val.some(v => String(v).toLowerCase().includes(q));
          return String(val).toLowerCase().includes(q);
        });
      });
    }

    if (sortField) {
      list.sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortAsc ? valA - valB : valB - valA;
        }
        valA = String(valA || '').toLowerCase();
        valB = String(valB || '').toLowerCase();
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
    }

    return list;
  }, [rawRecords, tableSearch, globalSearch, sortField, sortAsc]);

  // Paginated Records
  const totalPages = Math.ceil(filteredRecords.length / pageSize) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // Handle Sort Toggle
  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <div className="reports-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* 1. Page Header */}
      <div 
        className="reports-header" 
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
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div 
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.25)'
              }}
            >
              <FileText size={20} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
                Reports & Data Visualization
              </h1>
              <p style={{ fontSize: '0.85rem', color: '#64748B', marginTop: '0.15rem' }}>
                Generate, analyze, and export event reports.
              </p>
            </div>
          </div>
        </div>

        {/* Global Export & Refresh Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Export CSV Button */}
          <button
            id="export-csv-btn"
            onClick={() => handleExportCsv()}
            disabled={loading || rawRecords.length === 0}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 1rem',
              fontSize: '0.85rem',
              fontWeight: 700,
              backgroundColor: '#059669',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              cursor: (loading || rawRecords.length === 0) ? 'not-allowed' : 'pointer',
              opacity: (loading || rawRecords.length === 0) ? 0.6 : 1,
              boxShadow: '0 2px 4px rgba(5, 150, 105, 0.25)',
              transition: 'all 0.15s ease'
            }}
            title={`Export ${getReportNameLabel()} records to CSV Spreadsheet`}
          >
            <FileSpreadsheet size={16} />
            <span>Export CSV</span>
          </button>

          {/* Export PDF Button */}
          <button
            id="export-pdf-btn"
            onClick={() => handleExportPdf()}
            disabled={loading || rawRecords.length === 0}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 1rem',
              fontSize: '0.85rem',
              fontWeight: 700,
              backgroundColor: '#DC2626',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              cursor: (loading || rawRecords.length === 0) ? 'not-allowed' : 'pointer',
              opacity: (loading || rawRecords.length === 0) ? 0.6 : 1,
              boxShadow: '0 2px 4px rgba(220, 38, 38, 0.25)',
              transition: 'all 0.15s ease'
            }}
            title={`Export ${getReportNameLabel()} report to PDF Document`}
          >
            <Download size={16} />
            <span>Export PDF</span>
          </button>

          {/* Refresh Button */}
          <button
            onClick={() => fetchReportData()}
            disabled={loading}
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
              cursor: loading ? 'not-allowed' : 'pointer',
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)'
            }}
            title="Refresh current report"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Date Range Error Alert */}
      {dateError && (
        <AlertBanner
          type="error"
          message={dateError}
        />
      )}

      {/* General Error Banner */}
      {error && (
        <AlertBanner
          type="error"
          message={error}
          actionLabel="Retry"
          onAction={() => fetchReportData()}
        />
      )}

      {/* 2. Report Selection Tabs */}
      <div 
        className="report-selection-tabs"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '0.85rem'
        }}
      >
        {/* Tab 1: Event Performance */}
        <div
          onClick={() => setReportType('events')}
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '10px',
            backgroundColor: reportType === 'events' ? '#EFF6FF' : '#FFFFFF',
            border: `1.5px solid ${reportType === 'events' ? '#3B82F6' : '#E2E8F0'}`,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: reportType === 'events' ? '0 2px 8px rgba(59, 130, 246, 0.15)' : 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div 
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: reportType === 'events' ? '#3B82F6' : '#F1F5F9',
                color: reportType === 'events' ? '#FFFFFF' : '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Calendar size={16} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: reportType === 'events' ? '#1D4ED8' : '#0F172A' }}>
                  Event Performance
                </div>
                <span style={{ fontSize: '0.65rem', padding: '0.12rem 0.4rem', borderRadius: '4px', backgroundColor: reportType === 'events' ? '#DBEAFE' : '#F1F5F9', color: '#1D4ED8', fontWeight: 700 }}>
                  PDF + CSV
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                Lifecycle, attendance & budgets
              </div>
            </div>
          </div>
        </div>

        {/* Tab 2: Attendee Registration */}
        <div
          onClick={() => setReportType('attendees')}
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '10px',
            backgroundColor: reportType === 'attendees' ? '#FAF5FF' : '#FFFFFF',
            border: `1.5px solid ${reportType === 'attendees' ? '#8B5CF6' : '#E2E8F0'}`,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: reportType === 'attendees' ? '0 2px 8px rgba(139, 92, 246, 0.15)' : 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div 
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: reportType === 'attendees' ? '#8B5CF6' : '#F1F5F9',
                color: reportType === 'attendees' ? '#FFFFFF' : '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Users size={16} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: reportType === 'attendees' ? '#6D28D9' : '#0F172A' }}>
                  Attendee Registration
                </div>
                <span style={{ fontSize: '0.65rem', padding: '0.12rem 0.4rem', borderRadius: '4px', backgroundColor: reportType === 'attendees' ? '#EDE9FE' : '#F1F5F9', color: '#6D28D9', fontWeight: 700 }}>
                  PDF + CSV
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                Tickets, categories & check-ins
              </div>
            </div>
          </div>
        </div>

        {/* Tab 3: Event-Wise Budget */}
        <div
          onClick={() => setReportType('budgets')}
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '10px',
            backgroundColor: reportType === 'budgets' ? '#ECFDF5' : '#FFFFFF',
            border: `1.5px solid ${reportType === 'budgets' ? '#10B981' : '#E2E8F0'}`,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: reportType === 'budgets' ? '0 2px 8px rgba(16, 185, 129, 0.15)' : 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div 
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: reportType === 'budgets' ? '#10B981' : '#F1F5F9',
                color: reportType === 'budgets' ? '#FFFFFF' : '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Wallet size={16} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: reportType === 'budgets' ? '#047857' : '#0F172A' }}>
                  Budget Reports
                </div>
                <span style={{ fontSize: '0.65rem', padding: '0.12rem 0.4rem', borderRadius: '4px', backgroundColor: reportType === 'budgets' ? '#D1FAE5' : '#F1F5F9', color: '#047857', fontWeight: 700 }}>
                  PDF + CSV
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                Allocated, spent & remaining
              </div>
            </div>
          </div>
        </div>

        {/* Tab 4: Vendor Performance */}
        <div
          onClick={() => setReportType('vendors')}
          style={{
            padding: '1rem 1.15rem',
            borderRadius: '10px',
            backgroundColor: reportType === 'vendors' ? '#FFFBEB' : '#FFFFFF',
            border: `1.5px solid ${reportType === 'vendors' ? '#F59E0B' : '#E2E8F0'}`,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: reportType === 'vendors' ? '0 2px 8px rgba(245, 158, 11, 0.15)' : 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div 
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                backgroundColor: reportType === 'vendors' ? '#F59E0B' : '#F1F5F9',
                color: reportType === 'vendors' ? '#FFFFFF' : '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Store size={16} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: reportType === 'vendors' ? '#B45309' : '#0F172A' }}>
                  Vendor Reports
                </div>
                <span style={{ fontSize: '0.65rem', padding: '0.12rem 0.4rem', borderRadius: '4px', backgroundColor: reportType === 'vendors' ? '#FEF3C7' : '#F1F5F9', color: '#B45309', fontWeight: 700 }}>
                  PDF + CSV
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                Contracts, categories & bookings
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Common Filter Section */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
          <Filter size={16} color="#1677F2" />
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0F172A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Report Query Filters
          </span>
        </div>

        <div 
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.85rem',
            alignItems: 'end'
          }}
        >
          {/* Event Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              Select Event
            </label>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                fontSize: '0.825rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A'
              }}
            >
              <option value="all">All Events</option>
              {eventsList.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          {/* Start Date */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{
                width: '100%',
                padding: '0.45rem 0.65rem',
                fontSize: '0.825rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A'
              }}
            />
          </div>

          {/* End Date */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{
                width: '100%',
                padding: '0.45rem 0.65rem',
                fontSize: '0.825rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A'
              }}
            />
          </div>

          {/* Contextual Status Filter */}
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
              {reportType === 'budgets' ? 'Budget Health' : 'Status Filter'}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                fontSize: '0.825rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#0F172A'
              }}
            >
              <option value="all">All Statuses</option>
              {reportType === 'events' && (
                <>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Ongoing">Ongoing / In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Scheduled">Scheduled</option>
                </>
              )}
              {reportType === 'attendees' && (
                <>
                  <option value="Checked In">Checked In</option>
                  <option value="Registered">Registered (Pending Check-In)</option>
                  <option value="Cancelled">Cancelled</option>
                </>
              )}
              {reportType === 'budgets' && (
                <>
                  <option value="within_budget">Within Budget</option>
                  <option value="high_utilization">High Utilization (&gt;75%)</option>
                  <option value="over_budget">Over Budget (&gt;100%)</option>
                </>
              )}
              {reportType === 'vendors' && (
                <>
                  <option value="Active">Active</option>
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                  <option value="Inactive">Inactive</option>
                </>
              )}
            </select>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button
              onClick={handleApplyFilters}
              disabled={loading}
              style={{
                flex: 1,
                minWidth: '70px',
                padding: '0.52rem 0.75rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#1677F2',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'background-color 0.15s ease'
              }}
            >
              Apply
            </button>
            <button
              onClick={handleResetFilters}
              disabled={loading}
              style={{
                padding: '0.52rem 0.75rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#F1F5F9',
                color: '#475569',
                border: '1px solid #CBD5E1',
                borderRadius: '6px',
                cursor: loading ? 'not-allowed' : 'pointer'
              }}
            >
              Reset
            </button>
            <button
              onClick={() => handleExportCsv()}
              disabled={loading || rawRecords.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.52rem 0.75rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#ECFDF5',
                color: '#059669',
                border: '1px solid #A7F3D0',
                borderRadius: '6px',
                cursor: (loading || rawRecords.length === 0) ? 'not-allowed' : 'pointer'
              }}
              title={`Export filtered ${getReportNameLabel()} to CSV`}
            >
              <FileSpreadsheet size={14} />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => handleExportPdf()}
              disabled={loading || rawRecords.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.52rem 0.75rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#FEF2F2',
                color: '#DC2626',
                border: '1px solid #FECACA',
                borderRadius: '6px',
                cursor: (loading || rawRecords.length === 0) ? 'not-allowed' : 'pointer'
              }}
              title={`Export filtered ${getReportNameLabel()} to PDF`}
            >
              <Download size={14} />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading Indicator */}
      {loading && !reportData && (
        <LoadingIndicator message="Aggregating live report metrics from MySQL..." />
      )}

      {/* 4. Dynamic Summary Cards (Tailored per Report Type) */}
      <div 
        className="reports-kpi-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem'
        }}
      >
        {reportType === 'events' && (
          <>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Total Events</span>
                <Calendar size={18} color="#2563EB" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#0F172A', marginTop: '0.4rem' }}>
                {summaryCards.total_events || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Matched event records
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Completed Events</span>
                <CheckCircle2 size={18} color="#10B981" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#047857', marginTop: '0.4rem' }}>
                {summaryCards.completed_events || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Concluded successfully
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Upcoming Events</span>
                <Clock size={18} color="#F59E0B" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#B45309', marginTop: '0.4rem' }}>
                {summaryCards.upcoming_events || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Scheduled in future
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Total Attendees</span>
                <Users size={18} color="#8B5CF6" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#6D28D9', marginTop: '0.4rem' }}>
                {summaryCards.total_attendees || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Across selected events
              </div>
            </div>
          </>
        )}

        {reportType === 'attendees' && (
          <>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Total Registrations</span>
                <Users size={18} color="#2563EB" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#0F172A', marginTop: '0.4rem' }}>
                {summaryCards.total_registrations || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Registered attendees
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Checked-In Attendees</span>
                <CheckCircle2 size={18} color="#10B981" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#047857', marginTop: '0.4rem' }}>
                {summaryCards.checked_in_attendees || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                {summaryCards.check_in_rate || 0}% check-in rate
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Pending Check-Ins</span>
                <Clock size={18} color="#F59E0B" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#B45309', marginTop: '0.4rem' }}>
                {summaryCards.pending_checkins || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Awaiting event entry
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Ticket Categories</span>
                <Layers size={18} color="#8B5CF6" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#6D28D9', marginTop: '0.4rem' }}>
                {summaryCards.registration_categories || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Active ticket tiers
              </div>
            </div>
          </>
        )}

        {reportType === 'budgets' && (
          <>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Total Budget</span>
                <Wallet size={18} color="#4338CA" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#0F172A', marginTop: '0.4rem' }}>
                {formatCurrency(summaryCards.total_budget)}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Combined allocations
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Approved Spent</span>
                <Receipt size={18} color="#BE123C" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#BE123C', marginTop: '0.4rem' }}>
                {formatCurrency(summaryCards.total_approved_expenses)}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                {formatCurrency(summaryCards.total_pending_expenses)} pending
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Remaining Budget</span>
                <CheckCircle2 size={18} color="#059669" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: '#047857', marginTop: '0.4rem' }}>
                {formatCurrency(summaryCards.remaining_budget)}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Unspent surplus
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Utilization Rate</span>
                <TrendingUp size={18} color="#2563EB" />
              </div>
              <div style={{ fontSize: '1.65rem', fontWeight: 700, color: summaryCards.budget_utilization > 90 ? '#DC2626' : '#2563EB', marginTop: '0.4rem' }}>
                {summaryCards.budget_utilization || 0}%
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                {summaryCards.events_count || 0} events monitored
              </div>
            </div>
          </>
        )}

        {reportType === 'vendors' && (
          <>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Total Vendors</span>
                <Store size={18} color="#2563EB" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#0F172A', marginTop: '0.4rem' }}>
                {summaryCards.total_vendors || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Directory records
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Active Vendors</span>
                <CheckCircle2 size={18} color="#10B981" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#047857', marginTop: '0.4rem' }}>
                {summaryCards.active_vendors || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Approved & ready
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Total Assignments</span>
                <Building2 size={18} color="#8B5CF6" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#6D28D9', marginTop: '0.4rem' }}>
                {summaryCards.total_assignments || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Event bookings
              </div>
            </div>
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                <span>Service Categories</span>
                <Layers size={18} color="#F59E0B" />
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 700, color: '#B45309', marginTop: '0.4rem' }}>
                {summaryCards.service_categories || 0}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.35rem' }}>
                Specializations
              </div>
            </div>
          </>
        )}
      </div>

      {/* 5. Data Visualizations (Tailored per Report Type) */}
      <div 
        className="reports-visualizations-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))',
          gap: '1.25rem'
        }}
      >
        {reportType === 'events' && (
          <>
            {/* Chart 1: Events by Status */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <BarChart3 size={16} color="#1677F2" />
                Events by Lifecycle Status
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {charts.events_by_status && charts.events_by_status.length > 0 ? (
                  charts.events_by_status.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ fontWeight: 600, color: '#334155' }}>{item.status}</span>
                        <span style={{ color: '#64748B' }}>{item.count} events ({item.percentage}%)</span>
                      </div>
                      <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${item.percentage}%`, backgroundColor: '#3B82F6', borderRadius: '4px' }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No status data available.</div>
                )}
              </div>
            </div>

            {/* Chart 2: Event-wise Attendee Count */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <Users size={16} color="#8B5CF6" />
                Event-Wise Attendee Registration Volume
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {charts.attendee_distribution && charts.attendee_distribution.length > 0 ? (
                  charts.attendee_distribution.map((item, idx) => {
                    const maxCount = Math.max(...charts.attendee_distribution.map(e => e.attendee_count), 1);
                    const pct = Math.round((item.attendee_count / maxCount) * 100);
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                          <span style={{ fontWeight: 600, color: '#334155', maxWidth: '220px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.event_name}
                          </span>
                          <span style={{ color: '#64748B' }}>{item.attendee_count} registered ({item.checked_in} checked in)</span>
                        </div>
                        <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, backgroundColor: '#8B5CF6', borderRadius: '4px' }} />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No attendee records.</div>
                )}
              </div>
            </div>
          </>
        )}

        {reportType === 'attendees' && (
          <>
            {/* Chart 1: Registration Trends */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <TrendingUp size={16} color="#1677F2" />
                Recent Registration Trends
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {charts.registration_trends && charts.registration_trends.length > 0 ? (
                  charts.registration_trends.map((item, idx) => {
                    const maxReg = Math.max(...charts.registration_trends.map(t => t.count), 1);
                    const pct = Math.round((item.count / maxReg) * 100);
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                          <span style={{ fontWeight: 600, color: '#334155' }}>{formatDate(item.date)}</span>
                          <span style={{ color: '#64748B' }}>{item.count} registrations</span>
                        </div>
                        <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, backgroundColor: '#1677F2', borderRadius: '4px' }} />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No trend data recorded.</div>
                )}
              </div>
            </div>

            {/* Chart 2: Category Distribution */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <PieChart size={16} color="#8B5CF6" />
                Ticket Category Breakdown
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {charts.category_distribution && charts.category_distribution.length > 0 ? (
                  charts.category_distribution.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ fontWeight: 600, color: '#334155' }}>{item.category}</span>
                        <span style={{ color: '#64748B' }}>{item.count} ({item.percentage}%)</span>
                      </div>
                      <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${item.percentage}%`, backgroundColor: '#8B5CF6', borderRadius: '4px' }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No category data.</div>
                )}
              </div>
            </div>
          </>
        )}

        {reportType === 'budgets' && (
          <>
            {/* Chart 1: Budget vs Approved Expenses */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <Wallet size={16} color="#059669" />
                Budget vs Approved Spending by Event
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {charts.budget_comparison && charts.budget_comparison.length > 0 ? (
                  charts.budget_comparison.map((item, idx) => {
                    const maxBudget = Math.max(...charts.budget_comparison.map(b => b.budget), 1);
                    const bPct = Math.round((item.budget / maxBudget) * 100);
                    const ePct = Math.round((item.approved_expenses / maxBudget) * 100);
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                          <span style={{ fontWeight: 600, color: '#334155', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.event_name}
                          </span>
                          <span style={{ color: '#64748B' }}>
                            {formatCurrency(item.approved_expenses)} / {formatCurrency(item.budget)} ({item.utilization_percentage}%)
                          </span>
                        </div>
                        <div style={{ position: 'relative', height: '10px', backgroundColor: '#F1F5F9', borderRadius: '5px', overflow: 'hidden' }}>
                          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${bPct}%`, backgroundColor: '#CBD5E1', borderRadius: '5px' }} />
                          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${ePct}%`, backgroundColor: '#10B981', borderRadius: '5px' }} />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No budget comparison data.</div>
                )}
              </div>
            </div>

            {/* Chart 2: Financial Utilization Health Overview */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <TrendingUp size={16} color="#3B82F6" />
                Financial Health & Overall Utilization
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '140px' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '2.5rem', fontWeight: 800, color: summaryCards.budget_utilization > 90 ? '#DC2626' : '#059669' }}>
                    {summaryCards.budget_utilization || 0}%
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                    Overall Portfolio Utilization
                  </div>
                  <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#047857', fontWeight: 600 }}>
                    {formatCurrency(summaryCards.remaining_budget)} unallocated surplus
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {reportType === 'vendors' && (
          <>
            {/* Chart 1: Vendor Distribution by Category */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <Layers size={16} color="#F59E0B" />
                Vendors by Service Category
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {charts.vendor_by_category && charts.vendor_by_category.length > 0 ? (
                  charts.vendor_by_category.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ fontWeight: 600, color: '#334155' }}>{item.category}</span>
                        <span style={{ color: '#64748B' }}>{item.count} vendors ({item.percentage}%)</span>
                      </div>
                      <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${item.percentage}%`, backgroundColor: '#F59E0B', borderRadius: '4px' }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No vendor categories recorded.</div>
                )}
              </div>
            </div>

            {/* Chart 2: Vendor Assignment Count */}
            <div className="dash-card" style={{ padding: '1.25rem', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
                <Store size={16} color="#2563EB" />
                Top Assigned Vendors
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {charts.vendor_assignments && charts.vendor_assignments.length > 0 ? (
                  charts.vendor_assignments.map((item, idx) => {
                    const maxA = Math.max(...charts.vendor_assignments.map(v => v.assignments_count), 1);
                    const pct = Math.round((item.assignments_count / maxA) * 100);
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                          <span style={{ fontWeight: 600, color: '#334155' }}>{item.vendor_name}</span>
                          <span style={{ color: '#64748B' }}>{item.assignments_count} event assignments</span>
                        </div>
                        <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, backgroundColor: '#2563EB', borderRadius: '4px' }} />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ color: '#94A3B8', fontSize: '0.85rem', textAlign: 'center', padding: '1.5rem' }}>No vendor assignments.</div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* 6. Main Report Data Table */}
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
        {/* Table Search & Controls Bar */}
        <div 
          style={{
            padding: '1.15rem 1.25rem',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem'
          }}
        >
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>
              {reportType === 'events' && 'Event Performance Master Table'}
              {reportType === 'attendees' && 'Attendee Registration & Check-in Roster'}
              {reportType === 'budgets' && 'Event-Wise Financial & Budget Breakdown'}
              {reportType === 'vendors' && 'Vendor Directory & Assignment Registry'}
            </h3>
            <p style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.15rem' }}>
              Showing {filteredRecords.length} record{filteredRecords.length !== 1 ? 's' : ''} from database
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', color: '#64748B' }} />
              <input
                type="text"
                placeholder="Search table records..."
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
                  minWidth: '220px'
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

            {/* Direct Table-Level Export Buttons */}
            <button
              id="export-csv-table-btn"
              onClick={() => handleExportCsv()}
              disabled={loading || rawRecords.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.45rem 0.8rem',
                fontSize: '0.785rem',
                fontWeight: 600,
                backgroundColor: '#ECFDF5',
                color: '#059669',
                border: '1px solid #A7F3D0',
                borderRadius: '6px',
                cursor: (loading || rawRecords.length === 0) ? 'not-allowed' : 'pointer',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                transition: 'all 0.15s ease'
              }}
              title={`Export current table records to CSV spreadsheet`}
            >
              <FileSpreadsheet size={14} />
              <span>Export CSV</span>
            </button>

            <button
              id="export-pdf-table-btn"
              onClick={() => handleExportPdf()}
              disabled={loading || rawRecords.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.45rem 0.8rem',
                fontSize: '0.785rem',
                fontWeight: 600,
                backgroundColor: '#FEF2F2',
                color: '#DC2626',
                border: '1px solid #FECACA',
                borderRadius: '6px',
                cursor: (loading || rawRecords.length === 0) ? 'not-allowed' : 'pointer',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                transition: 'all 0.15s ease'
              }}
              title={`Export current table records to PDF document`}
            >
              <Download size={14} />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Table Records */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.825rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                {reportType === 'events' && (
                  <>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('event_id')}>
                      ID {sortField === 'event_id' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('event_name')}>
                      Event Name {sortField === 'event_name' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Category</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('event_date')}>
                      Event Date {sortField === 'event_date' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Venue</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Status</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('total_registered_attendees')}>
                      Attendees {sortField === 'total_registered_attendees' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Total Budget</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Expenses</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Remaining</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Utilization</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569', textAlign: 'center' }}>Action</th>
                  </>
                )}

                {reportType === 'attendees' && (
                  <>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('attendee_id')}>
                      ID {sortField === 'attendee_id' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('attendee_name')}>
                      Attendee Name {sortField === 'attendee_name' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Email</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Phone</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Event Name</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('registration_date')}>
                      Reg Date {sortField === 'registration_date' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Category</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Ticket ID</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Attendance Status</th>
                  </>
                )}

                {reportType === 'budgets' && (
                  <>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Event Name</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Category</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Date</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('total_allocated_budget')}>
                      Allocated Budget {sortField === 'total_allocated_budget' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Total Expenses</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Approved Spent</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Pending</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Rejected</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Remaining</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Utilization</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569', textAlign: 'center' }}>Action</th>
                  </>
                )}

                {reportType === 'vendors' && (
                  <>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Vendor ID</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('vendor_name')}>
                      Vendor Name {sortField === 'vendor_name' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Company</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Service Category</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Email</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Phone</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Status</th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }} onClick={() => handleSort('assignments_count')}>
                      Assignments {sortField === 'assignments_count' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#475569' }}>Assigned Events</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {paginatedRecords.length > 0 ? (
                paginatedRecords.map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9', transition: 'background-color 0.1s ease' }}>
                    {reportType === 'events' && (
                      <>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B', fontWeight: 600 }}>#{item.event_id}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>{item.event_name}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                          <span style={{ backgroundColor: '#F1F5F9', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem' }}>
                            {item.event_category}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{formatDate(item.event_date)}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{item.venue_name}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span 
                            style={{
                              padding: '0.2rem 0.55rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              backgroundColor: item.event_status === 'Completed' ? '#DCFCE7' : (item.event_status === 'Cancelled' ? '#FEE2E2' : '#EFF6FF'),
                              color: item.event_status === 'Completed' ? '#15803D' : (item.event_status === 'Cancelled' ? '#B91C1C' : '#1D4ED8')
                            }}
                          >
                            {item.event_status}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                          {item.total_registered_attendees} <span style={{ color: '#059669', fontSize: '0.75rem' }}>({item.checked_in_attendees} checked-in)</span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>{formatCurrency(item.total_budget)}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#BE123C' }}>{formatCurrency(item.total_expenses)}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: item.remaining_budget >= 0 ? '#047857' : '#DC2626' }}>
                          {formatCurrency(item.remaining_budget)}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <div style={{ height: '6px', width: '50px', backgroundColor: '#E2E8F0', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${Math.min(item.budget_utilization, 100)}%`, backgroundColor: item.budget_utilization > 90 ? '#EF4444' : '#10B981' }} />
                            </div>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>{item.budget_utilization}%</span>
                          </div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <button
                              onClick={() => setSelectedEventModal(item)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.3rem 0.55rem',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                borderRadius: '6px',
                                backgroundColor: '#EFF6FF',
                                color: '#1D4ED8',
                                border: '1px solid #BFDBFE',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                              }}
                              title="View Event Details"
                            >
                              <Eye size={12} />
                              <span>Details</span>
                            </button>
                            <button
                              onClick={() => handleExportPdf('events', item.event_id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                padding: '0.3rem 0.5rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                borderRadius: '5px',
                                backgroundColor: '#FEF2F2',
                                color: '#DC2626',
                                border: '1px solid #FECACA',
                                cursor: 'pointer'
                              }}
                              title={`Download PDF for ${item.event_name}`}
                            >
                              <Download size={11} />
                              <span>PDF</span>
                            </button>
                            <button
                              onClick={() => handleExportCsv('events', item.event_id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                padding: '0.3rem 0.5rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                borderRadius: '5px',
                                backgroundColor: '#ECFDF5',
                                color: '#059669',
                                border: '1px solid #A7F3D0',
                                cursor: 'pointer'
                              }}
                              title={`Export CSV for ${item.event_name}`}
                            >
                              <FileSpreadsheet size={11} />
                              <span>CSV</span>
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {reportType === 'attendees' && (
                      <>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B', fontWeight: 600 }}>#{item.attendee_id}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>{item.attendee_name}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{item.email}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{item.phone}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 500, color: '#0F172A' }}>{item.event_name}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{formatDate(item.registration_date)}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{ backgroundColor: '#FAF5FF', color: '#7E22CE', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                            {item.ticket_type}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace', fontSize: '0.75rem', color: '#1E293B' }}>{item.ticket_id}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span 
                            style={{
                              padding: '0.2rem 0.55rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              backgroundColor: item.attendance_status === 'Checked In' ? '#DCFCE7' : (item.attendance_status === 'Cancelled' ? '#FEE2E2' : '#EFF6FF'),
                              color: item.attendance_status === 'Checked In' ? '#15803D' : (item.attendance_status === 'Cancelled' ? '#B91C1C' : '#1D4ED8')
                            }}
                          >
                            {item.attendance_status}
                          </span>
                        </td>
                      </>
                    )}

                    {reportType === 'budgets' && (
                      <>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>{item.event_name}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{item.event_category}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{formatDate(item.event_date)}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: '#0F172A' }}>{formatCurrency(item.total_allocated_budget)}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{formatCurrency(item.total_expenses)}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#BE123C' }}>{formatCurrency(item.approved_expenses)}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#D97706' }}>{formatCurrency(item.pending_expenses)}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{formatCurrency(item.rejected_expenses)}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: item.remaining_budget >= 0 ? '#047857' : '#DC2626' }}>
                          {formatCurrency(item.remaining_budget)}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span 
                            style={{
                              padding: '0.2rem 0.55rem',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              backgroundColor: item.is_over_budget ? '#FEE2E2' : (item.is_high_utilization ? '#FEF3C7' : '#DCFCE7'),
                              color: item.is_over_budget ? '#B91C1C' : (item.is_high_utilization ? '#B45309' : '#15803D')
                            }}
                          >
                            {item.budget_utilization_percentage}%
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <button
                              onClick={() => handleExportPdf('budgets', item.event_id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                padding: '0.3rem 0.5rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                borderRadius: '5px',
                                backgroundColor: '#FEF2F2',
                                color: '#DC2626',
                                border: '1px solid #FECACA',
                                cursor: 'pointer'
                              }}
                              title={`Download Budget PDF for ${item.event_name}`}
                            >
                              <Download size={11} />
                              <span>PDF</span>
                            </button>
                            <button
                              onClick={() => handleExportCsv('budgets', item.event_id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.2rem',
                                padding: '0.3rem 0.5rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                borderRadius: '5px',
                                backgroundColor: '#ECFDF5',
                                color: '#059669',
                                border: '1px solid #A7F3D0',
                                cursor: 'pointer'
                              }}
                              title={`Export Budget CSV for ${item.event_name}`}
                            >
                              <FileSpreadsheet size={11} />
                              <span>CSV</span>
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {reportType === 'vendors' && (
                      <>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B', fontWeight: 600 }}>#{item.vendor_id}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0F172A' }}>{item.vendor_name}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{item.company_name}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{ backgroundColor: '#FFFBEB', color: '#B45309', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                            {item.service_category}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{item.email}</td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748B' }}>{item.phone}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{ padding: '0.2rem 0.55rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: '#DCFCE7', color: '#15803D' }}>
                            {item.vendor_status}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: '#2563EB', textAlign: 'center' }}>
                          {item.assignments_count}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#475569', fontSize: '0.75rem', maxWidth: '200px' }}>
                          {item.assigned_events && item.assigned_events.length > 0 ? item.assigned_events.join(', ') : 'None assigned'}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="11" style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8' }}>
                    <AlertCircle size={24} style={{ margin: '0 auto 0.5rem', display: 'block', color: '#CBD5E1' }} />
                    <p style={{ fontWeight: 600, color: '#64748B', margin: 0 }}>No records found matching the active filters.</p>
                    <p style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>Try clearing your date range, event selector, or search query.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredRecords.length > pageSize && (
          <div 
            style={{
              padding: '0.85rem 1.25rem',
              borderTop: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.8rem',
              color: '#64748B'
            }}
          >
            <div>
              Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, filteredRecords.length)} of {filteredRecords.length} records
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <button
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                style={{
                  padding: '0.35rem 0.65rem',
                  borderRadius: '4px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <span>Page {currentPage} of {totalPages}</span>
              <button
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages}
                style={{
                  padding: '0.35rem 0.65rem',
                  borderRadius: '4px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 7. Individual Event Details Modal */}
      {selectedEventModal && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem'
          }}
          onClick={() => setSelectedEventModal(null)}
        >
          <div 
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              maxWidth: '560px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              overflow: 'hidden'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div 
              style={{
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#F8FAFC'
              }}
            >
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>
                  Event #{selectedEventModal.event_id} Performance Details
                </span>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0F172A', margin: '0.15rem 0 0' }}>
                  {selectedEventModal.event_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEventModal(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748B',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  borderRadius: '6px'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Event Metadata Badges */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <span style={{ padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
                  {selectedEventModal.event_category}
                </span>
                <span style={{ padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: selectedEventModal.event_status === 'Completed' ? '#DCFCE7' : '#EFF6FF', color: selectedEventModal.event_status === 'Completed' ? '#15803D' : '#1D4ED8' }}>
                  {selectedEventModal.event_status}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>
                  📅 {formatDate(selectedEventModal.event_date)}
                </span>
              </div>

              {/* Venue & Location */}
              <div style={{ padding: '0.85rem', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748B', textTransform: 'uppercase' }}>Assigned Venue</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0F172A', marginTop: '0.2rem' }}>
                  {selectedEventModal.venue_name}
                </div>
                {selectedEventModal.venue_location && (
                  <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.1rem' }}>
                    📍 {selectedEventModal.venue_location}
                  </div>
                )}
              </div>

              {/* Attendance Statistics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                <div style={{ textAlign: 'center', padding: '0.75rem', borderRadius: '8px', backgroundColor: '#EFF6FF', border: '1px solid #DBEAFE' }}>
                  <div style={{ fontSize: '0.7rem', color: '#1D4ED8', fontWeight: 600, textTransform: 'uppercase' }}>Registered</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1D4ED8', marginTop: '0.15rem' }}>
                    {selectedEventModal.total_registered_attendees}
                  </div>
                </div>
                <div style={{ textAlign: 'center', padding: '0.75rem', borderRadius: '8px', backgroundColor: '#FAF5FF', border: '1px solid #F3E8FF' }}>
                  <div style={{ fontSize: '0.7rem', color: '#7E22CE', fontWeight: 600, textTransform: 'uppercase' }}>Active</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#7E22CE', marginTop: '0.15rem' }}>
                    {selectedEventModal.active_attendees}
                  </div>
                </div>
                <div style={{ textAlign: 'center', padding: '0.75rem', borderRadius: '8px', backgroundColor: '#ECFDF5', border: '1px solid #D1FAE5' }}>
                  <div style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 600, textTransform: 'uppercase' }}>Checked In</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#047857', marginTop: '0.15rem' }}>
                    {selectedEventModal.checked_in_attendees}
                  </div>
                </div>
              </div>

              {/* Financial Snapshot */}
              <div style={{ padding: '0.85rem', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <span style={{ color: '#64748B' }}>Total Allocated Budget:</span>
                  <span style={{ fontWeight: 700, color: '#0F172A' }}>{formatCurrency(selectedEventModal.total_budget)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <span style={{ color: '#64748B' }}>Total Approved Expenses:</span>
                  <span style={{ fontWeight: 700, color: '#BE123C' }}>{formatCurrency(selectedEventModal.total_expenses)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <span style={{ color: '#64748B' }}>Remaining Surplus Budget:</span>
                  <span style={{ fontWeight: 700, color: selectedEventModal.remaining_budget >= 0 ? '#047857' : '#DC2626' }}>
                    {formatCurrency(selectedEventModal.remaining_budget)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', borderTop: '1px solid #F1F5F9', paddingTop: '0.4rem' }}>
                  <span style={{ color: '#64748B' }}>Budget Utilization Rate:</span>
                  <span style={{ fontWeight: 700, color: '#1E293B' }}>{selectedEventModal.budget_utilization}%</span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div 
              style={{
                padding: '0.85rem 1.5rem',
                borderTop: '1px solid #E2E8F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                flexWrap: 'wrap',
                gap: '0.55rem',
                backgroundColor: '#F8FAFC'
              }}
            >
              <button
                onClick={() => handleExportCsv('events', selectedEventModal.event_id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  border: '1px solid #A7F3D0',
                  cursor: 'pointer'
                }}
                title="Export this event report to CSV"
              >
                <FileSpreadsheet size={13} />
                <span>Export CSV</span>
              </button>
              <button
                onClick={() => handleExportPdf('events', selectedEventModal.event_id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  backgroundColor: '#FEF2F2',
                  color: '#DC2626',
                  border: '1px solid #FECACA',
                  cursor: 'pointer'
                }}
                title="Export this event report to PDF"
              >
                <Download size={13} />
                <span>Export PDF</span>
              </button>
              <button
                onClick={() => {
                  setSelectedEventId(selectedEventModal.event_id);
                  setSelectedEventModal(null);
                  fetchReportData({ event_id: selectedEventModal.event_id });
                }}
                style={{
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  backgroundColor: '#1677F2',
                  color: '#FFFFFF',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                Filter Report to this Event
              </button>
              <button
                onClick={() => setSelectedEventModal(null)}
                style={{
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  borderRadius: '6px',
                  backgroundColor: '#FFFFFF',
                  color: '#475569',
                  border: '1px solid #CBD5E1',
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
