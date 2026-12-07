import React, { useState, useMemo } from 'react';
import { Search, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import AvailabilityBadge from './AvailabilityBadge';

export default function VenueTable({ 
  venues = [], 
  loading = false, 
  onEdit, 
  onDelete,
  tableSearch = '',
  onTableSearchChange
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Filter venues by tableSearch (name or location)
  const filteredVenues = useMemo(() => {
    if (!tableSearch.trim()) return venues;
    const term = tableSearch.toLowerCase().trim();
    return venues.filter(v => 
      (v.name && v.name.toLowerCase().includes(term)) ||
      (v.location && v.location.toLowerCase().includes(term))
    );
  }, [venues, tableSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredVenues.length / pageSize));

  // Current page records
  const paginatedVenues = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredVenues.slice(startIndex, startIndex + pageSize);
  }, [filteredVenues, currentPage, pageSize]);

  const formatCost = (val) => {
    return Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  };

  const startRecord = filteredVenues.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, filteredVenues.length);

  return (
    <div className="venue-table-card">
      {/* Table Header with Search */}
      <div className="venue-table-header">
        <h3 className="venue-table-title">Venue List</h3>
        <div className="table-search-box">
          <Search size={14} className="table-search-icon" />
          <input
            type="text"
            className="table-search-input"
            placeholder="Search by name or location..."
            value={tableSearch}
            onChange={(e) => {
              setCurrentPage(1);
              if (onTableSearchChange) onTableSearchChange(e.target.value);
            }}
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="table-responsive-container">
        <table className="compact-venue-table">
          <thead>
            <tr>
              <th style={{ width: '45px' }}>#</th>
              <th>Venue Name</th>
              <th>Location</th>
              <th>Capacity</th>
              <th>Cost Per Day (₹)</th>
              <th>Availability</th>
              <th style={{ textAlign: 'center', width: '100px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="table-cell-empty">
                  Loading venues...
                </td>
              </tr>
            ) : paginatedVenues.length > 0 ? (
              paginatedVenues.map((v, index) => {
                const serialNumber = (currentPage - 1) * pageSize + index + 1;
                return (
                  <tr key={v.id} className="venue-row">
                    <td className="cell-serial">{serialNumber}</td>
                    <td className="cell-name">{v.name}</td>
                    <td className="cell-location">{v.location}</td>
                    <td className="cell-capacity">{Number(v.capacity).toLocaleString()}</td>
                    <td className="cell-cost">{formatCost(v.cost_per_day)}</td>
                    <td className="cell-availability">
                      <AvailabilityBadge status={v.availability || v.availability_status} />
                    </td>
                    <td className="cell-actions">
                      <div className="action-buttons-group">
                        <button
                          type="button"
                          className="action-btn btn-edit"
                          title="Edit Venue"
                          onClick={() => onEdit(v)}
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          className="action-btn btn-delete"
                          title="Delete Venue"
                          onClick={() => onDelete(v)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="table-cell-empty">
                  {tableSearch ? 'No venues match your search.' : 'No venues found. Add your first venue below.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer with Pagination */}
      <div className="venue-table-footer">
        <span className="showing-records-text">
          Showing {startRecord} to {endRecord} of {filteredVenues.length} venues
        </span>

        <div className="pagination-controls">
          <button
            type="button"
            className="pagination-btn pagination-arrow"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            <ChevronLeft size={14} />
          </button>
          
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              className={`pagination-btn ${pageNum === currentPage ? 'pagination-active' : ''}`}
              onClick={() => setCurrentPage(pageNum)}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            className="pagination-btn pagination-arrow"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
