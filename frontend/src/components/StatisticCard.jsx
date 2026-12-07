import React from 'react';

export default function StatisticCard({ 
  title, 
  value, 
  icon: Icon, 
  iconBgColor = '#EFF6FF', 
  iconColor = '#1677F2',
  valueColor = '#1E293B' 
}) {
  return (
    <div className="stat-card">
      <div 
        className="stat-card-icon-box"
        style={{ backgroundColor: iconBgColor, color: iconColor }}
      >
        {Icon && <Icon size={24} />}
      </div>
      <div className="stat-card-content">
        <span className="stat-card-title">{title}</span>
        <span className="stat-card-value" style={{ color: valueColor }}>
          {typeof value === 'number' ? value.toLocaleString('en-IN') : value}
        </span>
      </div>
    </div>
  );
}
