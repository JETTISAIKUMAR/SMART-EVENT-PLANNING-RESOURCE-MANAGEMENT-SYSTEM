import React from 'react';
import { 
  Calendar, 
  LayoutGrid,
  MapPin, 
  Box, 
  Users, 
  Store, 
  BarChart2,
  Ticket,
  UserCheck,
  ShieldCheck,
  Settings,
  Wallet,
  Award,
  Bell,
  TrendingUp,
  Cpu,
  LineChart
} from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'events', label: 'Events', icon: Calendar },
    { id: 'venues', label: 'Venues', icon: MapPin },
    { 
      id: 'resource-optimization', 
      label: 'Resource Optimization', 
      icon: Cpu, 
      aliases: ['resources', 'resource-optimization', 'optimization', 'resource-utilization', 'optimization-dashboard'] 
    },
    { 
      id: 'operational-forecasting', 
      label: 'Operational Forecasting', 
      icon: LineChart, 
      aliases: ['forecasting', 'operational-forecasting', 'attendance-forecast', 'demand-forecasting', 'forecasting-dashboard'] 
    },
    { 
      id: 'attendees-attendance', 
      label: 'Attendees & Attendance', 
      icon: UserCheck, 
      aliases: ['attendees', 'attendance', 'attendee-registration', 'register-attendee', 'attendance-tracking', 'attendance-management', 'check-in'] 
    },
    { 
      id: 'budgets', 
      label: 'Budget & Expenses', 
      icon: Wallet, 
      aliases: ['budget', 'expenses', 'budget-expenses'] 
    },
    { 
      id: 'sponsorships', 
      label: 'Sponsors & Approvals', 
      icon: Award, 
      aliases: ['sponsorship', 'sponsors', 'approvals', 'expense-approvals'] 
    },
    { 
      id: 'notifications', 
      label: 'Notifications & Alerts', 
      icon: Bell, 
      aliases: ['notification', 'reminders'] 
    },
    { 
      id: 'vendors', 
      label: 'Vendors', 
      icon: Store, 
      aliases: ['vendor', 'vendor-management', 'vendor-contracts', 'vendor-assignments', 'vendor-registration'] 
    },
    { 
      id: 'analytics', 
      label: 'Analytics Dashboard', 
      icon: TrendingUp, 
      aliases: ['analytics-dashboard', 'advanced-analytics', 'metrics'] 
    },
    { 
      id: 'reports', 
      label: 'Reports', 
      icon: BarChart2, 
      aliases: ['reports-visualization', 'reporting', 'data-visualization', 'reports-data-visualization'] 
    },
    { id: 'tickets', label: 'Tickets', icon: Ticket, aliases: ['ticket', 'digital-ticket', 'ticket-verification', 'verify'] },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="sidebar-brand">
          <div className="brand-icon-box">
            <Calendar size={20} />
          </div>
          <div className="brand-text-block">
            <span className="brand-title">Event<span className="brand-accent">Sphere</span></span>
            <span className="brand-subtitle" style={{ fontSize: '0.62rem', letterSpacing: '0.08em', color: '#94A3B8', textTransform: 'uppercase', fontWeight: 700, marginTop: '2px' }}>ENTERPRISE OS</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id || (item.aliases && item.aliases.includes(activeTab));
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <div className="nav-item-left">
                  <Icon size={18} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`nav-badge ${isActive ? 'nav-badge-active' : ''}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <button
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <div className="nav-item-left">
            <Settings size={18} />
            <span>Settings</span>
          </div>
        </button>

        <div className="sidebar-profile-card sidebar-user-card">
          <div className="sidebar-profile-avatar sidebar-user-avatar">AD</div>
          <div className="sidebar-profile-info sidebar-user-info">
            <span className="sidebar-profile-name sidebar-user-name">Administrator</span>
            <span className="sidebar-profile-email sidebar-user-email">admin@eventsphere.com</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
