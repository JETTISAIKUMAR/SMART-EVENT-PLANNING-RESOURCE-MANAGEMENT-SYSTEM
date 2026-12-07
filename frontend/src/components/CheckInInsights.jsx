import React from 'react';
import { Check, Radio } from 'lucide-react';

export default function CheckInInsights({
  insights = {},
  recentScans = [],
  loading = false,
  onSimulateScan,
  isScanning = false,
}) {
  const ga = insights.general_admission || { checked_in: 0, total: 0, percentage: 0 };
  const vip = insights.vip_speakers || { checked_in: 0, total: 0, percentage: 0 };

  return (
    <div className="checkin-insights-card">
      {/* Header */}
      <div className="checkin-insights-header">
        <div>
          <h3 className="checkin-insights-title">Check-In Insights & Live Scans</h3>
          <p className="checkin-insights-subtitle">
            Real-time attendance throughput
          </p>
        </div>
        <div className="live-synced-badge">
          <span className="live-synced-dot"></span>
          <span>Live Synced</span>
        </div>
      </div>

      {/* Progress Bars Section */}
      <div className="throughput-progress-section">
        {/* Progress 1: General Admission */}
        <div className="throughput-bar-group">
          <div className="throughput-bar-labels">
            <span className="throughput-label-name">General Admission Check-In</span>
            <span className="throughput-label-stats">
              <strong>{ga.percentage}%</strong> ({ga.checked_in}/{ga.total})
            </span>
          </div>
          <div className="throughput-track">
            <div
              className="throughput-fill throughput-fill-blue"
              style={{ width: `${Math.min(100, Math.max(0, ga.percentage))}%` }}
            ></div>
          </div>
        </div>

        {/* Progress 2: VIP & Speaker Passes */}
        <div className="throughput-bar-group">
          <div className="throughput-bar-labels">
            <span className="throughput-label-name">VIP & Speaker Passes</span>
            <span className="throughput-label-stats">
              <strong>{vip.percentage}%</strong> ({vip.checked_in}/{vip.total})
            </span>
          </div>
          <div className="throughput-track">
            <div
              className="throughput-fill throughput-fill-purple"
              style={{ width: `${Math.min(100, Math.max(0, vip.percentage))}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Recent Scans Section */}
      <div className="recent-scans-container">
        <div className="recent-scans-header-row">
          <h4 className="recent-scans-header">RECENT SCANS</h4>
        </div>

        <div className="recent-scans-list">
          {recentScans.length === 0 ? (
            <div className="recent-scans-empty">
              No check-in scans recorded yet. Use 'Save & Check In' to record the first scan.
            </div>
          ) : (
            recentScans.slice(0, 4).map((scan, idx) => (
              <div key={scan.id || idx} className="recent-scan-item">
                <div className="recent-scan-left">
                  <div className="scan-check-box">
                    <Check size={14} strokeWidth={3} />
                  </div>
                  <div className="scan-meta">
                    <span className="scan-attendee-name">{scan.name}</span>
                    <span className="scan-location-tag">
                      • {scan.location || 'Main Gate 1'}
                    </span>
                  </div>
                </div>
                <div className="scan-time-tag">
                  {scan.time_ago || 'Just now'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
