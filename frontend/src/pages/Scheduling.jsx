import React, { useState, useEffect } from 'react';
import { 
  CalendarClock, 
  Building2, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar, 
  Clock, 
  ShieldAlert, 
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { api } from '../api/api';
import AlertBanner from '../components/AlertBanner';
import StatusBadge from '../components/StatusBadge';
import LoadingIndicator from '../components/LoadingIndicator';

export default function Scheduling({ onNavigateToEvents }) {
  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Scheduling Form
  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictWarning, setConflictWarning] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [eventsRes, venuesRes] = await Promise.all([
        api.getEvents(),
        api.getVenues()
      ]);
      setEvents(eventsRes);
      setVenues(venuesRes);

      if (eventsRes.length > 0 && !selectedEventId) {
        setSelectedEventId(eventsRes[0].id);
        if (eventsRes[0].venue) setSelectedVenueId(eventsRes[0].venue);
      }
      if (venuesRes.length > 0 && !selectedVenueId) {
        setSelectedVenueId(venuesRes[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load scheduling data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // When selected event changes, sync dates and current venue
  useEffect(() => {
    if (selectedEventId) {
      const ev = events.find(e => String(e.id) === String(selectedEventId));
      if (ev) {
        if (ev.venue) setSelectedVenueId(ev.venue);
        const formatToDatetimeLocal = (isoStr) => {
          if (!isoStr) return '';
          const d = new Date(isoStr);
          const tzOffset = d.getTimezoneOffset() * 60000;
          return new Date(d.getTime() - tzOffset).toISOString().slice(0, 16);
        };
        setStartDate(formatToDatetimeLocal(ev.start_at));
        setEndDate(formatToDatetimeLocal(ev.end_at));
        setConflictWarning(null);
      }
    }
  }, [selectedEventId, events]);

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    setConflictWarning(null);
    setError(null);
    setSuccessMsg(null);

    if (!selectedEventId || !selectedVenueId || !startDate || !endDate) {
      setConflictWarning('Please select an event, venue, and complete both start and end timestamps.');
      return;
    }

    if (new Date(endDate) <= new Date(startDate)) {
      setConflictWarning('Validation Error: End date/time must be strictly after start date/time.');
      return;
    }

    const currentEvent = events.find(e => String(e.id) === String(selectedEventId));
    const currentVenue = venues.find(v => String(v.id) === String(selectedVenueId));

    if (currentEvent && currentVenue) {
      if (currentEvent.expected_attendees > currentVenue.capacity) {
        setConflictWarning(`Selected venue does not have sufficient capacity. (Venue max: ${currentVenue.capacity}, Expected: ${currentEvent.expected_attendees})`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: currentEvent.name,
        event_type: currentEvent.event_type,
        description: currentEvent.description || '',
        start_at: new Date(startDate).toISOString(),
        end_at: new Date(endDate).toISOString(),
        expected_attendees: currentEvent.expected_attendees,
        budget: currentEvent.budget,
        venue: Number(selectedVenueId),
        status: currentEvent.status,
      };

      await api.updateEvent(selectedEventId, payload);
      setSuccessMsg(`Venue '${currentVenue?.name}' successfully reserved for '${currentEvent?.name}'! Conflict check verified in MySQL.`);
      loadData();
    } catch (err) {
      setConflictWarning(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const selectedEventObj = events.find(e => String(e.id) === String(selectedEventId));
  const selectedVenueObj = venues.find(v => String(v.id) === String(selectedVenueId));

  // Find all events booked for the selected venue to display timeline
  const venueBookings = events.filter(e => String(e.venue) === String(selectedVenueId));

  return (
    <div>
      <div className="page-header">
        <div className="page-header-text">
          <h2>Event Scheduling & Venue Conflict Detection</h2>
          <p>Automated timetable verification, capacity validation, and overlap conflict prevention</p>
        </div>
      </div>

      {error && <AlertBanner type="danger" message={error} onClose={() => setError(null)} />}
      {successMsg && <AlertBanner type="success" message={successMsg} onClose={() => setSuccessMsg(null)} />}
      {conflictWarning && <AlertBanner type="danger" message={conflictWarning} onClose={() => setConflictWarning(null)} />}

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        
        {/* Scheduling Form */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <CalendarClock size={18} color="#3b82f6" />
                Reserve / Reschedule Venue
              </h3>
              <span className="card-subtitle">Select an event and assign a venue with strict validation</span>
            </div>
          </div>

          <form onSubmit={handleScheduleSubmit}>
            <div className="form-group">
              <label className="form-label">Select Event *</label>
              <select 
                className="form-select"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                required
              >
                <option value="">-- Choose Event --</option>
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.expected_attendees} attendees)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Select Venue to Reserve *</label>
              <select 
                className="form-select"
                value={selectedVenueId}
                onChange={(e) => setSelectedVenueId(e.target.value)}
                required
              >
                <option value="">-- Choose Venue --</option>
                {venues.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name} (Cap: {v.capacity.toLocaleString()} seats)
                  </option>
                ))}
              </select>
            </div>

            {selectedEventObj && selectedVenueObj && (
              <div style={{ 
                padding: '0.75rem', 
                backgroundColor: 'rgba(255, 255, 255, 0.03)', 
                borderRadius: 'var(--radius-md)', 
                marginBottom: '1rem',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.8rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ color: '#94a3b8' }}>Expected Attendees:</span>
                  <strong>{selectedEventObj.expected_attendees}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <span style={{ color: '#94a3b8' }}>Venue Seating Capacity:</span>
                  <strong>{selectedVenueObj.capacity}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>Capacity Status:</span>
                  {selectedEventObj.expected_attendees <= selectedVenueObj.capacity ? (
                    <span style={{ color: '#34d399', fontWeight: 600 }}>✓ Sufficient Capacity</span>
                  ) : (
                    <span style={{ color: '#f87171', fontWeight: 600 }}>✕ Capacity Exceeded!</span>
                  )}
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Start Date & Time *</label>
              <input 
                type="datetime-local" 
                className="form-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">End Date & Time *</label>
              <input 
                type="datetime-local" 
                className="form-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ width: '100%', marginTop: '0.5rem' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Validating Conflicts with MySQL...' : 'Verify & Confirm Booking'}
            </button>
          </form>
        </div>

        {/* Selected Venue Booking Matrix / Conflict Radar */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Building2 size={18} color="#06b6d4" />
                Existing Bookings: {selectedVenueObj?.name || 'Selected Venue'}
              </h3>
              <span className="card-subtitle">
                Scheduled time slots for this venue in MySQL database
              </span>
            </div>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Event Name</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Attendees</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {venueBookings.length > 0 ? (
                  venueBookings.map((b) => (
                    <tr 
                      key={b.id}
                      style={{ 
                        backgroundColor: String(b.id) === String(selectedEventId) ? 'rgba(37, 99, 235, 0.1)' : 'transparent' 
                      }}
                    >
                      <td style={{ fontWeight: 600 }}>
                        {b.name}
                        {String(b.id) === String(selectedEventId) && (
                          <span className="badge badge-blue" style={{ marginLeft: 6 }}>Current</span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>{formatDate(b.start_at)}</td>
                      <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{formatDate(b.end_at)}</td>
                      <td>{b.expected_attendees}</td>
                      <td><StatusBadge status={b.status} /></td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                      No existing bookings for this venue. You can schedule any time slot!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: '1.25rem', padding: '1rem', backgroundColor: 'rgba(37, 99, 235, 0.06)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(37, 99, 235, 0.15)' }}>
            <h4 style={{ fontSize: '0.85rem', color: '#93c5fd', display: 'flex', alignItems: 'center', gap: 6, marginBottom: '0.35rem' }}>
              <Sparkles size={14} /> Smart Conflict Engine Rulebook:
            </h4>
            <ul style={{ fontSize: '0.78rem', color: '#cbd5e1', paddingLeft: '1.2rem', lineHeight: 1.6 }}>
              <li><strong>Zero Overlap Guarantee:</strong> Events with overlapping timestamps at the exact same venue are rejected by backend constraints.</li>
              <li><strong>Time Shifting Permitted:</strong> Different time slots on the same day (or subsequent days) at the same venue are allowed.</li>
              <li><strong>Dynamic Capacity Check:</strong> If attendees exceed venue limit, creation is rejected.</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
}
