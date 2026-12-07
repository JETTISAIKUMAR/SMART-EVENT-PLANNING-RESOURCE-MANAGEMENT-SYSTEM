import React from 'react';

export default function AttendanceStatCard({
  title,
  value,
  icon: Icon,
  iconBgColor = '#EFF6FF',
  iconColor = '#2563EB',
  valueColor = '#0F172A',
}) {
  return (
    <div className="attendance-stat-card">
      <div
        className="attendance-stat-icon-box"
        style={{ backgroundColor: iconBgColor, color: iconColor }}
      >
        {Icon && <Icon size={22} strokeWidth={2.2} />}
      </div>
      <div className="attendance-stat-content">
        <span className="attendance-stat-title">{title}</span>
        <span className="attendance-stat-value" style={{ color: valueColor }}>
          {typeof value === 'number' ? value.toLocaleString('en-US') : (value || '0')}
        </span>
      </div>
    </div>
  );
}
