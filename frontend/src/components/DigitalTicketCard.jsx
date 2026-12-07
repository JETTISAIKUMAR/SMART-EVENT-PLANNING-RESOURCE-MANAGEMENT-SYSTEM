import React, { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import html2canvas from 'html2canvas';
import { 
  Calendar, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Download, 
  Printer, 
  ArrowLeft, 
  Sparkles,
  ShieldCheck,
  Tag,
  User,
  Ticket as TicketIcon
} from 'lucide-react';

export default function DigitalTicketCard({ ticket, onBack, onVerify }) {
  const ticketRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  if (!ticket) {
    return (
      <div className="digital-ticket-wrapper">
        <div className="ticket-empty-state">
          <TicketIcon size={48} className="empty-icon" />
          <h3>No Ticket Information Available</h3>
          <p>Please select a valid ticket or complete an attendee registration.</p>
          {onBack && (
            <button className="btn btn-secondary" onClick={onBack}>
              <ArrowLeft size={16} /> Back
            </button>
          )}
        </div>
      </div>
    );
  }

  // Format verification URL payload for QR Code
  // e.g. http://<host>:5173/?tab=ticket-verification&ticket_id=EVT1001
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const qrPayload = `${origin}/?tab=ticket-verification&ticket_id=${encodeURIComponent(ticket.ticket_id || '')}`;

  const attendeeName = ticket.attendee_name || (ticket.attendee && ticket.attendee.name) || 'Registered Attendee';
  const eventName = ticket.event_name || (ticket.attendee && ticket.attendee.event_name) || 'EventSphere Conference 2026';
  const venueName = ticket.venue_name || 'Main Campus Auditorium';
  const category = ticket.category || (ticket.attendee && ticket.attendee.category) || 'General';
  const ticketId = ticket.ticket_id || 'EVT1001';
  const status = (ticket.status || 'VALID').toUpperCase();
  
  const rawDate = ticket.generated_at || ticket.registration_date || new Date().toISOString();
  const formattedRegDate = new Date(rawDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const rawEventStart = ticket.event_start_at;
  const formattedEventDate = rawEventStart 
    ? new Date(rawEventStart).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : formattedRegDate;

  // Handle PNG Image Download
  const handleDownload = async () => {
    if (!ticketRef.current) return;
    try {
      setDownloading(true);
      const canvas = await html2canvas(ticketRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `EventSphere_Ticket_${ticketId}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to download ticket image:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  // Handle Print
  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = () => {
    if (status === 'VALID') {
      return (
        <span className="ticket-status-pill pill-valid">
          <CheckCircle2 size={13} /> VALID
        </span>
      );
    } else if (status === 'USED') {
      return (
        <span className="ticket-status-pill pill-used">
          <CheckCircle2 size={13} /> USED / CHECKED IN
        </span>
      );
    } else {
      return (
        <span className="ticket-status-pill pill-cancelled">
          <XCircle size={13} /> CANCELLED
        </span>
      );
    }
  };

  return (
    <div className="digital-ticket-page-view">
      {/* Top Header section */}
      <div className="ticket-view-header no-print">
        <div className="ticket-view-header-left">
          {onBack && (
            <button className="btn-ticket-back" onClick={onBack} title="Go back">
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
          )}
          <div>
            <h1 className="ticket-view-title">Your Digital Event Ticket</h1>
            <p className="ticket-view-subtitle">
              Your event journey starts here. Keep your ticket safe and present your QR code at the event entrance.
            </p>
          </div>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="ticket-view-actions">
          <button 
            className="btn-ticket-action btn-download" 
            onClick={handleDownload}
            disabled={downloading}
            title="Download high-resolution ticket image"
          >
            <Download size={16} />
            <span>{downloading ? 'Generating...' : 'Download Ticket'}</span>
          </button>
          
          <button 
            className="btn-ticket-action btn-print" 
            onClick={handlePrint}
            title="Print printable ticket pass"
          >
            <Printer size={16} />
            <span>Print Ticket</span>
          </button>

          {onVerify && (
            <button 
              className="btn-ticket-action btn-verify" 
              onClick={() => onVerify(ticketId)}
              title="Test verify this ticket ID"
            >
              <ShieldCheck size={16} />
              <span>Verify Entry</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Printable Ticket Card Container */}
      <div className="ticket-card-canvas-wrapper">
        <div className="digital-ticket-card" ref={ticketRef} id="printable-ticket-card">
          
          {/* Ticket Left: Details Section */}
          <div className="ticket-left-section">
            
            {/* Header Branding */}
            <div className="ticket-brand-header">
              <div className="ticket-brand-logo">
                <div className="ticket-logo-mark">
                  <Calendar size={20} />
                </div>
                <div className="ticket-brand-name">
                  <span className="brand-primary">Event<span className="brand-highlight">Sphere</span></span>
                  <span className="brand-tagline">OFFICIAL DIGITAL PASS</span>
                </div>
              </div>
              <div className="ticket-pass-badge">
                <Sparkles size={12} />
                <span>DIGITAL EVENT PASS</span>
              </div>
            </div>

            {/* Event Name Hero */}
            <div className="ticket-event-hero">
              <span className="ticket-hero-label">EVENT TITLE</span>
              <h2 className="ticket-event-name">{eventName}</h2>
              <div className="ticket-hero-meta">
                <span className="hero-meta-item">
                  <MapPin size={14} /> {venueName}
                </span>
                <span className="hero-meta-item">
                  <Clock size={14} /> {formattedEventDate}
                </span>
              </div>
            </div>

            {/* Structured Details Grid */}
            <div className="ticket-details-grid">
              
              <div className="ticket-grid-cell">
                <span className="cell-label">ATTENDEE NAME</span>
                <span className="cell-value attendee-name-highlight">
                  <User size={15} className="cell-inline-icon" />
                  {attendeeName}
                </span>
              </div>

              <div className="ticket-grid-cell">
                <span className="cell-label">UNIQUE TICKET ID</span>
                <span className="cell-value ticket-id-code">
                  <TicketIcon size={15} className="cell-inline-icon" />
                  {ticketId}
                </span>
              </div>

              <div className="ticket-grid-cell">
                <span className="cell-label">ATTENDEE CATEGORY</span>
                <span className="cell-value category-tag">
                  <Tag size={13} className="cell-inline-icon" />
                  {category}
                </span>
              </div>

              <div className="ticket-grid-cell">
                <span className="cell-label">TICKET STATUS</span>
                <div className="cell-value">
                  {getStatusBadge()}
                </div>
              </div>

              <div className="ticket-grid-cell full-width">
                <span className="cell-label">REGISTRATION DATE</span>
                <span className="cell-value date-value">
                  {formattedRegDate}
                </span>
              </div>
            </div>

            {/* Ticket Footer Instructions */}
            <div className="ticket-card-footer">
              <p className="footer-notice">
                <strong>Notice:</strong> Please present this QR code at the event entrance. This ticket is valid only for the registered event.
              </p>
            </div>
          </div>

          {/* Ticket Perforation Notch (CSS Visual) */}
          <div className="ticket-stub-perforation">
            <div className="notch notch-top"></div>
            <div className="perforated-dash-line"></div>
            <div className="notch notch-bottom"></div>
          </div>

          {/* Ticket Right: QR Code Stub */}
          <div className="ticket-right-stub">
            <div className="stub-header">
              <span className="stub-title">GATE ACCESS SCANNER</span>
              <span className="stub-subtitle">SCAN TO VERIFY</span>
            </div>

            <div className="qr-code-box">
              <QRCodeSVG 
                value={qrPayload}
                size={168}
                level="H"
                includeMargin={true}
                bgColor="#FFFFFF"
                fgColor="#0F172A"
              />
            </div>

            <div className="qr-stub-info">
              <span className="qr-ticket-code">{ticketId}</span>
              <span className="qr-scan-instruction">Scan with camera or staff device</span>
            </div>

            <div className="security-watermark">
              <ShieldCheck size={14} />
              <span>CRYPTOGRAPHICALLY SECURE</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
