import React from 'react';
import { Database } from 'lucide-react';

export default function DatabaseSchema() {
  const venuesFields = [
    { name: 'id', type: 'INT (PK)' },
    { name: 'name', type: 'VARCHAR(100)' },
    { name: 'location', type: 'VARCHAR(100)' },
    { name: 'capacity', type: 'INT' },
    { name: 'cost_per_day', type: 'DECIMAL(10,2)' },
    { name: 'availability', type: 'VARCHAR(20)' },
    { name: 'description', type: 'TEXT' },
  ];

  const eventsFields = [
    { name: 'id', type: 'INT (PK)' },
    { name: 'name', type: 'VARCHAR(100)' },
    { name: 'type', type: 'VARCHAR(50)' },
    { name: 'date', type: 'DATE' },
    { name: 'expected_attendees', type: 'INT' },
    { name: 'budget', type: 'DECIMAL(10,2)' },
    { name: 'status', type: 'VARCHAR(20)' },
    { name: 'venue_id', type: 'INT (FK)' },
  ];

  return (
    <div className="schema-card">
      <div className="schema-card-header">
        <Database size={18} className="schema-icon" />
        <h3 className="schema-title">Database Schema (Example)</h3>
      </div>

      <div className="schema-diagram-container">
        {/* Venues Table */}
        <div className="schema-table-box schema-table-venues">
          <div className="schema-table-header header-blue">
            <span>venues</span>
          </div>
          <div className="schema-table-body">
            {venuesFields.map((field, idx) => (
              <div 
                key={field.name} 
                className={`schema-table-row ${field.name === 'id' ? 'row-pk' : ''}`}
              >
                <span className="field-name">{field.name}</span>
                <span className="field-type">{field.type}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Relationship Connector Line */}
        <div className="schema-connector-wrapper">
          <svg className="schema-connector-svg" viewBox="0 0 70 240" fill="none" preserveAspectRatio="none">
            {/* Horizontal connection path */}
            <path
              d="M 2 24 L 25 24 L 25 210 L 68 210"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* 1 marker on venues side */}
            <circle cx="2" cy="24" r="3" fill="#1677F2" />
            <text x="8" y="18" fill="#1E293B" fontSize="11" fontWeight="700" fontFamily="sans-serif">1</text>
            
            {/* N marker / crow-foot on events side */}
            <path d="M 60 205 L 68 210 L 60 215" stroke="#7C3AED" strokeWidth="1.5" strokeLinecap="round" />
            <text x="50" y="202" fill="#7C3AED" fontSize="11" fontWeight="700" fontFamily="sans-serif">N</text>
          </svg>
        </div>

        {/* Events Table */}
        <div className="schema-table-box schema-table-events">
          <div className="schema-table-header header-purple">
            <span>events</span>
          </div>
          <div className="schema-table-body">
            {eventsFields.map((field) => (
              <div 
                key={field.name} 
                className={`schema-table-row ${field.name === 'venue_id' ? 'row-fk' : ''}`}
              >
                <span className="field-name">{field.name}</span>
                <span className="field-type">{field.type}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
