import React, { useState, useEffect, useMemo } from 'react';
import { 
  Wallet, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  PieChart, 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar, 
  Building2, 
  Utensils, 
  Users, 
  Megaphone, 
  Truck, 
  Wrench,
  Filter,
  ArrowUpRight,
  Info,
  Download,
  FileSpreadsheet
} from 'lucide-react';
import { api, formatApiError } from '../api/api';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import AlertBanner from '../components/AlertBanner';
import LoadingIndicator from '../components/LoadingIndicator';

// Predefined 6 standard expense categories
const EXPENSE_CATEGORIES = [
  { id: 'Venue', label: 'Venue', icon: Building2, color: '#3B82F6', bg: '#EFF6FF' },
  { id: 'Catering', label: 'Catering', icon: Utensils, color: '#F59E0B', bg: '#FFFBEB' },
  { id: 'Staffing', label: 'Staffing', icon: Users, color: '#8B5CF6', bg: '#F5F3FF' },
  { id: 'Marketing', label: 'Marketing', icon: Megaphone, color: '#EC4899', bg: '#FDF2F8' },
  { id: 'Logistics', label: 'Logistics', icon: Truck, color: '#06B6D4', bg: '#ECFEFF' },
  { id: 'Equipment', label: 'Equipment', icon: Wrench, color: '#10B981', bg: '#ECFDF5' }
];

export default function BudgetExpenses({ globalSearch = '', setActiveTab }) {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [budgetSummary, setBudgetSummary] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Search & Filter state
  const [search, setSearch] = useState(globalSearch || '');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Alerts
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Modals state
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [budgetForm, setBudgetForm] = useState({ total_budget: '' });
  const [isSubmittingBudget, setIsSubmittingBudget] = useState(false);

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    category: 'Venue',
    amount: '',
    expense_date: new Date().toISOString().split('T')[0],
    description: ''
  });
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  const [deletingExpense, setDeletingExpense] = useState(null);

  // Load events list on mount
  const loadEvents = async () => {
    try {
      setLoading(true);
      const evList = await api.getEvents();
      const eventsData = Array.isArray(evList) ? evList : (evList?.results || []);
      setEvents(eventsData);
      if (eventsData.length > 0 && !selectedEventId) {
        setSelectedEventId(String(eventsData[0].id));
      }
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  // Sync global search prop
  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== null) {
      setSearch(globalSearch);
    }
  }, [globalSearch]);

  // Load budget summary & expenses when selected event changes
  const loadEventFinancials = async (eventId) => {
    if (!eventId) return;
    try {
      setSummaryLoading(true);
      setErrorMsg(null);

      // Fetch summary and expenses concurrently
      const [summaryRes, expensesRes] = await Promise.all([
        api.getBudgetSummary(eventId).catch(err => {
          // If summary fails, fallback to query endpoint
          return api.getBudgetsSummaryQuery(eventId).catch(() => null);
        }),
        api.getExpenses({ event: eventId })
      ]);

      if (summaryRes) {
        setBudgetSummary(summaryRes);
      } else {
        // Find event to get local fallback
        const ev = events.find(e => String(e.id) === String(eventId));
        setBudgetSummary({
          event_id: Number(eventId),
          event_name: ev?.name || 'Selected Event',
          budget_id: null,
          total_budget: Number(ev?.budget) || 0,
          total_expenses: 0,
          remaining_budget: Number(ev?.budget) || 0,
          budget_utilization_percentage: 0,
          category_breakdown: {}
        });
      }

      const expList = Array.isArray(expensesRes) ? expensesRes : (expensesRes?.results || []);
      setExpenses(expList);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to load budget and expense data.'));
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      loadEventFinancials(selectedEventId);
    }
  }, [selectedEventId]);

  const selectedEvent = useMemo(() => {
    return events.find(e => String(e.id) === String(selectedEventId));
  }, [events, selectedEventId]);

  // Filtered expenses list
  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const matchesSearch = !search.trim() || 
        (exp.title && exp.title.toLowerCase().includes(search.toLowerCase())) ||
        (exp.description && exp.description.toLowerCase().includes(search.toLowerCase()));
      const matchesCategory = categoryFilter === 'ALL' || exp.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [expenses, search, categoryFilter]);

  // Format INR currency
  const formatINR = (val) => {
    const num = Number(val) || 0;
    return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Open Budget Modal
  const handleOpenBudgetModal = () => {
    const currentBudget = budgetSummary?.total_budget || selectedEvent?.budget || 0;
    setBudgetForm({
      total_budget: currentBudget > 0 ? currentBudget : ''
    });
    setIsBudgetModalOpen(true);
  };

  // Submit Budget Form
  const handleBudgetSubmit = async (e) => {
    e.preventDefault();
    const budgetVal = parseFloat(budgetForm.total_budget);
    if (isNaN(budgetVal) || budgetVal <= 0) {
      setErrorMsg('Total budget must be a valid positive number greater than 0.');
      return;
    }

    setIsSubmittingBudget(true);
    setErrorMsg(null);
    try {
      if (budgetSummary?.budget_id) {
        // Update existing budget
        await api.updateBudget(budgetSummary.budget_id, {
          event: Number(selectedEventId),
          total_budget: budgetVal
        });
        setSuccessMsg(`Budget updated to ${formatINR(budgetVal)} successfully!`);
      } else {
        // Create new budget assignment
        await api.createBudget({
          event: Number(selectedEventId),
          total_budget: budgetVal
        });
        setSuccessMsg(`Budget assigned at ${formatINR(budgetVal)} successfully!`);
      }
      setIsBudgetModalOpen(false);
      await loadEventFinancials(selectedEventId);
      await loadEvents();
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to save event budget.'));
    } finally {
      setIsSubmittingBudget(false);
    }
  };

  // Open Expense Modal (Create or Edit)
  const handleOpenExpenseModal = (expense = null) => {
    if (expense) {
      setEditingExpense(expense);
      setExpenseForm({
        title: expense.title,
        category: expense.category,
        amount: expense.amount,
        expense_date: expense.expense_date || new Date().toISOString().split('T')[0],
        description: expense.description || ''
      });
    } else {
      setEditingExpense(null);
      setExpenseForm({
        title: '',
        category: 'Venue',
        amount: '',
        expense_date: new Date().toISOString().split('T')[0],
        description: ''
      });
    }
    setIsExpenseModalOpen(true);
  };

  // Submit Expense Form
  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!expenseForm.title.trim()) {
      setErrorMsg('Expense title is required.');
      return;
    }
    const amtVal = parseFloat(expenseForm.amount);
    if (isNaN(amtVal) || amtVal <= 0) {
      setErrorMsg('Expense amount must be greater than 0.');
      return;
    }

    setIsSubmittingExpense(true);
    setErrorMsg(null);

    const payload = {
      event: Number(selectedEventId),
      title: expenseForm.title.trim(),
      category: expenseForm.category,
      amount: amtVal,
      expense_date: expenseForm.expense_date,
      description: expenseForm.description.trim()
    };

    try {
      if (editingExpense) {
        await api.updateExpense(editingExpense.id, payload);
        setSuccessMsg(`Expense "${payload.title}" updated successfully!`);
      } else {
        await api.createExpense(payload);
        setSuccessMsg(`Expense "${payload.title}" recorded successfully!`);
      }
      setIsExpenseModalOpen(false);
      await loadEventFinancials(selectedEventId);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to save expense.'));
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  // Confirm and Delete Expense
  const handleDeleteExpenseConfirm = async () => {
    if (!deletingExpense) return;
    try {
      await api.deleteExpense(deletingExpense.id);
      setSuccessMsg(`Expense "${deletingExpense.title}" deleted.`);
      setDeletingExpense(null);
      await loadEventFinancials(selectedEventId);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to delete expense.'));
      setDeletingExpense(null);
    }
  };

  // Calculate dynamic color for progress bar
  const utilization = Number(budgetSummary?.budget_utilization_percentage) || 0;
  const isOverBudget = budgetSummary?.is_over_budget || (budgetSummary?.remaining_budget < 0);
  const progressBarColor = isOverBudget ? '#EF4444' : (utilization > 80 ? '#F59E0B' : '#10B981');

  if (loading) {
    return <LoadingIndicator message="Loading Budget & Expense Management..." />;
  }

  return (
    <div className="budget-expenses-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* 1. Header & Event Selector Bar */}
      <div className="dash-card" style={{ padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Wallet size={26} color="#1677F2" />
              Budget Tracking & Expense Management
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#64748B', marginTop: '0.25rem' }}>
              Real-time financial control, category-level tracking, and budget utilization monitoring.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Event Selector Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label htmlFor="event-select" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                Event:
              </label>
              <select
                id="event-select"
                className="input-select"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                style={{
                  minWidth: '240px',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  fontWeight: 600,
                  color: '#1E293B',
                  fontSize: '0.875rem'
                }}
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.start_at ? new Date(ev.start_at).toLocaleDateString() : 'Date TBD'})
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Actions */}
            <button
              className="btn btn-secondary"
              onClick={handleOpenBudgetModal}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
            >
              <DollarSign size={16} />
              {budgetSummary?.budget_id ? 'Update Budget' : 'Assign Budget'}
            </button>

            <button
              className="btn btn-primary"
              onClick={() => handleOpenExpenseModal()}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
            >
              <Plus size={16} />
              Add Expense
            </button>

            {/* Direct Budget Report Exports */}
            <button
              type="button"
              onClick={() => {
                const link = document.createElement('a');
                link.href = api.getReportExportPdfUrl({ report_type: 'budgets', event_id: selectedEventId });
                link.target = '_blank';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.55rem 0.85rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#FFFFFF',
                color: '#DC2626',
                border: '1px solid #FECACA',
                borderRadius: '8px',
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)'
              }}
              title="Download Event Budget Report (PDF)"
            >
              <Download size={14} />
              <span>Budget PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const link = document.createElement('a');
                link.href = api.getReportExportCsvUrl({ report_type: 'budgets', event_id: selectedEventId });
                link.target = '_blank';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.55rem 0.85rem',
                fontSize: '0.825rem',
                fontWeight: 600,
                backgroundColor: '#FFFFFF',
                color: '#059669',
                border: '1px solid #A7F3D0',
                borderRadius: '8px',
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)'
              }}
              title="Export Event Budget Report (CSV)"
            >
              <FileSpreadsheet size={14} />
              <span>Budget CSV</span>
            </button>
          </div>
        </div>

        {/* Selected Event Context Pill Banner */}
        {selectedEvent && (
          <div style={{
            marginTop: '1rem',
            padding: '0.65rem 1rem',
            backgroundColor: '#F8FAFC',
            borderRadius: '8px',
            border: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            fontSize: '0.825rem',
            color: '#475569'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
              <span><strong>Type:</strong> {selectedEvent.event_type || 'Event'}</span>
              <span><strong>Venue:</strong> {selectedEvent.venue_display || selectedEvent.venue_name || 'TBD'}</span>
              <span><strong>Status:</strong> <span className={`badge ${selectedEvent.status === 'Confirmed' ? 'badge-success' : 'badge-info'}`}>{selectedEvent.status}</span></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748B' }}>
              <Calendar size={14} />
              <span>{selectedEvent.start_at ? new Date(selectedEvent.start_at).toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : 'Date not set'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Alert Messages */}
      {errorMsg && (
        <AlertBanner type="danger" message={errorMsg} onClose={() => setErrorMsg(null)} />
      )}
      {successMsg && (
        <AlertBanner type="success" message={successMsg} onClose={() => setSuccessMsg(null)} />
      )}

      {/* 2. Four KPI Metric Cards */}
      <div className="events-stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
        {/* Card 1: Total Budget */}
        <div className="events-stat-box" id="stat-total-budget" style={{ position: 'relative', overflow: 'hidden' }}>
          <div className="events-stat-icon" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
            <Wallet size={22} strokeWidth={2.2} />
          </div>
          <div className="events-stat-text">
            <span className="events-stat-label">TOTAL BUDGET</span>
            <span className="events-stat-value" style={{ color: '#0F172A' }}>
              {formatINR(budgetSummary?.total_budget)}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
              {budgetSummary?.budget_id ? 'Allocated via Budget API' : 'From Event Record'}
            </span>
          </div>
        </div>

        {/* Card 2: Total Expenses */}
        <div className="events-stat-box" id="stat-total-expenses">
          <div className="events-stat-icon" style={{ backgroundColor: '#FEF2F2', color: '#EF4444' }}>
            <TrendingUp size={22} strokeWidth={2.2} />
          </div>
          <div className="events-stat-text">
            <span className="events-stat-label">TOTAL EXPENSES</span>
            <span className="events-stat-value" style={{ color: '#EF4444' }}>
              {formatINR(budgetSummary?.total_expenses)}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
              {expenses.length} recorded expense{expenses.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Card 3: Remaining Budget */}
        <div className="events-stat-box" id="stat-remaining-budget">
          <div 
            className="events-stat-icon" 
            style={{ 
              backgroundColor: isOverBudget ? '#FEE2E2' : '#ECFDF5', 
              color: isOverBudget ? '#DC2626' : '#10B981' 
            }}
          >
            {isOverBudget ? <TrendingDown size={22} strokeWidth={2.2} /> : <TrendingDown size={22} strokeWidth={2.2} style={{ transform: 'scaleY(-1)' }} />}
          </div>
          <div className="events-stat-text">
            <span className="events-stat-label">REMAINING BUDGET</span>
            <span 
              className="events-stat-value" 
              style={{ color: isOverBudget ? '#DC2626' : '#10B981' }}
            >
              {formatINR(budgetSummary?.remaining_budget)}
            </span>
            <div style={{ marginTop: '3px' }}>
              {isOverBudget ? (
                <span className="badge" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C', fontSize: '0.7rem', fontWeight: 700 }}>
                  DEFICIT / OVER BUDGET
                </span>
              ) : (
                <span className="badge" style={{ backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '0.7rem', fontWeight: 700 }}>
                  SURPLUS AVAILABLE
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Budget Utilization (%) */}
        <div className="events-stat-box" id="stat-budget-utilization">
          <div className="events-stat-icon" style={{ backgroundColor: '#F5F3FF', color: '#8B5CF6' }}>
            <PieChart size={22} strokeWidth={2.2} />
          </div>
          <div className="events-stat-text" style={{ width: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="events-stat-label">BUDGET UTILIZATION</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: progressBarColor }}>
                {utilization.toFixed(1)}%
              </span>
            </div>
            <span className="events-stat-value" style={{ color: progressBarColor, fontSize: '1.35rem' }}>
              {utilization.toFixed(1)}%
            </span>
            {/* Visual Progress Bar */}
            <div style={{ width: '100%', height: '7px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden', marginTop: '6px' }}>
              <div 
                style={{ 
                  height: '100%', 
                  width: `${Math.min(utilization, 100)}%`, 
                  backgroundColor: progressBarColor,
                  borderRadius: '4px',
                  transition: 'width 0.4s ease-in-out'
                }} 
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Expense Categories Breakdown Grid */}
      <div className="dash-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0F172A' }}>
              Expense Breakdown by Category
            </h2>
            <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
              Predefined departmental cost allocation across 6 standard categories
            </p>
          </div>
          <span style={{ fontSize: '0.78rem', color: '#94A3B8', fontWeight: 600 }}>
            6 Core Categories
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem' }}>
          {EXPENSE_CATEGORIES.map(cat => {
            const Icon = cat.icon;
            const categoryData = budgetSummary?.category_breakdown?.[cat.id] || { total_amount: 0, percentage: 0 };
            const spent = categoryData.total_amount || 0;
            const pct = categoryData.percentage || 0;
            const count = expenses.filter(e => e.category === cat.id).length;

            return (
              <div 
                key={cat.id}
                onClick={() => setCategoryFilter(categoryFilter === cat.id ? 'ALL' : cat.id)}
                style={{
                  padding: '1rem',
                  borderRadius: '10px',
                  border: categoryFilter === cat.id ? `2px solid ${cat.color}` : '1px solid #E2E8F0',
                  backgroundColor: categoryFilter === cat.id ? cat.bg : '#FAFCFF',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
                  <div style={{ 
                    width: '34px', 
                    height: '34px', 
                    borderRadius: '8px', 
                    backgroundColor: cat.bg, 
                    color: cat.color, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center' 
                  }}>
                    <Icon size={18} />
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: cat.color }}>
                    {pct.toFixed(1)}%
                  </span>
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1E293B' }}>
                  {cat.label}
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0F172A', marginTop: '2px' }}>
                  {formatINR(spent)}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '4px' }}>
                  {count} transaction{count === 1 ? '' : 's'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Expense Management Table */}
      <div className="dash-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0F172A' }}>
              Expenses Log ({filteredExpenses.length})
            </h2>
            <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
              Detailed line-item records for {selectedEvent?.name || 'this event'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Category Filter Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                className={`btn ${categoryFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                onClick={() => setCategoryFilter('ALL')}
              >
                All
              </button>
              {EXPENSE_CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  className={`btn ${categoryFilter === cat.id ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                  onClick={() => setCategoryFilter(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div style={{ position: 'relative', minWidth: '200px' }}>
              <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
              <input
                type="text"
                placeholder="Search expenses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.45rem 0.75rem 0.45rem 2rem',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.825rem'
                }}
              />
            </div>

            <button
              className="btn btn-primary"
              onClick={() => handleOpenExpenseModal()}
              style={{ fontSize: '0.825rem', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Plus size={15} />
              Add Expense
            </button>
          </div>
        </div>

        {/* Expenses Table */}
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #E2E8F0', color: '#64748B', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.75rem 1rem' }}>Title & Description</th>
                <th style={{ padding: '0.75rem 1rem' }}>Category</th>
                <th style={{ padding: '0.75rem 1rem' }}>Date</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Amount</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: '3rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                      <Wallet size={36} color="#CBD5E1" />
                      <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#64748B' }}>
                        No expenses found for this selection
                      </span>
                      <span style={{ fontSize: '0.8rem' }}>
                        Click "Add Expense" to record line items such as Venue, Catering, Staffing, or Equipment.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => {
                  const catConfig = EXPENSE_CATEGORIES.find(c => c.id === exp.category) || {
                    color: '#64748B',
                    bg: '#F1F5F9'
                  };

                  return (
                    <tr 
                      key={exp.id} 
                      style={{ borderBottom: '1px solid #F1F5F9', transition: 'background-color 0.15s ease' }}
                    >
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <div style={{ fontWeight: 600, color: '#0F172A', fontSize: '0.875rem' }}>
                          {exp.title}
                        </div>
                        {exp.description && (
                          <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px', maxWidth: '360px' }}>
                            {exp.description}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span 
                          style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            padding: '0.25rem 0.65rem', 
                            borderRadius: '9999px', 
                            fontSize: '0.75rem', 
                            fontWeight: 700, 
                            backgroundColor: catConfig.bg, 
                            color: catConfig.color 
                          }}
                        >
                          {exp.category}
                        </span>
                      </td>
                      <td style={{ padding: '0.85rem 1rem', fontSize: '0.825rem', color: '#475569' }}>
                        {exp.expense_date ? new Date(exp.expense_date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>
                        {formatINR(exp.amount)}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                          <button
                            className="btn-icon"
                            title="Edit Expense"
                            onClick={() => handleOpenExpenseModal(exp)}
                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#2563EB', cursor: 'pointer' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            className="btn-icon"
                            title="Delete Expense"
                            onClick={() => setDeletingExpense(exp)}
                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#EF4444', cursor: 'pointer' }}
                          >
                            <Trash2 size={14} />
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
      </div>

      {/* MODAL 1: Assign / Edit Budget Modal */}
      <Modal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        title={budgetSummary?.budget_id ? "Update Event Budget" : "Assign Event Budget"}
        maxWidth="500px"
      >
        <form onSubmit={handleBudgetSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Target Event
            </label>
            <div style={{ padding: '0.65rem 0.85rem', backgroundColor: '#F1F5F9', borderRadius: '6px', fontSize: '0.875rem', fontWeight: 600, color: '#1E293B' }}>
              {selectedEvent?.name || 'Selected Event'}
            </div>
          </div>

          <div>
            <label htmlFor="budget-amount" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Total Budget Amount (₹) *
            </label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748B' }}>₹</span>
              <input
                id="budget-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g. 250000.00"
                value={budgetForm.total_budget}
                onChange={(e) => setBudgetForm({ ...budgetForm, total_budget: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem 0.55rem 1.85rem',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.95rem',
                  fontWeight: 600
                }}
              />
            </div>
            <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.3rem', display: 'block' }}>
              Must be a positive value greater than zero. Synchronizes with Event budget.
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsBudgetModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmittingBudget}
            >
              {isSubmittingBudget ? 'Saving...' : (budgetSummary?.budget_id ? 'Update Budget' : 'Assign Budget')}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Add / Edit Expense Modal */}
      <Modal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        title={editingExpense ? "Edit Expense Entry" : "Record New Expense"}
        maxWidth="540px"
      >
        <form onSubmit={handleExpenseSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Event
            </label>
            <div style={{ padding: '0.65rem 0.85rem', backgroundColor: '#F1F5F9', borderRadius: '6px', fontSize: '0.875rem', fontWeight: 600, color: '#1E293B' }}>
              {selectedEvent?.name || 'Selected Event'}
            </div>
          </div>

          <div>
            <label htmlFor="expense-title" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Expense Title *
            </label>
            <input
              id="expense-title"
              type="text"
              required
              placeholder="e.g. Auditorium Hall Rental Deposit"
              value={expenseForm.title}
              onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label htmlFor="expense-category" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Category *
              </label>
              <select
                id="expense-category"
                required
                value={expenseForm.category}
                onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  fontSize: '0.875rem'
                }}
              >
                {EXPENSE_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="expense-amount" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Amount (₹) *
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748B' }}>₹</span>
                <input
                  id="expense-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem 0.55rem 1.85rem',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.875rem',
                    fontWeight: 600
                  }}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="expense-date" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Expense Date *
            </label>
            <input
              id="expense-date"
              type="date"
              required
              value={expenseForm.expense_date}
              onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <div>
            <label htmlFor="expense-desc" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Description / Vendor Reference
            </label>
            <textarea
              id="expense-desc"
              rows="3"
              placeholder="e.g. Paid 50% advance invoice to venue management team."
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                fontSize: '0.875rem',
                resize: 'vertical'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsExpenseModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmittingExpense}
            >
              {isSubmittingExpense ? 'Saving...' : (editingExpense ? 'Save Changes' : 'Record Expense')}
            </button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE MODAL */}
      <ConfirmModal
        isOpen={Boolean(deletingExpense)}
        onClose={() => setDeletingExpense(null)}
        onConfirm={handleDeleteExpenseConfirm}
        title="Delete Expense Entry"
        message={`Are you sure you want to delete "${deletingExpense?.title}" for ${formatINR(deletingExpense?.amount)}? This action cannot be undone and will recalculate total expenses.`}
        confirmText="Delete Expense"
        isDanger={true}
      />
    </div>
  );
}

