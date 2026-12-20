import React, { useMemo, useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import {
  DepartureRecommendation,
  RouteAnalysis,
  SavedFogAlert,
} from '../types/fogroute';

interface SaveAlertModalProps {
  open: boolean;
  analysis: RouteAnalysis;
  overallRisk: number;
  recommendation: DepartureRecommendation;
  onClose: () => void;
  onSaved: (alert: SavedFogAlert) => void;
}

export const SaveAlertModal: React.FC<SaveAlertModalProps> = ({
  open,
  analysis,
  overallRisk,
  recommendation,
  onClose,
  onSaved,
}) => {
  const [contact, setContact] = useState('');
  const [threshold, setThreshold] = useState<40 | 70>(40);
  const [preferredDeparture, setPreferredDeparture] = useState(
    recommendation.isNowOptimal ? '06:30' : '07:45'
  );
  const [endpointUrl, setEndpointUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const payload = useMemo(
    () => ({
      route: {
        origin: analysis.origin,
        destination: analysis.destination,
        highway: analysis.highwayName,
        distanceKm: analysis.totalDistanceKm,
      },
      alertConfig: {
        contact: contact.trim() || 'driver@example.com',
        transportMode: analysis.transportMode,
        riskThreshold: threshold,
        preferredDepartureTimeLocal: preferredDeparture,
        timezone: analysis.timezoneAbbr,
      },
      snapshot: {
        currentRiskScore: overallRisk,
        bestDepartureWindow: recommendation.bestTimeLabel,
        projectedReductionPct: recommendation.reductionPct,
        sampledCheckpoints: analysis.samplePoints.length,
        capturedAt: analysis.fetchedAtIso,
      },
    }),
    [analysis, contact, threshold, preferredDeparture, overallRisk, recommendation]
  );

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      setFeedback({ type: 'error', text: 'Enter an email address or phone number for fog alerts.' });
      return;
    }

    const trimmedUrl = endpointUrl.trim();
    if (trimmedUrl && !/^https:\/\/.+/i.test(trimmedUrl)) {
      setFeedback({
        type: 'error',
        text: 'AWS API Gateway endpoint must start with https://',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    let status: 'synced' | 'local' = 'local';
    let httpStatus: number | undefined;

    if (trimmedUrl) {
      try {
        const res = await fetch(trimmedUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        httpStatus = res.status;
        if (res.ok) {
          status = 'synced';
        } else {
          setFeedback({
            type: 'warning',
            text: `Endpoint responded HTTP ${res.status}. Trip saved locally so you can retry.`,
          });
        }
      } catch {
        setFeedback({
          type: 'warning',
          text: 'Could not reach the endpoint (CORS or offline). Trip saved locally with payload ready.',
        });
      }
    }

    const alertRecord: SavedFogAlert = {
      id: `alert-${Date.now()}`,
      createdAt: new Date().toISOString(),
      origin: analysis.origin,
      destination: analysis.destination,
      contact: contact.trim(),
      threshold,
      preferredDeparture,
      timezoneAbbr: analysis.timezoneAbbr,
      endpointUrl: trimmedUrl,
      status,
      httpStatus,
      riskSnapshot: overallRisk,
    };

    onSaved(alertRecord);
    setSubmitting(false);

    if (status === 'synced') {
      setFeedback({
        type: 'success',
        text: `Alert synced to AWS API Gateway (HTTP ${httpStatus}).`,
      });
      setTimeout(() => {
        onClose();
        setFeedback(null);
      }, 900);
    } else if (!trimmedUrl) {
      setFeedback({
        type: 'success',
        text: 'Trip saved locally. Paste your AWS API Gateway URL anytime to enable push delivery.',
      });
      setTimeout(() => {
        onClose();
        setFeedback(null);
      }, 900);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-alert-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#0F151D] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div>
            <h2 id="save-alert-title" className="text-base font-semibold text-slate-100">
              Save Trip &amp; Enable Fog Alert
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {analysis.origin.name} → {analysis.destination.name} · Current risk {overallRisk}/100
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email or phone number
              </label>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="you@domain.com"
                className="w-full h-9 px-3 text-sm bg-[#090D12] text-slate-100 placeholder:text-slate-600 rounded-lg border border-slate-700/80 focus:outline-none focus:border-sky-400/70"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Daily departure time ({analysis.timezoneAbbr})
              </label>
              <input
                type="time"
                value={preferredDeparture}
                onChange={(e) => setPreferredDeparture(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono bg-[#090D12] text-slate-100 rounded-lg border border-slate-700/80 focus:outline-none focus:border-sky-400/70"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Trigger alert when fog risk exceeds
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setThreshold(40)}
                className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  threshold === 40
                    ? 'border-amber-500/70 bg-amber-500/12 text-amber-300'
                    : 'border-slate-800 bg-[#090D12] text-slate-400 hover:border-slate-600'
                }`}
              >
                Hazy (Risk &ge; 40)
              </button>
              <button
                type="button"
                onClick={() => setThreshold(70)}
                className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors ${
                  threshold === 70
                    ? 'border-red-500/70 bg-red-500/12 text-red-300'
                    : 'border-slate-800 bg-[#090D12] text-slate-400 hover:border-slate-600'
                }`}
              >
                Dense Fog (Risk &gt; 70)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              AWS API Gateway endpoint <span className="text-slate-500 font-normal">(optional POST URL)</span>
            </label>
            <input
              type="url"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              placeholder="https://abc123.execute-api.us-east-1.amazonaws.com/prod/alerts"
              className="w-full h-9 px-3 text-xs font-mono bg-[#090D12] text-slate-100 placeholder:text-slate-600 rounded-lg border border-slate-700/80 focus:outline-none focus:border-sky-400/70"
            />
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-400 mb-1.5">
              JSON payload preview
            </div>
            <pre className="text-[11px] font-mono text-slate-300 bg-[#090D12] border border-slate-800 rounded-lg p-3 overflow-x-auto max-h-32 leading-relaxed">
              {JSON.stringify(payload, null, 2)}
            </pre>
          </div>

          {feedback && (
            <div
              className={`text-xs rounded-lg px-3 py-2 flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : feedback.type === 'warning'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                    : 'border-red-500/40 bg-red-500/10 text-red-300'
              }`}
            >
              {feedback.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg text-xs font-medium text-slate-300 hover:text-white border border-slate-700/80 hover:border-slate-500 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-white text-[#090D12] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving</span>
                </>
              ) : (
                <span>{endpointUrl.trim() ? 'POST & Save Alert' : 'Save Trip Alert'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
