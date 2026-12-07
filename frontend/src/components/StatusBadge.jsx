import React from 'react';

export default function StatusBadge({ status }) {
  if (!status) return null;

  const normalized = status.toLowerCase();

  let badgeClass = 'badge-gray';

  if (['scheduled', 'active', 'available'].includes(normalized)) {
    badgeClass = normalized === 'scheduled' ? 'badge-blue' : 'badge-green';
  } else if (['in progress', 'under maintenance', 'warning'].includes(normalized)) {
    badgeClass = 'badge-amber';
  } else if (['completed'].includes(normalized)) {
    badgeClass = 'badge-green';
  } else if (['cancelled', 'depleted', 'occupied now', 'inactive'].includes(normalized)) {
    badgeClass = 'badge-red';
  }

  return (
    <span className={`badge ${badgeClass}`}>
      <span style={{ 
        width: 6, 
        height: 6, 
        borderRadius: '50%', 
        backgroundColor: 'currentColor' 
      }}></span>
      {status}
    </span>
  );
}
