import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingIndicator({ text = 'Loading data from MySQL...' }) {
  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center', 
      padding: '3rem 1rem',
      gap: '0.75rem',
      color: '#94a3b8'
    }}>
      <Loader2 size={32} className="spin" style={{ color: '#3b82f6', animation: 'spin 1s linear infinite' }} />
      <p style={{ fontSize: '0.85rem' }}>{text}</p>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
