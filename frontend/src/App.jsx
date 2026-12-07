import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import Venues from './pages/Venues';
import Resources from './pages/Resources';
import AttendeeAttendance from './pages/AttendeeAttendance';
import Attendance from './pages/Attendance';
import Attendees from './pages/Attendees';
import Vendors from './pages/Vendors';
import Allocations from './pages/Allocations';
import Scheduling from './pages/Scheduling';
import Reports from './pages/Reports';
import AttendeeRegistration from './pages/AttendeeRegistration';
import Tickets from './pages/Tickets';
import TicketVerification from './pages/TicketVerification';
import BudgetExpenses from './pages/BudgetExpenses';
import SponsorshipApproval from './pages/SponsorshipApproval';
import Notifications from './pages/Notifications';
import Analytics from './pages/Analytics';
import ResourceOptimization from './pages/ResourceOptimization';
import OperationalForecasting from './pages/OperationalForecasting';

export default function App() {
  const getInitialTab = () => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab) return tab;
    }
    return 'dashboard';
  };

  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  // Modals triggered from Quick Actions
  const [openCreateEventModal, setOpenCreateEventModal] = useState(false);
  const [openAddVenueModal, setOpenAddVenueModal] = useState(false);
  const [openAddResourceModal, setOpenAddResourceModal] = useState(false);
  const [openAddAttendeeModal, setOpenAddAttendeeModal] = useState(false);
  const [openAddVendorModal, setOpenAddVendorModal] = useState(false);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard 
            setActiveTab={setActiveTab}
            onOpenCreateEvent={() => {
              setActiveTab('events');
              setOpenCreateEventModal(true);
            }}
            onOpenAddVenue={() => {
              setActiveTab('venues');
              setOpenAddVenueModal(true);
            }}
            onOpenAddResource={() => {
              setActiveTab('resource-optimization');
              setOpenAddResourceModal(true);
            }}
            onOpenAddAttendee={() => {
              setActiveTab('attendees-attendance');
            }}
            onOpenAddVendor={() => {
              setActiveTab('vendors');
              setOpenAddVendorModal(true);
            }}
            onEditEvent={() => {
              setActiveTab('events');
            }}
            onDeleteEvent={() => {
              setActiveTab('events');
            }}
          />
        );
      case 'events':
        return (
          <Events 
            initialModalOpen={openCreateEventModal} 
            onModalClosed={() => setOpenCreateEventModal(false)}
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'venues':
        return (
          <Venues 
            globalSearch={searchTerm}
          />
        );
      case 'resources':
      case 'resource-optimization':
      case 'optimization':
      case 'resource-utilization':
      case 'optimization-dashboard':
        return (
          <ResourceOptimization 
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
            initialModalOpen={openAddResourceModal}
            onModalClosed={() => setOpenAddResourceModal(false)}
          />
        );
      case 'operational-forecasting':
      case 'forecasting':
      case 'attendance-forecast':
      case 'demand-forecasting':
      case 'forecasting-dashboard':
        return (
          <OperationalForecasting 
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'attendees-attendance':
      case 'attendees':
      case 'attendance':
      case 'attendance-management':
      case 'check-in':
        return (
          <AttendeeAttendance 
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'attendee-registration':
      case 'register-attendee':
        return (
          <AttendeeRegistration 
            setActiveTab={setActiveTab} 
          />
        );
      case 'budgets':
      case 'budget':
      case 'expenses':
      case 'budget-expenses':
        return (
          <BudgetExpenses 
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'sponsorships':
      case 'sponsorship':
      case 'sponsors':
      case 'approvals':
      case 'expense-approvals':
        return (
          <SponsorshipApproval
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'notifications':
      case 'notification':
      case 'reminders':
        return (
          <Notifications
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'vendors':
      case 'vendor':
      case 'vendor-management':
      case 'vendor-contracts':
      case 'vendor-assignments':
        return (
          <Vendors 
            initialModalOpen={openAddVendorModal}
            onModalClosed={() => setOpenAddVendorModal(false)}
            globalSearch={searchTerm}
            setActiveTab={setActiveTab}
          />
        );
      case 'allocations':
        return <Allocations />;
      case 'scheduling':
        return <Scheduling onNavigateToEvents={() => setActiveTab('events')} />;
      case 'analytics':
      case 'analytics-dashboard':
      case 'advanced-analytics':
        return <Analytics globalSearch={searchTerm} setActiveTab={setActiveTab} />;
      case 'reports':
      case 'reports-visualization':
      case 'reporting':
      case 'data-visualization':
      case 'reports-data-visualization':
        return <Reports globalSearch={searchTerm} setActiveTab={setActiveTab} />;
      case 'tickets':
      case 'digital-tickets':
        return (
          <Tickets 
            initialSelectedTicketId={selectedTicketId}
            setActiveTab={setActiveTab}
            onVerifyTicket={(tid) => {
              window.history.pushState({}, '', `/?tab=ticket-verification&ticket_id=${tid}`);
              setActiveTab('ticket-verification');
            }}
          />
        );
      case 'ticket-verification':
      case 'verify':
      case 'verification':
        return (
          <TicketVerification 
            setActiveTab={setActiveTab}
          />
        );
      case 'settings':
        return (
          <div className="dash-card" style={{ maxWidth: '600px' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.75rem' }}>
              System Settings & Configuration
            </h2>
            <div style={{ fontSize: '0.85rem', color: '#64748B', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <p><strong>Application:</strong> EventSphere v1.0.0 (Infosys Internship Project)</p>
              <p><strong>Database:</strong> MySQL 8.0 (`eventsphere_db` @ localhost:3306)</p>
              <p><strong>Backend API:</strong> Django 5.2 + Django REST Framework (@ 127.0.0.1:8000)</p>
              <p><strong>Frontend:</strong> React 18 + Vite</p>
              <p><strong>Admin Profile:</strong> Administrator (admin@eventsphere.com)</p>
            </div>
            <button 
              className="btn btn-secondary" 
              style={{ marginTop: '1.25rem', width: 'fit-content' }}
              onClick={() => setActiveTab('dashboard')}
            >
              Back to Dashboard
            </button>
          </div>
        );
      default:
        return <Events />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <div className="main-layout">
        <Topbar 
          activeTab={activeTab} 
          searchTerm={searchTerm} 
          onSearchChange={setSearchTerm} 
          setActiveTab={setActiveTab}
        />
        <main className="content-viewport">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
