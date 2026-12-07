import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, 
  Search, 
  Camera, 
  CameraOff, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Loader2, 
  UserCheck, 
  ArrowRight, 
  RotateCcw,
  Upload,
  Calendar,
  Tag,
  User,
  Ticket as TicketIcon,
  Clock,
  Sparkles
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../api/api';

export default function TicketVerification({ initialTicketId = '', setActiveTab }) {
  const [ticketInput, setTicketInput] = useState(initialTicketId || '');
  const [verifying, setVerifying] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);

  // Camera Scanner state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const html5QrCodeRef = useRef(null);
  const fileInputRef = useRef(null);

  // Initialize or handle pre-populated ticket ID (e.g. from URL query param or props)
  useEffect(() => {
    // Check URL query parameters for ?ticket_id=EVT1001
    const params = new URLSearchParams(window.location.search);
    const urlTicketId = params.get('ticket_id');
    const targetId = initialTicketId || urlTicketId;

    if (targetId) {
      setTicketInput(targetId);
      performVerification(targetId);
    }
  }, [initialTicketId]);

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      stopCameraScanner();
    };
  }, []);

  const performVerification = async (ticketIdOrPayload) => {
    const query = (ticketIdOrPayload || '').trim();
    if (!query) return;

    setVerifying(true);
    setCameraError(null);

    try {
      const response = await api.verifyTicket({
        ticket_id: query,
        payload: query
      });

      setVerificationResult(response);

      // Record in session scan history
      addToHistory({
        ticket_id: response.ticket_id || query,
        attendee_name: response.attendee_name || 'Attendee',
        event_name: response.event_name || 'Event',
        status: response.status || (response.valid ? 'VALID' : 'INVALID'),
        timestamp: new Date().toLocaleTimeString()
      });

    } catch (err) {
      const errData = err.data || {};
      const msg = errData.message || errData.error || err.message || 'The ticket ID you entered does not exist.';
      
      const errorResult = {
        valid: false,
        status: 'INVALID',
        ticket_id: query,
        message: msg,
        attendee_name: 'N/A',
        event_name: 'N/A',
      };
      setVerificationResult(errorResult);

      addToHistory({
        ticket_id: query,
        attendee_name: 'Unknown',
        event_name: 'N/A',
        status: 'INVALID',
        timestamp: new Date().toLocaleTimeString()
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (ticketInput.trim()) {
      performVerification(ticketInput.trim());
    }
  };

  // Confirm Entry / Check In action (Status transition VALID -> USED)
  const handleConfirmEntry = async () => {
    if (!verificationResult || !verificationResult.ticket_id) return;
    setCheckingIn(true);

    try {
      const res = await api.checkInTicket({
        ticket_id: verificationResult.ticket_id,
        location: 'Main Auditorium Gate 1'
      });

      // Update current result state to USED
      setVerificationResult(prev => ({
        ...prev,
        status: 'USED',
        valid: false,
        message: 'Entry confirmed! Ticket has been successfully marked as USED.',
        verified_at: res.verified_at || new Date().toISOString()
      }));

      // Update history record
      setScanHistory(prev => prev.map(item => {
        if (item.ticket_id === verificationResult.ticket_id) {
          return { ...item, status: 'USED', checked_in: true };
        }
        return item;
      }));

    } catch (err) {
      const msg = err.data?.message || err.data?.error || err.message || 'Failed to complete check-in.';
      alert(msg);
    } finally {
      setCheckingIn(false);
    }
  };

  const addToHistory = (entry) => {
    setScanHistory(prev => [entry, ...prev.slice(0, 9)]);
  };

  // Camera Scanner Functions
  const startCameraScanner = async () => {
    setCameraError(null);
    setIsCameraActive(true);

    try {
      // Small timeout to ensure DOM container #qr-reader is mounted
      setTimeout(async () => {
        try {
          const scanner = new Html5Qrcode('qr-reader');
          html5QrCodeRef.current = scanner;

          const config = {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
          };

          await scanner.start(
            { facingMode: 'environment' },
            config,
            (decodedText) => {
              // On Successful Scan
              console.log('Decoded QR Text:', decodedText);
              stopCameraScanner();
              setTicketInput(decodedText);
              performVerification(decodedText);
            },
            (errorMsg) => {
              // Frame parse ignore
            }
          );
        } catch (err) {
          console.error('Camera start error:', err);
          setCameraError(
            'Camera access denied or unavailable. Please check permissions or use manual entry / file upload below.'
          );
          setIsCameraActive(false);
        }
      }, 100);
    } catch (err) {
      setCameraError('Unable to access camera.');
      setIsCameraActive(false);
    }
  };

  const stopCameraScanner = async () => {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        html5QrCodeRef.current.clear();
      } catch (err) {
        console.error('Error stopping QR scanner:', err);
      }
      html5QrCodeRef.current = null;
    }
    setIsCameraActive(false);
  };

  // Handle QR File Upload as alternative to webcam
  const handleFileUpload = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    setCameraError(null);
    try {
      const html5QrCode = new Html5Qrcode('qr-file-dummy');
      const decodedText = await html5QrCode.scanFile(file, true);
      html5QrCode.clear();
      setTicketInput(decodedText);
      performVerification(decodedText);
    } catch (err) {
      setCameraError('Could not find a valid QR code in the uploaded image.');
    }
  };

  const handleReset = () => {
    setTicketInput('');
    setVerificationResult(null);
    setCameraError(null);
    stopCameraScanner();
  };

  return (
    <div className="verification-page-container">
      {/* Hidden container for image file parsing */}
      <div id="qr-file-dummy" style={{ display: 'none' }}></div>

      {/* Page Header */}
      <div className="verification-page-header">
        <div className="header-left">
          <h1 className="verification-title">Ticket Verification</h1>
          <p className="verification-subtitle">
            Scan or enter a ticket ID to verify event entry.
          </p>
        </div>
        <div className="header-status-badge">
          <ShieldCheck size={16} />
          <span>Real-time Gate Access Control</span>
        </div>
      </div>

      {/* Main Grid: Left Controls & Right Result Card */}
      <div className="verification-layout-grid">
        
        {/* Left Column: Input and Scanner Methods */}
        <div className="verification-input-column">
          
          {/* Method 1: Manual Ticket ID Input */}
          <div className="verification-card">
            <div className="card-section-title">
              <span className="method-pill">Method 1</span>
              <h3>Enter Ticket ID Manually</h3>
            </div>
            <p className="card-hint">
              Enter unique ID in format <strong>EVT1001</strong> to inspect credentials.
            </p>

            <form onSubmit={handleManualSubmit} className="ticket-input-form">
              <div className="input-group-search">
                <Search size={18} className="search-icon" />
                <input
                  type="text"
                  placeholder="e.g. EVT1001"
                  value={ticketInput}
                  onChange={(e) => setTicketInput(e.target.value)}
                  className="ticket-search-input"
                  disabled={verifying}
                  autoFocus
                />
              </div>

              <div className="input-buttons-row">
                <button 
                  type="submit" 
                  className="btn btn-primary btn-verify-submit"
                  disabled={verifying || !ticketInput.trim()}
                >
                  {verifying ? (
                    <>
                      <Loader2 size={16} className="spinner" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={16} />
                      <span>Verify Ticket</span>
                    </>
                  )}
                </button>

                {verificationResult && (
                  <button 
                    type="button" 
                    className="btn btn-secondary"
                    onClick={handleReset}
                    title="Clear current verification"
                  >
                    <RotateCcw size={16} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Method 2: Live Camera QR Scanner */}
          <div className="verification-card">
            <div className="card-section-title">
              <span className="method-pill">Method 2</span>
              <h3>Scan QR Code with Camera</h3>
            </div>
            <p className="card-hint">
              Hold the attendee's digital ticket or printed pass before your webcam.
            </p>

            {/* Scanner Controls */}
            <div className="scanner-action-toolbar">
              {!isCameraActive ? (
                <button 
                  type="button" 
                  className="btn btn-camera-toggle btn-start-camera"
                  onClick={startCameraScanner}
                >
                  <Camera size={16} />
                  <span>Start Camera Scanner</span>
                </button>
              ) : (
                <button 
                  type="button" 
                  className="btn btn-camera-toggle btn-stop-camera"
                  onClick={stopCameraScanner}
                >
                  <CameraOff size={16} />
                  <span>Stop Camera</span>
                </button>
              )}

              {/* Upload QR Image File Fallback */}
              <input 
                type="file" 
                ref={fileInputRef} 
                accept="image/*" 
                style={{ display: 'none' }}
                onChange={handleFileUpload} 
              />
              <button 
                type="button" 
                className="btn btn-secondary btn-upload-qr"
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                title="Scan QR code from an image file"
              >
                <Upload size={15} />
                <span>Upload QR Image</span>
              </button>
            </div>

            {/* Camera Viewport */}
            {isCameraActive && (
              <div className="camera-viewport-wrapper">
                <div id="qr-reader" className="qr-reader-viewport"></div>
                <div className="camera-overlay-crosshair">
                  <span className="crosshair-label">Point camera at Ticket QR Code</span>
                </div>
              </div>
            )}

            {cameraError && (
              <div className="camera-error-banner">
                <AlertTriangle size={16} />
                <span>{cameraError}</span>
              </div>
            )}
          </div>

          {/* Recent Verifications Roster */}
          <div className="verification-card history-card">
            <div className="card-section-title">
              <Clock size={16} />
              <h3>Session Verification History</h3>
            </div>
            {scanHistory.length === 0 ? (
              <p className="history-empty">No tickets verified in this session yet.</p>
            ) : (
              <div className="scan-history-list">
                {scanHistory.map((item, idx) => (
                  <div key={idx} className="scan-history-item">
                    <div className="history-item-left">
                      <span className="history-ticket-id">{item.ticket_id}</span>
                      <span className="history-attendee-name">{item.attendee_name}</span>
                    </div>
                    <div className="history-item-right">
                      <span className={`history-status-badge status-${item.status.toLowerCase()}`}>
                        {item.status}
                      </span>
                      <span className="history-timestamp">{item.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right Column: Verification Result Display Card */}
        <div className="verification-result-column">
          
          {!verificationResult && (
            <div className="result-placeholder-card">
              <div className="placeholder-icon-circle">
                <ShieldCheck size={36} />
              </div>
              <h3 className="placeholder-heading">Ready for Verification</h3>
              <p className="placeholder-text">
                Enter a ticket ID on the left or scan a digital pass QR code. The gate verification outcome will appear here immediately.
              </p>
              <div className="placeholder-quick-tip">
                <strong>Admin Shortcut:</strong>
                <span>Try searching EVT1001 or any issued pass to test verification.</span>
              </div>
            </div>
          )}

          {/* 1. GREEN SUCCESS CARD (Valid Ticket) */}
          {verificationResult && verificationResult.valid && (
            <div className="verification-result-card card-valid">
              <div className="result-card-banner">
                <div className="status-icon-circle bg-green">
                  <CheckCircle2 size={32} />
                </div>
                <div className="result-banner-text">
                  <span className="status-supertitle">GATE ACCESS APPROVED</span>
                  <h2 className="status-maintitle">✓ Valid Ticket</h2>
                  <p className="status-message">
                    {verificationResult.message || 'Ticket verified successfully.'}
                  </p>
                </div>
              </div>

              {/* Structured Metadata Details */}
              <div className="result-details-body">
                <div className="detail-row">
                  <span className="detail-label">Ticket ID:</span>
                  <strong className="detail-value value-id">{verificationResult.ticket_id}</strong>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Attendee Name:</span>
                  <strong className="detail-value">{verificationResult.attendee_name}</strong>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Event Name:</span>
                  <span className="detail-value">{verificationResult.event_name}</span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Category:</span>
                  <span className="detail-value badge-category">{verificationResult.category}</span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Status:</span>
                  <span className="status-chip chip-valid">VALID</span>
                </div>

                {verificationResult.venue_name && (
                  <div className="detail-row">
                    <span className="detail-label">Venue:</span>
                    <span className="detail-value">{verificationResult.venue_name}</span>
                  </div>
                )}
              </div>

              {/* Administrator Action: Confirm Entry */}
              <div className="result-card-footer">
                <button
                  type="button"
                  className="btn btn-confirm-entry"
                  onClick={handleConfirmEntry}
                  disabled={checkingIn}
                >
                  {checkingIn ? (
                    <>
                      <Loader2 size={18} className="spinner" />
                      <span>Checking In...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck size={18} />
                      <span>Confirm Entry (Mark as Used)</span>
                    </>
                  )}
                </button>
                <span className="action-hint">
                  Checking in marks this pass as USED in MySQL and grants venue entry.
                </span>
              </div>
            </div>
          )}

          {/* 2. ORANGE WARNING CARD (Already Used Ticket) */}
          {verificationResult && !verificationResult.valid && verificationResult.status === 'USED' && (
            <div className="verification-result-card card-used">
              <div className="result-card-banner">
                <div className="status-icon-circle bg-orange">
                  <AlertTriangle size={32} />
                </div>
                <div className="result-banner-text">
                  <span className="status-supertitle">DUPLICATE ENTRY DETECTED</span>
                  <h2 className="status-maintitle">⚠ Ticket Already Used</h2>
                  <p className="status-message">
                    This ticket has already been verified for entry.
                  </p>
                </div>
              </div>

              <div className="result-details-body">
                <div className="detail-row">
                  <span className="detail-label">Ticket ID:</span>
                  <strong className="detail-value value-id">{verificationResult.ticket_id}</strong>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Attendee Name:</span>
                  <strong className="detail-value">{verificationResult.attendee_name}</strong>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Event Name:</span>
                  <span className="detail-value">{verificationResult.event_name}</span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Category:</span>
                  <span className="detail-value">{verificationResult.category}</span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Status:</span>
                  <span className="status-chip chip-used">USED</span>
                </div>

                {verificationResult.verified_at && (
                  <div className="detail-row">
                    <span className="detail-label">First Verified At:</span>
                    <span className="detail-value">
                      {new Date(verificationResult.verified_at).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                      })}
                    </span>
                  </div>
                )}
              </div>

              <div className="result-card-footer error-footer">
                <span className="warning-notice">
                  Security policy: A ticket cannot be admitted twice. Please verify attendee identity before escalating.
                </span>
              </div>
            </div>
          )}

          {/* 3. RED ERROR CARD (Cancelled Ticket) */}
          {verificationResult && !verificationResult.valid && verificationResult.status === 'CANCELLED' && (
            <div className="verification-result-card card-cancelled">
              <div className="result-card-banner">
                <div className="status-icon-circle bg-red">
                  <XCircle size={32} />
                </div>
                <div className="result-banner-text">
                  <span className="status-supertitle">ADMISSION REVOKED</span>
                  <h2 className="status-maintitle">✕ Cancelled Ticket</h2>
                  <p className="status-message">
                    This ticket has been cancelled and cannot be used for entry.
                  </p>
                </div>
              </div>

              <div className="result-details-body">
                <div className="detail-row">
                  <span className="detail-label">Ticket ID:</span>
                  <strong className="detail-value value-id">{verificationResult.ticket_id}</strong>
                </div>

                {verificationResult.attendee_name && (
                  <div className="detail-row">
                    <span className="detail-label">Attendee Name:</span>
                    <strong className="detail-value">{verificationResult.attendee_name}</strong>
                  </div>
                )}

                <div className="detail-row">
                  <span className="detail-label">Status:</span>
                  <span className="status-chip chip-cancelled">CANCELLED</span>
                </div>
              </div>

              <div className="result-card-footer error-footer">
                <span className="danger-notice">
                  This credential was formally cancelled by administrator. Entry must be denied.
                </span>
              </div>
            </div>
          )}

          {/* 4. RED ERROR CARD (Invalid / Non-existent Ticket) */}
          {verificationResult && !verificationResult.valid && (verificationResult.status === 'INVALID' || verificationResult.status === 'NOT_FOUND') && (
            <div className="verification-result-card card-invalid">
              <div className="result-card-banner">
                <div className="status-icon-circle bg-red">
                  <XCircle size={32} />
                </div>
                <div className="result-banner-text">
                  <span className="status-supertitle">LOOKUP FAILED</span>
                  <h2 className="status-maintitle">✕ Invalid Ticket</h2>
                  <p className="status-message">
                    The ticket ID you entered does not exist.
                  </p>
                </div>
              </div>

              <div className="result-details-body">
                <div className="detail-row">
                  <span className="detail-label">Query Searched:</span>
                  <strong className="detail-value value-id">{verificationResult.ticket_id || ticketInput}</strong>
                </div>

                <div className="detail-row">
                  <span className="detail-label">Database Record:</span>
                  <span className="detail-value text-muted">No record found in MySQL</span>
                </div>
              </div>

              <div className="result-card-footer error-footer">
                <span className="danger-notice">
                  Please check the spelling of the Ticket ID or verify that the attendee completed registration.
                </span>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
