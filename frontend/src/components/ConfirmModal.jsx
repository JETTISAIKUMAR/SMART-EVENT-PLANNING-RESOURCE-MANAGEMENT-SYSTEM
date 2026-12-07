import React from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';

export default function ConfirmModal({ isOpen, onClose, onConfirm, title = 'Confirm Deletion', message, confirmText = 'Delete', isDanger = true }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="450px">
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
        <div style={{ 
          padding: '0.65rem', 
          backgroundColor: 'rgba(239, 68, 68, 0.15)', 
          borderRadius: '50%', 
          color: '#ef4444', 
          flexShrink: 0 
        }}>
          <AlertTriangle size={24} />
        </div>
        <div>
          <p style={{ color: '#cbd5e1', fontSize: '0.9rem', marginBottom: '1.25rem', lineHeight: 1.5 }}>
            {message || 'Are you sure you want to proceed with this action? This operation cannot be undone.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button 
              className={`btn ${isDanger ? 'btn-danger' : 'btn-primary'}`} 
              onClick={() => {
                onConfirm();
                onClose();
              }}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
