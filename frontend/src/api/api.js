// EventSphere API Client

const API_BASE = '/api';

/**
 * Formats DRF backend error payloads into a clear readable string.
 */
export function formatApiError(errorData, fallback = 'An unexpected error occurred') {
  if (!errorData) return fallback;
  if (typeof errorData === 'string') return errorData;
  if (errorData.data) errorData = errorData.data;
  if (typeof errorData === 'string') return errorData;
  if (errorData.detail) return errorData.detail;
  if (errorData.error) return errorData.error;
  if (errorData.message && typeof errorData.message === 'string') return errorData.message;

  const messages = [];
  for (const [key, value] of Object.entries(errorData)) {
    if (key === 'status' || key === 'valid' || key === 'isNetworkError') continue;
    const formattedKey = key === 'non_field_errors' ? '' : `${key.charAt(0).toUpperCase() + key.slice(1).replace('_', ' ')}: `;
    if (Array.isArray(value)) {
      messages.push(`${formattedKey}${value.join(', ')}`);
    } else if (typeof value === 'object' && value !== null) {
      messages.push(`${formattedKey}${JSON.stringify(value)}`);
    } else {
      messages.push(`${formattedKey}${value}`);
    }
  }

  return messages.length > 0 ? messages.join(' | ') : fallback;
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {})
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get('content-type');
    let data = null;
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const err = new Error(formatApiError(data, `Request failed with status ${response.status}`));
      err.data = data;
      err.status = response.status;
      throw err;
    }

    return data;
  } catch (error) {
    if (error.status) throw error;
    const netErr = new Error(`Cannot connect to backend server at ${url}. Please ensure Django server is running.`);
    netErr.isNetworkError = true;
    throw netErr;
  }
}

export const api = {
  // Dashboard, Reports & Health
  getDashboard: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/dashboard/${qs ? `?${qs}` : ''}`);
  },
  getOrganizerSummary: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/dashboard/organizer-summary/${qs ? `?${qs}` : ''}`);
  },
  getReports: (params = {}) => {
    const query = new URLSearchParams();
    if (params.report_type) query.append('report_type', params.report_type);
    if (params.type) query.append('type', params.type);
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.event) query.append('event', params.event);
    if (params.start_date) query.append('start_date', params.start_date);
    if (params.end_date) query.append('end_date', params.end_date);
    if (params.status) query.append('status', params.status);
    if (params.category) query.append('category', params.category);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return request(`/reports/${qs ? `?${qs}` : ''}`);
  },
  getEventReport: (params = {}) => {
    const query = new URLSearchParams(params);
    const qs = query.toString();
    return request(`/reports/events/${qs ? `?${qs}` : ''}`);
  },
  getAttendeeReport: (params = {}) => {
    const query = new URLSearchParams(params);
    const qs = query.toString();
    return request(`/reports/attendees/${qs ? `?${qs}` : ''}`);
  },
  getBudgetReport: (params = {}) => {
    const query = new URLSearchParams(params);
    const qs = query.toString();
    return request(`/reports/budgets/${qs ? `?${qs}` : ''}`);
  },
  getVendorReport: (params = {}) => {
    const query = new URLSearchParams(params);
    const qs = query.toString();
    return request(`/reports/vendors/${qs ? `?${qs}` : ''}`);
  },
  getReportExportCsvUrl: (params = {}) => {
    const query = new URLSearchParams();
    if (params.report_type) query.append('report_type', params.report_type);
    if (params.type) query.append('type', params.type);
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.start_date) query.append('start_date', params.start_date);
    if (params.end_date) query.append('end_date', params.end_date);
    if (params.status) query.append('status', params.status);
    if (params.category) query.append('category', params.category);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return `${API_BASE}/reports/export/csv/${qs ? `?${qs}` : ''}`;
  },
  getReportExportPdfUrl: (params = {}) => {
    const query = new URLSearchParams();
    if (params.report_type) query.append('report_type', params.report_type);
    if (params.type) query.append('type', params.type);
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.start_date) query.append('start_date', params.start_date);
    if (params.end_date) query.append('end_date', params.end_date);
    if (params.status) query.append('status', params.status);
    if (params.category) query.append('category', params.category);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return `${API_BASE}/reports/export/pdf/${qs ? `?${qs}` : ''}`;
  },
  getHealth: () => request('/health/'),

  // Events
  getEvents: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.type) query.append('type', params.type);
    if (params.venue) query.append('venue', params.venue);
    if (params.status) query.append('status', params.status);
    if (params.startDate) query.append('start_date', params.startDate);
    const qs = query.toString();
    return request(`/events/${qs ? `?${qs}` : ''}`);
  },
  getEvent: (id) => request(`/events/${id}/`),
  getEventStats: () => request('/events/stats/'),
  createEvent: (data) => request('/events/', { method: 'POST', body: JSON.stringify(data) }),
  updateEvent: (id, data) => request(`/events/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteEvent: (id) => request(`/events/${id}/`, { method: 'DELETE' }),

  // Venues
  getVenues: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.availability) query.append('availability', params.availability);
    const qs = query.toString();
    return request(`/venues/${qs ? `?${qs}` : ''}`);
  },
  getVenueStats: () => request('/venues/stats/'),
  getVenue: (id) => request(`/venues/${id}/`),
  createVenue: (data) => request('/venues/', { method: 'POST', body: JSON.stringify(data) }),
  updateVenue: (id, data) => request(`/venues/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteVenue: (id) => request(`/venues/${id}/`, { method: 'DELETE' }),
  getVenueSchedule: (id) => request(`/venues/${id}/schedule/`),

  // Resources
  getResources: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.type) query.append('type', params.type);
    if (params.status) query.append('status', params.status);
    const qs = query.toString();
    return request(`/resources/${qs ? `?${qs}` : ''}`);
  },
  getResourceStats: () => request('/resources/stats/'),
  getResource: (id) => request(`/resources/${id}/`),
  createResource: (data) => request('/resources/', { method: 'POST', body: JSON.stringify(data) }),
  updateResource: (id, data) => request(`/resources/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteResource: (id) => request(`/resources/${id}/`, { method: 'DELETE' }),

  // Attendees & Attendance
  getAttendees: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.event) query.append('event', params.event);
    if (params.status) query.append('status', params.status);
    if (params.ticket_type) query.append('ticket_type', params.ticket_type);
    const qs = query.toString();
    return request(`/attendees/${qs ? `?${qs}` : ''}`);
  },
  getAttendee: (id) => request(`/attendees/${id}/`),
  createAttendee: (data) => request('/attendees/', { method: 'POST', body: JSON.stringify(data) }),
  updateAttendee: (id, data) => request(`/attendees/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAttendee: (id) => request(`/attendees/${id}/`, { method: 'DELETE' }),
  cancelAttendeeRegistration: (id, data = {}) => request(`/attendees/${id}/cancel/`, { method: 'POST', body: JSON.stringify(data) }),
  getAttendanceRecords: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.event) query.append('event', params.event);
    if (params.status) query.append('status', params.status);
    if (params.ticket_type) query.append('ticket_type', params.ticket_type);
    const qs = query.toString();
    return request(`/attendance/${qs ? `?${qs}` : ''}`);
  },
  verifyTicketForCheckIn: (data) => request('/attendance/check-in/', { method: 'POST', body: JSON.stringify(data) }),
  confirmAttendanceCheckIn: (data) => request('/attendance/confirm-check-in/', { method: 'POST', body: JSON.stringify(data) }),
  getAttendanceStatistics: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/attendance/statistics/${qs ? `?${qs}` : ''}`);
  },
  getAttendanceStats: () => request('/attendance/stats/'),
  getAttendanceInsights: () => request('/attendance/insights/'),
  getRecentScans: () => request('/attendance/recent-scans/'),
  checkInAttendee: (data) => request('/attendance/check-in/', { method: 'POST', body: JSON.stringify(data) }),
  simulateScan: (data = {}) => request('/attendance/simulate-scan/', { method: 'POST', body: JSON.stringify(data) }),
  getAttendanceExportUrl: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.event) query.append('event', params.event);
    if (params.status) query.append('status', params.status);
    if (params.ticket_type) query.append('ticket_type', params.ticket_type);
    const qs = query.toString();
    return `/api/attendance/export/${qs ? `?${qs}` : ''}`;
  },

  // Vendors
  getVendors: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.service_category) query.append('service_category', params.service_category);
    if (params.category) query.append('category', params.category);
    if (params.type) query.append('type', params.type);
    if (params.approval_status) query.append('approval_status', params.approval_status);
    if (params.contract_status) query.append('contract_status', params.contract_status);
    if (params.status) query.append('status', params.status);
    const qs = query.toString();
    return request(`/vendors/${qs ? `?${qs}` : ''}`);
  },
  getVendorStats: () => request('/vendors/statistics/'),
  getVendorStatistics: () => request('/vendors/statistics/'),
  getVendor: (id) => request(`/vendors/${id}/`),
  createVendor: (data) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return request('/vendors/', { 
      method: 'POST', 
      body: isFormData ? data : JSON.stringify(data) 
    });
  },
  updateVendor: (id, data) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return request(`/vendors/${id}/`, { 
      method: 'PUT', 
      body: isFormData ? data : JSON.stringify(data) 
    });
  },
  deleteVendor: (id) => request(`/vendors/${id}/`, { method: 'DELETE' }),
  approveVendor: (id) => request(`/vendors/${id}/approve/`, { method: 'POST' }),
  rejectVendor: (id) => request(`/vendors/${id}/reject/`, { method: 'POST' }),
  getVendorExportUrl: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.service_category) query.append('service_category', params.service_category);
    if (params.category) query.append('category', params.category);
    if (params.approval_status) query.append('approval_status', params.approval_status);
    if (params.contract_status) query.append('contract_status', params.contract_status);
    if (params.status) query.append('status', params.status);
    const qs = query.toString();
    return `/api/vendors/export/${qs ? `?${qs}` : ''}`;
  },

  // Vendor Contracts
  getVendorContracts: (params = {}) => {
    const query = new URLSearchParams();
    if (params.vendor) query.append('vendor', params.vendor);
    if (params.status) query.append('status', params.status);
    if (params.contract_status) query.append('contract_status', params.contract_status);
    if (params.expiring_only) query.append('expiring_only', params.expiring_only);
    const qs = query.toString();
    return request(`/vendor-contracts/${qs ? `?${qs}` : ''}`);
  },
  getVendorContract: (id) => request(`/vendor-contracts/${id}/`),
  createVendorContract: (data) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return request('/vendor-contracts/', { 
      method: 'POST', 
      body: isFormData ? data : JSON.stringify(data) 
    });
  },
  updateVendorContract: (id, data) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
    return request(`/vendor-contracts/${id}/`, { 
      method: 'PATCH', 
      body: isFormData ? data : JSON.stringify(data) 
    });
  },
  renewVendorContract: (id, data) => request(`/vendor-contracts/${id}/renew/`, { method: 'POST', body: JSON.stringify(data) }),
  deleteVendorContract: (id) => request(`/vendor-contracts/${id}/`, { method: 'DELETE' }),

  // Vendor Event Assignments
  getVendorAssignments: (params = {}) => {
    const query = new URLSearchParams();
    if (params.vendor) query.append('vendor', params.vendor);
    if (params.event) query.append('event', params.event);
    if (params.status) query.append('status', params.status);
    if (params.assignment_status) query.append('assignment_status', params.assignment_status);
    if (params.category) query.append('category', params.category);
    const qs = query.toString();
    return request(`/vendor-assignments/${qs ? `?${qs}` : ''}`);
  },
  getVendorAssignment: (id) => request(`/vendor-assignments/${id}/`),
  createVendorAssignment: (data) => request('/vendor-assignments/', { method: 'POST', body: JSON.stringify(data) }),
  updateVendorAssignment: (id, data) => request(`/vendor-assignments/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  cancelVendorAssignment: (id) => request(`/vendor-assignments/${id}/cancel/`, { method: 'POST' }),
  updateVendorAssignmentStatus: (id, status) => request(`/vendor-assignments/${id}/update_status/`, { method: 'POST', body: JSON.stringify({ status }) }),
  deleteVendorAssignment: (id) => request(`/vendor-assignments/${id}/`, { method: 'DELETE' }),

  // Vendor Notifications
  getVendorNotifications: (params = {}) => {
    const query = new URLSearchParams();
    if (params.vendor) query.append('vendor', params.vendor);
    if (params.is_read !== undefined) query.append('is_read', params.is_read);
    const qs = query.toString();
    return request(`/vendor-notifications/${qs ? `?${qs}` : ''}`);
  },
  markNotificationRead: (id) => request(`/vendor-notifications/${id}/mark_read/`, { method: 'POST' }),
  markAllNotificationsRead: (vendorId = null) => request('/vendor-notifications/mark_all_read/', { 
    method: 'POST', 
    body: JSON.stringify(vendorId ? { vendor: vendorId } : {}) 
  }),

  // Allocations
  getAllocations: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.resource) query.append('resource', params.resource);
    const qs = query.toString();
    return request(`/allocations/${qs ? `?${qs}` : ''}`);
  },
  createAllocation: (data) => request('/allocations/', { method: 'POST', body: JSON.stringify(data) }),
  updateAllocation: (id, data) => request(`/allocations/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAllocation: (id) => request(`/allocations/${id}/`, { method: 'DELETE' }),

  // Tickets & Verification
  getTickets: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.status) query.append('status', params.status);
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/tickets/${qs ? `?${qs}` : ''}`);
  },
  getTicket: (ticketId) => request(`/tickets/${ticketId}/`),
  getTicketStats: () => request('/tickets/stats/'),
  verifyTicket: (data) => request('/tickets/verify/', { method: 'POST', body: JSON.stringify(data) }),
  checkInTicket: (data) => request('/tickets/check-in/', { method: 'POST', body: JSON.stringify(data) }),
  cancelTicket: (ticketId) => request(`/tickets/${ticketId}/cancel/`, { method: 'POST' }),

  // Budgets & Expenses (Day 3)
  getBudgets: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.event_id) query.append('event_id', params.event_id);
    const qs = query.toString();
    return request(`/budgets/${qs ? `?${qs}` : ''}`);
  },
  getBudget: (id) => request(`/budgets/${id}/`),
  createBudget: (data) => request('/budgets/', { method: 'POST', body: JSON.stringify(data) }),
  updateBudget: (id, data) => request(`/budgets/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  patchBudget: (id, data) => request(`/budgets/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteBudget: (id) => request(`/budgets/${id}/`, { method: 'DELETE' }),
  getBudgetSummary: (eventId) => request(`/events/${eventId}/budget-summary/`),
  getBudgetsSummaryQuery: (eventId) => request(`/budgets/summary/?event_id=${eventId}`),

  getExpenses: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.category) query.append('category', params.category);
    if (params.status) query.append('status', params.status);
    if (params.approval_status) query.append('approval_status', params.approval_status);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return request(`/expenses/${qs ? `?${qs}` : ''}`);
  },
  getExpense: (id) => request(`/expenses/${id}/`),
  createExpense: (data) => request('/expenses/', { method: 'POST', body: JSON.stringify(data) }),
  updateExpense: (id, data) => request(`/expenses/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  patchExpense: (id, data) => request(`/expenses/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteExpense: (id) => request(`/expenses/${id}/`, { method: 'DELETE' }),
  getExpenseCategories: () => request('/expenses/categories/'),

  // Day 4: Expense Approval Workflow
  getPendingExpenses: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/expenses/pending-approvals/${qs ? `?${qs}` : ''}`);
  },
  getExpenseApprovalHistory: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/expenses/approval-history/${qs ? `?${qs}` : ''}`);
  },
  approveExpense: (id, data = {}) => request(`/expenses/${id}/approve/`, { method: 'POST', body: JSON.stringify(data) }),
  rejectExpense: (id, data = {}) => request(`/expenses/${id}/reject/`, { method: 'POST', body: JSON.stringify(data) }),

  // Day 4: Sponsorship Management & Revenue Tracking
  getSponsorships: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.category) query.append('category', params.category);
    if (params.payment_status) query.append('payment_status', params.payment_status);
    if (params.search) query.append('search', params.search);
    const qs = query.toString();
    return request(`/sponsorships/${qs ? `?${qs}` : ''}`);
  },
  getSponsorship: (id) => request(`/sponsorships/${id}/`),
  createSponsorship: (data) => request('/sponsorships/', { method: 'POST', body: JSON.stringify(data) }),
  updateSponsorship: (id, data) => request(`/sponsorships/${id}/`, { method: 'PUT', body: JSON.stringify(data) }),
  patchSponsorship: (id, data) => request(`/sponsorships/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteSponsorship: (id) => request(`/sponsorships/${id}/`, { method: 'DELETE' }),
  recordSponsorshipPayment: (id, data) => request(`/sponsorships/${id}/record-payment/`, { method: 'POST', body: JSON.stringify(data) }),
  getSponsorshipSummary: (eventId) => request(`/events/${eventId}/sponsorship-summary/`),
  getSponsorshipSummaryQuery: (eventId) => request(`/sponsorships/summary/?event_id=${eventId}`),
  getSponsorshipCategories: () => request('/sponsorships/categories/'),

  // Day 5: Workflow Automation - Notifications & Reminders
  getNotifications: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.type) query.append('type', params.type);
    if (params.notification_type) query.append('notification_type', params.notification_type);
    if (params.status) query.append('status', params.status);
    if (params.delivery_status) query.append('delivery_status', params.delivery_status);
    if (params.search) query.append('search', params.search);
    if (params.recipient_email) query.append('recipient_email', params.recipient_email);
    const qs = query.toString();
    return request(`/notifications/${qs ? `?${qs}` : ''}`);
  },
  getNotification: (id) => request(`/notifications/${id}/`),
  getNotificationStatus: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/notifications/status/${qs ? `?${qs}` : ''}`);
  },
  createNotification: (data) => request('/notifications/', { method: 'POST', body: JSON.stringify(data) }),
  retryNotification: (id) => request(`/notifications/${id}/retry/`, { method: 'POST' }),
  triggerReminders: (data = {}) => request('/notifications/trigger-reminders/', { method: 'POST', body: JSON.stringify(data) }),

  // Milestone 4 - Day 1: Advanced Analytics Dashboard
  getAnalytics: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.event_id) query.append('event_id', params.event_id);
    const qs = query.toString();
    return request(`/analytics/${qs ? `?${qs}` : ''}`);
  },
  getDashboardAnalytics: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event) query.append('event', params.event);
    if (params.event_id) query.append('event_id', params.event_id);
    const qs = query.toString();
    return request(`/dashboard/analytics/${qs ? `?${qs}` : ''}`);
  },

  // Milestone 4 - Day 3: Resource Utilization Optimization
  getResourceOptimization: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/resource-optimization/${qs ? `?${qs}` : ''}`);
  },
  getResourceAvailability: () => request('/resources/availability/'),
  getResourceUtilization: () => request('/resources/utilization/'),
  getResourceUnused: () => request('/resources/unused/'),
  getResourceConflicts: () => request('/resources/conflicts/'),
  getResourceRecommendations: (params = {}) => {
    const query = new URLSearchParams();
    if (params.event_id) query.append('event_id', params.event_id);
    if (params.event) query.append('event', params.event);
    const qs = query.toString();
    return request(`/resources/recommendations/${qs ? `?${qs}` : ''}`);
  },
  allocateOptimizationResource: (data) => request('/resources/optimization/allocate/', {
    method: 'POST',
    body: JSON.stringify(data)
  }),
  getVenueAvailability: () => request('/venues/availability/'),

  // Milestone 4 - Day 4: Operational Forecasting
  getOperationalForecasting: () => request('/forecasting/'),
  getForecastingSummary: () => request('/forecasting/summary/'),
  getForecastingAttendance: () => request('/forecasting/attendance/'),
  getForecastingVenues: () => request('/forecasting/venues/'),
  getForecastingEquipment: () => request('/forecasting/equipment/'),
  getForecastingResources: () => request('/forecasting/resources/'),
};

