import React from 'react';

export default function AvailabilityBadge({ status }) {
  const normStatus = (status || 'Available').trim().toLowerCase();

  let badgeClass = 'badge-available';
  let label = 'Available';

  if (normStatus === 'booked' || normStatus === 'occupied now') {
    badgeClass = 'badge-booked';
    label = 'Booked';
  } else if (normStatus.includes('maintenance')) {
    badgeClass = 'badge-maintenance';
    label = 'Maintenance';
  } else if (normStatus === 'inactive') {
    badgeClass = 'badge-inactive';
    label = 'Inactive';
  } else {
    badgeClass = 'badge-available';
    label = 'Available';
  }

  return (
    <span className={`availability-badge ${badgeClass}`}>
      {label}
    </span>
  );
}
