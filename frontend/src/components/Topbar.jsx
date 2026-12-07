import React from 'react';
import { Search, Bell, ChevronDown } from 'lucide-react';

export default function Topbar({ activeTab = 'resources', searchTerm = '', onSearchChange, setActiveTab }) {
  const getSearchPlaceholder = () => {
    switch (activeTab) {
      case 'resource-optimization':
      case 'optimization':
      case 'resource-utilization':
        return 'Search equipment by name, category, or status...';
      case 'operational-forecasting':
      case 'forecasting':
      case 'attendance-forecast':
      case 'demand-forecasting':
        return 'Search attendance forecasts, venues, or equipment demand...';
      case 'notifications':
      case 'notification':
        return 'Search notifications by subject, email, or recipient...';
      case 'analytics':
      case 'analytics-dashboard':
        return 'Search events, metrics, or performance...';
      case 'reports':
      case 'reports-visualization':
      case 'reporting':
      case 'data-visualization':
        return 'Search events, attendees, budgets, or vendors in report...';
      case 'vendors':
      case 'vendor':
      case 'vendor-management':
        return 'Search vendors by name, company, or category...';
      case 'attendees-attendance':
      case 'attendance':
      case 'attendees':
        return 'Search attendees by name, email, or ticket ID...';
      case 'resources':
        return 'Search resources...';
      case 'venues':
        return 'Search venues...';
      case 'events':
        return 'Search events...';
      default:
        return 'Search vendors, events, or venues...';
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-search-container">
        <Search size={16} className="topbar-search-icon" />
        <input
          type="text"
          className="topbar-search-input"
          placeholder={getSearchPlaceholder()}
          value={searchTerm}
          onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
        />
      </div>

      <div className="topbar-right">
        <button 
          className="notification-bell-btn" 
          title="Notification Center"
          onClick={() => {
            if (setActiveTab) {
              setActiveTab('notifications');
            }
          }}
        >
          <Bell size={18} />
          <span className="notification-dot-red"></span>
        </button>

        <div className="topbar-divider"></div>

        <div className="topbar-user-profile">
          <span className="topbar-user-label">Admin User</span>
          <div className="topbar-avatar-circle topbar-avatar-blue">AU</div>
          <ChevronDown size={14} className="topbar-chevron" />
        </div>
      </div>
    </header>
  );
}
