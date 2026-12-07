import React from 'react';
import { AlertCircle, CheckCircle, Info, X } from 'lucide-react';

export default function AlertBanner({ type = 'danger', message, onClose }) {
  if (!message) return null;

  const icons = {
    danger: AlertCircle,
    success: CheckCircle,
    info: Info,
  };

  const Icon = icons[type] || AlertCircle;

  return (
    <div className={`alert-banner alert-${type}`}>
      <Icon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>{message}</div>
      {onClose && (
        <button 
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
