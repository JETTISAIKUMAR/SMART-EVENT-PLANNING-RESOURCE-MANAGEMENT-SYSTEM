import React from 'react';

export default function ResourceUsageTable({ allocations = [], loading = false }) {
  // Sort/slice to top 5 allocations to match reference layout
  const displayAllocations = allocations.slice(0, 5);

  return (
    <div className="resource-usage-card">
      <div className="resource-usage-header">
        <h3 className="resource-usage-title">Resource Usage (Example)</h3>
      </div>

      <div className="table-responsive-container">
        <table className="compact-usage-table">
          <thead>
            <tr>
              <th>Resource</th>
              <th>Event Name</th>
              <th>Quantity Allocated</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="table-cell-empty">
                  Loading allocations...
                </td>
              </tr>
            ) : displayAllocations.length > 0 ? (
              displayAllocations.map((alloc) => (
                <tr key={alloc.id} className="usage-row">
                  <td className="cell-resource-name">{alloc.resource_name}</td>
                  <td className="cell-event-name">{alloc.event_name}</td>
                  <td className="cell-quantity-allocated">{alloc.quantity}</td>
                  <td className="cell-usage-status">
                    <span className="status-badge badge-in-use">
                      {alloc.status || 'In Use'}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="table-cell-empty">
                  No active allocations in database.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
