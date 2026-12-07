import React, { useState, useEffect, useMemo } from 'react';
import { 
  Award, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Building2, 
  User, 
  Mail, 
  Phone, 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  CreditCard, 
  Check, 
  X, 
  AlertTriangle, 
  Calendar, 
  Filter, 
  ShieldCheck, 
  FileText,
  PieChart
} from 'lucide-react';
import { api, formatApiError } from '../api/api';
import Modal from '../components/Modal';
import ConfirmModal from '../components/ConfirmModal';
import AlertBanner from '../components/AlertBanner';
import LoadingIndicator from '../components/LoadingIndicator';

// Predefined 6 sponsorship categories with colors
const SPONSORSHIP_CATEGORIES = [
  { id: 'Title Sponsor', label: 'Title Sponsor', color: '#7C3AED', bg: '#F5F3FF', badge: 'badge-purple' },
  { id: 'Platinum Sponsor', label: 'Platinum Sponsor', color: '#0284C7', bg: '#F0F9FF', badge: 'badge-blue' },
  { id: 'Gold Sponsor', label: 'Gold Sponsor', color: '#D97706', bg: '#FFFBEB', badge: 'badge-amber' },
  { id: 'Silver Sponsor', label: 'Silver Sponsor', color: '#475569', bg: '#F8FAFC', badge: 'badge-slate' },
  { id: 'Bronze Sponsor', label: 'Bronze Sponsor', color: '#B45309', bg: '#FEF3C7', badge: 'badge-bronze' },
  { id: 'General Sponsor', label: 'General Sponsor', color: '#10B981', bg: '#ECFDF5', badge: 'badge-green' }
];

export default function SponsorshipApproval({ globalSearch = '', setActiveTab }) {
  // Navigation sub-tab: 'sponsorships' or 'approvals'
  const [activeSubTab, setActiveSubTab] = useState('sponsorships');

  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [loading, setLoading] = useState(true);

  // Sponsorship state
  const [sponsorships, setSponsorships] = useState([]);
  const [sponsorshipSummary, setSponsorshipSummary] = useState(null);
  const [sponsorSearch, setSponsorSearch] = useState(globalSearch || '');
  const [sponsorCategoryFilter, setSponsorCategoryFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');

  // Expense Approval state
  const [expenses, setExpenses] = useState([]);
  const [budgetSummary, setBudgetSummary] = useState(null);
  const [expenseSearch, setExpenseSearch] = useState('');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState('ALL');

  // Modals state
  const [isSponsorModalOpen, setIsSponsorModalOpen] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState(null);
  const [sponsorForm, setSponsorForm] = useState({
    sponsor_name: '',
    contact_person: '',
    email: '',
    phone: '',
    sponsorship_amount: '',
    sponsorship_category: 'Gold Sponsor',
    amount_received: '0.00',
    notes: ''
  });
  const [isSubmittingSponsor, setIsSubmittingSponsor] = useState(false);
  const [deletingSponsor, setDeletingSponsor] = useState(null);

  // Payment Record Modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [payingSponsor, setPayingSponsor] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  // Approval Review Modals (Approve / Reject)
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    action: 'approve', // 'approve' or 'reject'
    expense: null,
    remarks: '',
    isSubmitting: false
  });

  // Alerts
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Load events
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

  // Sync global search
  useEffect(() => {
    if (globalSearch !== undefined && globalSearch !== null) {
      setSponsorSearch(globalSearch);
      setExpenseSearch(globalSearch);
    }
  }, [globalSearch]);

  // Load event-specific data (Sponsorships, Summary, Expenses, Budget Summary)
  const loadEventData = async (eventId) => {
    if (!eventId) return;
    try {
      setErrorMsg(null);
      const [spListRes, spSummaryRes, expListRes, bSummaryRes] = await Promise.all([
        api.getSponsorships({ event: eventId }),
        api.getSponsorshipSummary(eventId).catch(() => api.getSponsorshipSummaryQuery(eventId).catch(() => null)),
        api.getExpenses({ event: eventId }),
        api.getBudgetSummary(eventId).catch(() => null)
      ]);

      setSponsorships(Array.isArray(spListRes) ? spListRes : (spListRes?.results || []));
      setSponsorshipSummary(spSummaryRes);
      setExpenses(Array.isArray(expListRes) ? expListRes : (expListRes?.results || []));
      setBudgetSummary(bSummaryRes);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to load event sponsorship & approval data.'));
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      loadEventData(selectedEventId);
    }
  }, [selectedEventId]);

  const selectedEvent = useMemo(() => {
    return events.find(e => String(e.id) === String(selectedEventId));
  }, [events, selectedEventId]);

  // Currency Formatter
  const formatINR = (val) => {
    const num = Number(val) || 0;
    return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Filtered sponsorships
  const filteredSponsors = useMemo(() => {
    return sponsorships.filter(sp => {
      const matchesSearch = !sponsorSearch.trim() ||
        (sp.sponsor_name && sp.sponsor_name.toLowerCase().includes(sponsorSearch.toLowerCase())) ||
        (sp.contact_person && sp.contact_person.toLowerCase().includes(sponsorSearch.toLowerCase())) ||
        (sp.email && sp.email.toLowerCase().includes(sponsorSearch.toLowerCase()));
      const matchesCategory = sponsorCategoryFilter === 'ALL' || sp.sponsorship_category === sponsorCategoryFilter;
      const matchesPayment = paymentStatusFilter === 'ALL' || sp.payment_status === paymentStatusFilter;
      return matchesSearch && matchesCategory && matchesPayment;
    });
  }, [sponsorships, sponsorSearch, sponsorCategoryFilter, paymentStatusFilter]);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const matchesSearch = !expenseSearch.trim() ||
        (exp.title && exp.title.toLowerCase().includes(expenseSearch.toLowerCase())) ||
        (exp.description && exp.description.toLowerCase().includes(expenseSearch.toLowerCase()));
      const matchesStatus = approvalStatusFilter === 'ALL' || exp.approval_status === approvalStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [expenses, expenseSearch, approvalStatusFilter]);

  // Pending expenses count
  const pendingExpenses = useMemo(() => {
    return expenses.filter(e => e.approval_status === 'Pending');
  }, [expenses]);

  // Approved expenses
  const approvedExpenses = useMemo(() => {
    return expenses.filter(e => e.approval_status === 'Approved');
  }, [expenses]);

  // Rejected expenses
  const rejectedExpenses = useMemo(() => {
    return expenses.filter(e => e.approval_status === 'Rejected');
  }, [expenses]);

  // Open Add/Edit Sponsor Modal
  const handleOpenSponsorModal = (sponsor = null) => {
    if (sponsor) {
      setEditingSponsor(sponsor);
      setSponsorForm({
        sponsor_name: sponsor.sponsor_name,
        contact_person: sponsor.contact_person || '',
        email: sponsor.email || '',
        phone: sponsor.phone || '',
        sponsorship_amount: sponsor.sponsorship_amount,
        sponsorship_category: sponsor.sponsorship_category,
        amount_received: sponsor.amount_received || '0.00',
        notes: sponsor.notes || ''
      });
    } else {
      setEditingSponsor(null);
      setSponsorForm({
        sponsor_name: '',
        contact_person: '',
        email: '',
        phone: '',
        sponsorship_amount: '',
        sponsorship_category: 'Gold Sponsor',
        amount_received: '0.00',
        notes: ''
      });
    }
    setIsSponsorModalOpen(true);
  };

  // Submit Sponsor Form
  const handleSponsorSubmit = async (e) => {
    e.preventDefault();
    if (!sponsorForm.sponsor_name.trim()) {
      setErrorMsg('Sponsor name is required.');
      return;
    }
    const amt = parseFloat(sponsorForm.sponsorship_amount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg('Sponsorship amount must be strictly greater than zero.');
      return;
    }
    const rec = parseFloat(sponsorForm.amount_received || '0');
    if (isNaN(rec) || rec < 0) {
      setErrorMsg('Amount received cannot be negative.');
      return;
    }
    if (rec > amt) {
      setErrorMsg(`Amount received (${formatINR(rec)}) cannot exceed pledged sponsorship amount (${formatINR(amt)}).`);
      return;
    }

    setIsSubmittingSponsor(true);
    setErrorMsg(null);

    const payload = {
      event: Number(selectedEventId),
      sponsor_name: sponsorForm.sponsor_name.trim(),
      contact_person: sponsorForm.contact_person.trim(),
      email: sponsorForm.email.trim(),
      phone: sponsorForm.phone.trim(),
      sponsorship_amount: amt,
      sponsorship_category: sponsorForm.sponsorship_category,
      amount_received: rec,
      notes: sponsorForm.notes.trim()
    };

    try {
      if (editingSponsor) {
        await api.updateSponsorship(editingSponsor.id, payload);
        setSuccessMsg(`Sponsorship for "${payload.sponsor_name}" updated successfully!`);
      } else {
        await api.createSponsorship(payload);
        setSuccessMsg(`Sponsor "${payload.sponsor_name}" registered successfully!`);
      }
      setIsSponsorModalOpen(false);
      await loadEventData(selectedEventId);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to save sponsorship details.'));
    } finally {
      setIsSubmittingSponsor(false);
    }
  };

  // Delete Sponsor Confirm
  const handleDeleteSponsorConfirm = async () => {
    if (!deletingSponsor) return;
    try {
      await api.deleteSponsorship(deletingSponsor.id);
      setSuccessMsg(`Sponsor "${deletingSponsor.sponsor_name}" removed.`);
      setDeletingSponsor(null);
      await loadEventData(selectedEventId);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to delete sponsorship.'));
      setDeletingSponsor(null);
    }
  };

  // Open Payment Modal
  const handleOpenPaymentModal = (sponsor) => {
    setPayingSponsor(sponsor);
    setPaymentAmount('');
    setIsPaymentModalOpen(true);
  };

  // Submit Payment
  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    const amt = parseFloat(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg('Payment amount must be strictly greater than zero.');
      return;
    }

    const currentRec = parseFloat(payingSponsor.amount_received || '0');
    const promised = parseFloat(payingSponsor.sponsorship_amount || '0');
    if (currentRec + amt > promised) {
      setErrorMsg(`Payment of ${formatINR(amt)} exceeds remaining promised amount (${formatINR(promised - currentRec)}).`);
      return;
    }

    setIsSubmittingPayment(true);
    setErrorMsg(null);
    try {
      await api.recordSponsorshipPayment(payingSponsor.id, {
        amount: amt,
        mode: 'add'
      });
      setSuccessMsg(`Payment of ${formatINR(amt)} recorded for "${payingSponsor.sponsor_name}"!`);
      setIsPaymentModalOpen(false);
      await loadEventData(selectedEventId);
    } catch (err) {
      setErrorMsg(formatApiError(err, 'Failed to record payment.'));
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  // Open Review Modal (Approve or Reject)
  const handleOpenReviewModal = (expense, action) => {
    setReviewModal({
      isOpen: true,
      action,
      expense,
      remarks: action === 'approve' ? 'Approved by organizer.' : '',
      isSubmitting: false
    });
  };

  // Submit Review (Approve or Reject)
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    const { action, expense, remarks } = reviewModal;
    setReviewModal(prev => ({ ...prev, isSubmitting: true }));
    setErrorMsg(null);

    try {
      if (action === 'approve') {
        await api.approveExpense(expense.id, { remarks });
        setSuccessMsg(`Expense "${expense.title}" has been approved! Budget spending recalculated.`);
      } else {
        await api.rejectExpense(expense.id, { remarks });
        setSuccessMsg(`Expense "${expense.title}" has been rejected.`);
      }
      setReviewModal(prev => ({ ...prev, isOpen: false }));
      await loadEventData(selectedEventId);
    } catch (err) {
      setErrorMsg(formatApiError(err, `Failed to ${action} expense.`));
      setReviewModal(prev => ({ ...prev, isSubmitting: false }));
    }
  };

  if (loading) {
    return <LoadingIndicator message="Loading Sponsorship & Approval Management..." />;
  }

  return (
    <div className="sponsorship-approval-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* 1. Header & Event Selector Bar */}
      <div className="dash-card" style={{ padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Award size={26} color="#7C3AED" />
              Sponsorship Management & Approval Workflow
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#64748B', marginTop: '0.25rem' }}>
              Track sponsor revenue, manage corporate partnerships, and conduct authorized organizer expense approvals.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Event Selector Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label htmlFor="sp-event-select" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                Event:
              </label>
              <select
                id="sp-event-select"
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

            {/* Quick Action Button */}
            {activeSubTab === 'sponsorships' ? (
              <button
                className="btn btn-primary"
                onClick={() => handleOpenSponsorModal()}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
              >
                <Plus size={16} />
                Register Sponsor
              </button>
            ) : (
              <button
                className="btn btn-secondary"
                onClick={() => setActiveTab('budgets')}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}
              >
                <DollarSign size={16} />
                Budget View
              </button>
            )}
          </div>
        </div>

        {/* Selected Event Context Pill */}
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
              <span><strong>Event:</strong> {selectedEvent.name}</span>
              <span><strong>Type:</strong> {selectedEvent.event_type || 'Event'}</span>
              <span><strong>Venue:</strong> {selectedEvent.venue_display || selectedEvent.venue_name || 'TBD'}</span>
              <span><strong>Official Budget:</strong> {formatINR(budgetSummary?.total_budget || selectedEvent.budget)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748B' }}>
              <Calendar size={14} />
              <span>{selectedEvent.start_at ? new Date(selectedEvent.start_at).toLocaleDateString('en-IN', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : 'Date not set'}</span>
            </div>
          </div>
        )}

        {/* Sub-Tab Navigation Bar */}
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.25rem', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.5rem' }}>
          <button
            className={`btn ${activeSubTab === 'sponsorships' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveSubTab('sponsorships')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 1.25rem', fontWeight: 600 }}
          >
            <Award size={16} />
            Sponsorship & Revenue ({sponsorships.length})
          </button>
          <button
            className={`btn ${activeSubTab === 'approvals' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveSubTab('approvals')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 1.25rem', fontWeight: 600, position: 'relative' }}
          >
            <ShieldCheck size={16} />
            Expense Approvals
            {pendingExpenses.length > 0 && (
              <span style={{
                backgroundColor: '#EF4444',
                color: '#FFFFFF',
                borderRadius: '9999px',
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '0.1rem 0.45rem',
                marginLeft: '0.35rem'
              }}>
                {pendingExpenses.length} pending
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Alert Messages */}
      {errorMsg && <AlertBanner type="danger" message={errorMsg} onClose={() => setErrorMsg(null)} />}
      {successMsg && <AlertBanner type="success" message={successMsg} onClose={() => setSuccessMsg(null)} />}

      {/* ========================================================================= */}
      {/* VIEW 1: SPONSORSHIP & REVENUE DASHBOARD */}
      {/* ========================================================================= */}
      {activeSubTab === 'sponsorships' && (
        <>
          {/* 4 Metric Cards */}
          <div className="events-stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
            {/* Card 1: Total Sponsors */}
            <div className="events-stat-box" id="stat-total-sponsors">
              <div className="events-stat-icon" style={{ backgroundColor: '#F5F3FF', color: '#7C3AED' }}>
                <Award size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">TOTAL SPONSORS</span>
                <span className="events-stat-value" style={{ color: '#0F172A' }}>
                  {sponsorshipSummary?.sponsor_count || sponsorships.length}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                  Corporate Partnerships
                </span>
              </div>
            </div>

            {/* Card 2: Total Sponsorship Value */}
            <div className="events-stat-box" id="stat-total-value">
              <div className="events-stat-icon" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
                <TrendingUp size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">TOTAL SPONSORSHIP VALUE</span>
                <span className="events-stat-value" style={{ color: '#2563EB' }}>
                  {formatINR(sponsorshipSummary?.total_sponsorship_value)}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                  Pledged Commercial Value
                </span>
              </div>
            </div>

            {/* Card 3: Total Sponsorship Revenue */}
            <div className="events-stat-box" id="stat-total-revenue">
              <div className="events-stat-icon" style={{ backgroundColor: '#ECFDF5', color: '#10B981' }}>
                <DollarSign size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">ACTUAL REVENUE RECEIVED</span>
                <span className="events-stat-value" style={{ color: '#10B981' }}>
                  {formatINR(sponsorshipSummary?.total_sponsorship_revenue)}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#059669', marginTop: '2px', fontWeight: 600 }}>
                  {sponsorshipSummary?.total_sponsorship_value > 0 
                    ? `${((sponsorshipSummary.total_sponsorship_revenue / sponsorshipSummary.total_sponsorship_value) * 100).toFixed(1)}% Collected`
                    : 'No Pledges Yet'}
                </span>
              </div>
            </div>

            {/* Card 4: Pending Sponsorship Amount */}
            <div className="events-stat-box" id="stat-pending-amount">
              <div className="events-stat-icon" style={{ backgroundColor: '#FFFBEB', color: '#D97706' }}>
                <Clock size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">PENDING REVENUE</span>
                <span className="events-stat-value" style={{ color: '#D97706' }}>
                  {formatINR(sponsorshipSummary?.pending_sponsorship_amount)}
                </span>
                <div style={{ marginTop: '2px' }}>
                  {sponsorshipSummary?.pending_sponsorship_amount > 0 ? (
                    <span className="badge" style={{ backgroundColor: '#FEF3C7', color: '#92400E', fontSize: '0.7rem', fontWeight: 700 }}>
                      Awaiting Collection
                    </span>
                  ) : (
                    <span className="badge" style={{ backgroundColor: '#DCFCE7', color: '#166534', fontSize: '0.7rem', fontWeight: 700 }}>
                      Fully Realized
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Category Tiers Breakdown Grid */}
          <div className="dash-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0F172A' }}>
                  Sponsorship Tiers & Revenue Breakdown
                </h2>
                <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                  Realized revenue vs. pledged amounts across 6 official corporate partnership tiers
                </p>
              </div>
              <span style={{ fontSize: '0.78rem', color: '#94A3B8', fontWeight: 600 }}>
                6 Official Tiers
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem' }}>
              {SPONSORSHIP_CATEGORIES.map(cat => {
                const tierData = sponsorshipSummary?.categories_breakdown?.[cat.id] || { total_value: 0, total_revenue: 0, sponsor_count: 0 };
                const isSelected = sponsorCategoryFilter === cat.id;

                return (
                  <div
                    key={cat.id}
                    onClick={() => setSponsorCategoryFilter(isSelected ? 'ALL' : cat.id)}
                    style={{
                      padding: '1rem',
                      borderRadius: '10px',
                      border: isSelected ? `2px solid ${cat.color}` : '1px solid #E2E8F0',
                      backgroundColor: isSelected ? cat.bg : '#FAFCFF',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: cat.color }}>
                        {cat.label}
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748B' }}>
                        {tierData.sponsor_count} sponsor{tierData.sponsor_count === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0F172A' }}>
                      {formatINR(tierData.total_revenue)}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>
                      of {formatINR(tierData.total_value)} pledged
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sponsors Management Table */}
          <div className="dash-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0F172A' }}>
                  Registered Sponsors ({filteredSponsors.length})
                </h2>
                <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                  Corporate agreements, tier allocations, and collection status for {selectedEvent?.name}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                {/* Category Filter */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <button
                    className={`btn ${sponsorCategoryFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ fontSize: '0.78rem', padding: '0.35rem 0.65rem' }}
                    onClick={() => setSponsorCategoryFilter('ALL')}
                  >
                    All Tiers
                  </button>
                  {SPONSORSHIP_CATEGORIES.slice(0, 4).map(c => (
                    <button
                      key={c.id}
                      className={`btn ${sponsorCategoryFilter === c.id ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.78rem', padding: '0.35rem 0.65rem' }}
                      onClick={() => setSponsorCategoryFilter(c.id)}
                    >
                      {c.label.replace(' Sponsor', '')}
                    </button>
                  ))}
                </div>

                {/* Payment Status Filter */}
                <select
                  value={paymentStatusFilter}
                  onChange={(e) => setPaymentStatusFilter(e.target.value)}
                  style={{
                    padding: '0.45rem 0.75rem',
                    borderRadius: '6px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.825rem',
                    backgroundColor: '#FFFFFF',
                    fontWeight: 600
                  }}
                >
                  <option value="ALL">All Payment Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Partially Paid">Partially Paid</option>
                  <option value="Received">Received / Paid</option>
                </select>

                {/* Search */}
                <div style={{ position: 'relative', minWidth: '180px' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                  <input
                    type="text"
                    placeholder="Search sponsor..."
                    value={sponsorSearch}
                    onChange={(e) => setSponsorSearch(e.target.value)}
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
                  onClick={() => handleOpenSponsorModal()}
                  style={{ fontSize: '0.825rem', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={15} />
                  Register Sponsor
                </button>
              </div>
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #E2E8F0', color: '#64748B', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Sponsor Organization</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Tier</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Pledged Value</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Revenue Received</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Pending</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Payment Status</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSponsors.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ padding: '3rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                          <Award size={36} color="#CBD5E1" />
                          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#64748B' }}>
                            No corporate sponsors found
                          </span>
                          <span style={{ fontSize: '0.8rem' }}>
                            Click "Register Sponsor" to add Title, Platinum, Gold, Silver, or Bronze partners.
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredSponsors.map(sp => {
                      const catConfig = SPONSORSHIP_CATEGORIES.find(c => c.id === sp.sponsorship_category) || {
                        color: '#64748B',
                        bg: '#F1F5F9'
                      };

                      let statusBadgeStyle = { backgroundColor: '#FEF3C7', color: '#B45309' }; // Pending
                      if (sp.payment_status === 'Received') {
                        statusBadgeStyle = { backgroundColor: '#DCFCE7', color: '#15803D' };
                      } else if (sp.payment_status === 'Partially Paid') {
                        statusBadgeStyle = { backgroundColor: '#DBEAFE', color: '#1D4ED8' };
                      }

                      return (
                        <tr key={sp.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.875rem' }}>
                              {sp.sponsor_name}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '2px' }}>
                              {sp.contact_person && <span><User size={12} style={{ display: 'inline', marginRight: 2 }} /> {sp.contact_person}</span>}
                              {sp.email && <span><Mail size={12} style={{ display: 'inline', marginRight: 2 }} /> {sp.email}</span>}
                            </div>
                          </td>
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              backgroundColor: catConfig.bg,
                              color: catConfig.color
                            }}>
                              {sp.sponsorship_category}
                            </span>
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>
                            {formatINR(sp.sponsorship_amount)}
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, fontSize: '0.9rem', color: '#10B981' }}>
                            {formatINR(sp.amount_received)}
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 600, fontSize: '0.85rem', color: '#D97706' }}>
                            {formatINR(sp.pending_amount)}
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              ...statusBadgeStyle
                            }}>
                              {sp.payment_status}
                            </span>
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                              {sp.payment_status !== 'Received' && (
                                <button
                                  className="btn-icon"
                                  title="Record Payment"
                                  onClick={() => handleOpenPaymentModal(sp)}
                                  style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #BBF7D0', backgroundColor: '#F0FDF4', color: '#16A34A', cursor: 'pointer' }}
                                >
                                  <CreditCard size={14} />
                                </button>
                              )}
                              <button
                                className="btn-icon"
                                title="Edit Sponsor"
                                onClick={() => handleOpenSponsorModal(sp)}
                                style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#2563EB', cursor: 'pointer' }}
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                className="btn-icon"
                                title="Delete Sponsor"
                                onClick={() => setDeletingSponsor(sp)}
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
        </>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: EXPENSE APPROVAL DASHBOARD */}
      {/* ========================================================================= */}
      {activeSubTab === 'approvals' && (
        <>
          {/* 4 Metric Cards */}
          <div className="events-stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))' }}>
            {/* Card 1: Total Requests */}
            <div className="events-stat-box" id="stat-total-requests">
              <div className="events-stat-icon" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
                <FileText size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">TOTAL REQUESTS</span>
                <span className="events-stat-value" style={{ color: '#0F172A' }}>
                  {expenses.length}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                  Requested: {formatINR(budgetSummary?.total_requested_expenses || expenses.reduce((s, e) => s + Number(e.amount), 0))}
                </span>
              </div>
            </div>

            {/* Card 2: Pending Approvals Queue */}
            <div className="events-stat-box" id="stat-pending-approvals">
              <div className="events-stat-icon" style={{ backgroundColor: '#FFFBEB', color: '#D97706' }}>
                <Clock size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">PENDING APPROVALS</span>
                <span className="events-stat-value" style={{ color: '#D97706' }}>
                  {pendingExpenses.length}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#B45309', marginTop: '2px', fontWeight: 600 }}>
                  Awaiting Review ({formatINR(pendingExpenses.reduce((s, e) => s + Number(e.amount), 0))})
                </span>
              </div>
            </div>

            {/* Card 3: Approved Expenses (Official Spending) */}
            <div className="events-stat-box" id="stat-approved-expenses">
              <div className="events-stat-icon" style={{ backgroundColor: '#ECFDF5', color: '#10B981' }}>
                <CheckCircle2 size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">APPROVED EXPENSES</span>
                <span className="events-stat-value" style={{ color: '#10B981' }}>
                  {approvedExpenses.length}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#059669', marginTop: '2px', fontWeight: 700 }}>
                  Official Spent: {formatINR(budgetSummary?.approved_expenses || approvedExpenses.reduce((s, e) => s + Number(e.amount), 0))}
                </span>
              </div>
            </div>

            {/* Card 4: Rejected Expenses */}
            <div className="events-stat-box" id="stat-rejected-expenses">
              <div className="events-stat-icon" style={{ backgroundColor: '#FEF2F2', color: '#EF4444' }}>
                <XCircle size={22} strokeWidth={2.2} />
              </div>
              <div className="events-stat-text">
                <span className="events-stat-label">REJECTED REQUESTS</span>
                <span className="events-stat-value" style={{ color: '#EF4444' }}>
                  {rejectedExpenses.length}
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                  Excluded: {formatINR(rejectedExpenses.reduce((s, e) => s + Number(e.amount), 0))}
                </span>
              </div>
            </div>
          </div>

          {/* Pending Approval Requests Section (Actionable) */}
          <div className="dash-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={20} color="#D97706" />
                  Pending Approvals Queue ({pendingExpenses.length})
                </h2>
                <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                  Expenses awaiting review by authorized organizers. Approved spending automatically updates the budget utilization.
                </p>
              </div>
              <span className="badge" style={{ backgroundColor: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: '0.75rem' }}>
                ORGANIZER ACTION REQUIRED
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #E2E8F0', color: '#64748B', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Expense Request</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Category</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Request Date</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Amount</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Approval Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingExpenses.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                          <CheckCircle2 size={34} color="#10B981" />
                          <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#166534' }}>
                            All caught up! No pending expense requests awaiting approval.
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    pendingExpenses.map(exp => (
                      <tr key={exp.id} style={{ borderBottom: '1px solid #F1F5F9', backgroundColor: '#FFFDF7' }}>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.875rem' }}>
                            {exp.title}
                          </div>
                          {exp.description && (
                            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                              {exp.description}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span className="badge badge-blue" style={{ fontSize: '0.75rem' }}>
                            {exp.category}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.825rem', color: '#475569' }}>
                          {exp.request_date || exp.expense_date}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 800, fontSize: '0.95rem', color: '#0F172A' }}>
                          {formatINR(exp.amount)}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                            <button
                              className="btn btn-primary"
                              onClick={() => handleOpenReviewModal(exp, 'approve')}
                              style={{
                                fontSize: '0.78rem',
                                padding: '0.35rem 0.75rem',
                                backgroundColor: '#10B981',
                                borderColor: '#059669',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                            >
                              <Check size={14} />
                              Approve
                            </button>
                            <button
                              className="btn btn-danger"
                              onClick={() => handleOpenReviewModal(exp, 'reject')}
                              style={{
                                fontSize: '0.78rem',
                                padding: '0.35rem 0.75rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.3rem'
                              }}
                            >
                              <X size={14} />
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Full Approval History / Audit Trail Table */}
          <div className="dash-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0F172A' }}>
                  Expense History & Audit Log ({filteredExpenses.length})
                </h2>
                <p style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                  Full record of pending, approved, and rejected line-items with reviewer remarks
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                {/* Status Filter */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {['ALL', 'Pending', 'Approved', 'Rejected'].map(st => (
                    <button
                      key={st}
                      className={`btn ${approvalStatusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '0.78rem', padding: '0.35rem 0.65rem' }}
                      onClick={() => setApprovalStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {/* Search */}
                <div style={{ position: 'relative', minWidth: '180px' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                  <input
                    type="text"
                    placeholder="Search expenses..."
                    value={expenseSearch}
                    onChange={(e) => setExpenseSearch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.45rem 0.75rem 0.45rem 2rem',
                      borderRadius: '6px',
                      border: '1px solid #CBD5E1',
                      fontSize: '0.825rem'
                    }}
                  />
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #E2E8F0', color: '#64748B', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Title</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Category</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Amount</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Approval Status</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Reviewed By</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Organizer Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8' }}>
                        No expense records match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map(exp => {
                      let badgeBg = '#FEF3C7';
                      let badgeColor = '#B45309';
                      if (exp.approval_status === 'Approved') {
                        badgeBg = '#DCFCE7';
                        badgeColor = '#15803D';
                      } else if (exp.approval_status === 'Rejected') {
                        badgeBg = '#FEE2E2';
                        badgeColor = '#B91C1C';
                      }

                      return (
                        <tr key={exp.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <div style={{ fontWeight: 600, color: '#0F172A', fontSize: '0.875rem' }}>
                              {exp.title}
                            </div>
                            {exp.description && (
                              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                                {exp.description}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '0.85rem 1rem' }}>
                            <span className="badge badge-slate" style={{ fontSize: '0.72rem' }}>
                              {exp.category}
                            </span>
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>
                            {formatINR(exp.amount)}
                          </td>
                          <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              backgroundColor: badgeBg,
                              color: badgeColor
                            }}>
                              {exp.approval_status}
                            </span>
                          </td>
                          <td style={{ padding: '0.85rem 1rem', fontSize: '0.825rem', color: '#475569' }}>
                            {exp.reviewed_by_username ? (
                              <span>@{exp.reviewed_by_username}</span>
                            ) : (
                              <span style={{ color: '#94A3B8' }}>Unreviewed</span>
                            )}
                          </td>
                          <td style={{ padding: '0.85rem 1rem', fontSize: '0.825rem', color: '#64748B', maxWidth: '300px' }}>
                            {exp.approval_remarks || '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT SPONSOR */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isSponsorModalOpen}
        onClose={() => setIsSponsorModalOpen(false)}
        title={editingSponsor ? "Edit Sponsor Details" : "Register Corporate Sponsor"}
        maxWidth="540px"
      >
        <form onSubmit={handleSponsorSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Target Event
            </label>
            <div style={{ padding: '0.65rem 0.85rem', backgroundColor: '#F1F5F9', borderRadius: '6px', fontSize: '0.875rem', fontWeight: 600, color: '#1E293B' }}>
              {selectedEvent?.name || 'Selected Event'}
            </div>
          </div>

          <div>
            <label htmlFor="sponsor-name" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Sponsor Organization Name *
            </label>
            <input
              id="sponsor-name"
              type="text"
              required
              placeholder="e.g. Google Cloud, Infosys, Microsoft"
              value={sponsorForm.sponsor_name}
              onChange={(e) => setSponsorForm({ ...sponsorForm, sponsor_name: e.target.value })}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.875rem' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label htmlFor="contact-person" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Contact Person
              </label>
              <input
                id="contact-person"
                type="text"
                placeholder="e.g. Priya Sharma"
                value={sponsorForm.contact_person}
                onChange={(e) => setSponsorForm({ ...sponsorForm, contact_person: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.875rem' }}
              />
            </div>
            <div>
              <label htmlFor="sponsor-email" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Email Address
              </label>
              <input
                id="sponsor-email"
                type="email"
                placeholder="partner@company.com"
                value={sponsorForm.email}
                onChange={(e) => setSponsorForm({ ...sponsorForm, email: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.875rem' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label htmlFor="sponsor-phone" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Phone Number
              </label>
              <input
                id="sponsor-phone"
                type="text"
                placeholder="+91 9876543210"
                value={sponsorForm.phone}
                onChange={(e) => setSponsorForm({ ...sponsorForm, phone: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.875rem' }}
              />
            </div>

            <div>
              <label htmlFor="sponsor-category" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Sponsorship Tier *
              </label>
              <select
                id="sponsor-category"
                required
                value={sponsorForm.sponsorship_category}
                onChange={(e) => setSponsorForm({ ...sponsorForm, sponsorship_category: e.target.value })}
                style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontSize: '0.875rem', fontWeight: 600 }}
              >
                {SPONSORSHIP_CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label htmlFor="sponsor-amount" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Pledged Amount (₹) *
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748B' }}>₹</span>
                <input
                  id="sponsor-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="e.g. 50000.00"
                  value={sponsorForm.sponsorship_amount}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, sponsorship_amount: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 1.85rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.9rem', fontWeight: 600 }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="amount-received" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                Amount Received to Date (₹)
              </label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748B' }}>₹</span>
                <input
                  id="amount-received"
                  type="number"
                  step="0.01"
                  min="0.00"
                  placeholder="0.00"
                  value={sponsorForm.amount_received}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, amount_received: e.target.value })}
                  style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 1.85rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.9rem', fontWeight: 600 }}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="sponsor-notes" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Deliverables & Agreement Notes
            </label>
            <textarea
              id="sponsor-notes"
              rows="2"
              placeholder="e.g. Booth #101, logo on banner, 5 delegate passes"
              value={sponsorForm.notes}
              onChange={(e) => setSponsorForm({ ...sponsorForm, notes: e.target.value })}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsSponsorModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmittingSponsor}
            >
              {isSubmittingSponsor ? 'Saving...' : (editingSponsor ? 'Save Changes' : 'Register Sponsor')}
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 2: RECORD PAYMENT */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        title="Record Sponsorship Payment"
        maxWidth="460px"
      >
        <form onSubmit={handlePaymentSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.85rem', color: '#64748B' }}>Sponsor:</div>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>{payingSponsor?.sponsor_name}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', backgroundColor: '#F8FAFC', padding: '0.75rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Total Pledged:</div>
              <div style={{ fontWeight: 700, color: '#0F172A' }}>{formatINR(payingSponsor?.sponsorship_amount)}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Already Received:</div>
              <div style={{ fontWeight: 700, color: '#10B981' }}>{formatINR(payingSponsor?.amount_received)}</div>
            </div>
          </div>

          <div>
            <label htmlFor="pay-amount" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Payment Amount to Add (₹) *
            </label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: '#64748B' }}>₹</span>
              <input
                id="pay-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g. 15000.00"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 1.85rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.95rem', fontWeight: 700 }}
              />
            </div>
            <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.25rem', display: 'block' }}>
              Outstanding balance: {formatINR(payingSponsor?.pending_amount)}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setIsPaymentModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmittingPayment}>
              {isSubmittingPayment ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* MODAL 3: APPROVE / REJECT EXPENSE REVIEW */}
      {/* ========================================================================= */}
      <Modal
        isOpen={reviewModal.isOpen}
        onClose={() => setReviewModal(prev => ({ ...prev, isOpen: false }))}
        title={reviewModal.action === 'approve' ? "Approve Expense Request" : "Reject Expense Request"}
        maxWidth="500px"
      >
        <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{
            padding: '0.85rem',
            backgroundColor: reviewModal.action === 'approve' ? '#ECFDF5' : '#FEF2F2',
            borderRadius: '8px',
            border: `1px solid ${reviewModal.action === 'approve' ? '#A7F3D0' : '#FECACA'}`
          }}>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>
              {reviewModal.expense?.title}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.35rem', fontSize: '0.85rem' }}>
              <span style={{ color: '#475569' }}>Category: <strong>{reviewModal.expense?.category}</strong></span>
              <span style={{ fontWeight: 800, color: reviewModal.action === 'approve' ? '#047857' : '#B91C1C', fontSize: '1.05rem' }}>
                {formatINR(reviewModal.expense?.amount)}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="review-remarks" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Organizer Remarks / Audit Note {reviewModal.action === 'reject' && '*'}
            </label>
            <textarea
              id="review-remarks"
              rows="3"
              required={reviewModal.action === 'reject'}
              placeholder={reviewModal.action === 'approve' ? "e.g. Cleared by Finance & Operations committee." : "e.g. Exceeds allocated catering budget; please provide itemized quote."}
              value={reviewModal.remarks}
              onChange={(e) => setReviewModal({ ...reviewModal, remarks: e.target.value })}
              style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setReviewModal(prev => ({ ...prev, isOpen: false }))}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`btn ${reviewModal.action === 'approve' ? 'btn-primary' : 'btn-danger'}`}
              disabled={reviewModal.isSubmitting}
            >
              {reviewModal.isSubmitting ? 'Processing...' : (reviewModal.action === 'approve' ? 'Confirm Approval' : 'Confirm Rejection')}
            </button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE SPONSOR MODAL */}
      <ConfirmModal
        isOpen={Boolean(deletingSponsor)}
        onClose={() => setDeletingSponsor(null)}
        onConfirm={handleDeleteSponsorConfirm}
        title="Delete Corporate Sponsorship"
        message={`Are you sure you want to remove "${deletingSponsor?.sponsor_name}" (${deletingSponsor?.sponsorship_category}) for ${formatINR(deletingSponsor?.sponsorship_amount)}?`}
        confirmText="Delete Sponsor"
        isDanger={true}
      />
    </div>
  );
}

