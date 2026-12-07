import React, { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';

export default function ResourceTable({ 
  resources = [], 
  loading = false, 
  onEdit, 
  onDelete,
  onOpenAdd,
  searchTerm = ''
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Filter resources by search term (by name or type)
  const filteredResources = useMemo(() => {
    if (!searchTerm.trim()) return resources;
    const term = searchTerm.toLowerCase().trim();
    return resources.filter(r => 
      (r.name && r.name.toLowerCase().includes(term)) ||
      (r.resource_type && r.resource_type.toLowerCase().includes(term)) ||
      (r.status && r.status.toLowerCase().includes(term))
    );
  }, [resources, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredResources.length / pageSize));

  // Current page records
  const paginatedResources = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredResources.slice(startIndex, startIndex + pageSize);
  }, [filteredResources, currentPage, pageSize]);

  const startRecord = filteredResources.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, filteredResources.length);

  const renderStatusBadge = (status) => {
    const s = (status || 'Available').trim().toLowerCase();
    if (s === 'in use') {
      return <span className="status-badge badge-in-use">In Use</span>;
    }
    if (s === 'unavailable' || s === 'maintenance' || s === 'under maintenance' || s === 'depleted') {
      return <span className="status-badge badge-unavailable">Unavailable</span>;
    }
    return <span className="status-badge badge-available">Available</span>;
  };

  return (
    <div className="resource-table-card">
      {/* Table Card Header */}
      <div className="resource-table-header">
        <h3 className="resource-table-title">Resource List</h3>
        <button 
          type="button" 
          className="btn-add-resource"
          onClick={onOpenAdd}
        >
          <Plus size={15} />
          <span>Add Resource</span>
        </button>
      </div>

      {/* Table View */}
      <div className="table-responsive-container">
        <table className="compact-resource-table">
          <thead>
            <tr>
              <th style={{ width: '45px' }}>#</th>
              <th>Resource Name</th>
              <th>Type</th>
              <th>Total Quantity</th>
              <th>Available Quantity</th>
              <th>Status</th>
              <th style={{ textAlign: 'center', width: '90px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="table-cell-empty">
                  Loading resources from MySQL...
                </td>
              </tr>
            ) : paginatedResources.length > 0 ? (
              paginatedResources.map((r, index) => {
                const serialNum = (currentPage - 1) * pageSize + index + 1;
                return (
                  <tr key={r.id} className="resource-row">
                    <td className="cell-serial">{serialNum}</td>
                    <td className="cell-name">{r.name}</td>
                    <td className="cell-type">{r.resource_type}</td>
                    <td className="cell-quantity">{r.quantity}</td>
                    <td className="cell-available">{r.available_quantity}</td>
                    <td className="cell-status">
                      {renderStatusBadge(r.status)}
                    </td>
                    <td className="cell-actions">
                      <div className="action-buttons-group">
                        <button
                          type="button"
                          className="action-btn btn-edit"
                          title="Edit Resource"
                          onClick={() => onEdit(r)}
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          className="action-btn btn-delete"
                          title="Delete Resource"
                          onClick={() => onDelete(r)}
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
                  {searchTerm ? 'No resources match your search criteria.' : 'No resources found in database.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="resource-table-footer">
        <span className="showing-records-text">
          Showing {startRecord} to {endRecord} of {filteredResources.length} resources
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
