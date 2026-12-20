import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { Translations } from '../i18n/translations';
import {
  DepartureRecommendation,
  RouteAnalysis,
  RouteSegment,
  TRANSPORT_MODE_PROFILES,
  UnitSystem,
  formatDistance,
  formatDuration,
  formatVisibility,
  getRiskColor,
  getRiskLabel,
  getRiskLevel,
} from '../types/fogroute';

interface DriverModeOverlayProps {
  open: boolean;
  analysis: RouteAnalysis;
  segments: RouteSegment[];
  overallRisk: number;
  recommendation: DepartureRecommendation;
  units: UnitSystem;
  t: Translations;
  onClose: () => void;
}

export const DriverModeOverlay: React.FC<DriverModeOverlayProps> = ({
  open,
  analysis,
  segments,
  overallRisk,
  recommendation,
  units,
  t,
  onClose,
}) => {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!open && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [open]);

  if (!open) return null;

  const riskLevel = getRiskLevel(overallRisk);
  const riskColor = getRiskColor(riskLevel);
  const riskLabel =
    riskLevel === 'dense' ? t.denseFog : riskLevel === 'hazy' ? t.hazy : t.clear;

  const minVisSegment = segments.reduce(
    (worst, s) => (s.metrics.visibilityM < worst.metrics.visibilityM ? s : worst),
    segments[0]
  );

  const toggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const hazardSummary =
      analysis.routeHazards.length > 0
        ? `Active hazards: ${analysis.routeHazards.map((h) => h.label).join(', ')}.`
        : 'No major hazards detected.';

    const modeLabel = TRANSPORT_MODE_PROFILES[analysis.transportMode].label;
    const text =
      `FogRoute ${modeLabel} briefing for ${analysis.origin.name} to ${analysis.destination.name}. ` +
      `Current condition is ${getRiskLabel(riskLevel)} with risk score ${overallRisk} out of 100. ` +
      `Lowest visibility is ${formatVisibility(minVisSegment?.metrics.visibilityM ?? 10000, units)} near ${minVisSegment?.fromName ?? 'route midpoint'}. ` +
      `Visibility-adjusted travel time is ${formatDuration(analysis.fogAdjustedMinutes)}. ` +
      `${recommendation.headline}. ${hazardSummary}`;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#040608] text-slate-100 flex flex-col justify-between p-6 sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-label="Hands-free Driver Mode"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-400">
            {t.driverMode} · {TRANSPORT_MODE_PROFILES[analysis.transportMode].label} · {analysis.highwayName}
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-50 truncate">
            {analysis.origin.name} → {analysis.destination.name}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleSpeak}
            className="h-11 px-4 rounded-xl border border-slate-700 bg-[#0F151D] hover:bg-[#182230] text-sm font-medium text-slate-100 inline-flex items-center gap-2 transition-colors"
          >
            {speaking ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
            <span>{speaking ? t.stopSpeaking : t.readAloud}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-white text-[#040608] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{t.exitDriverMode}</span>
          </button>
        </div>
      </div>

      {/* Giant low-glare instrument readout */}
      <div className="max-w-4xl mx-auto w-full text-center my-auto py-8">
        <div className="text-sm font-semibold mb-2" style={{ color: riskColor }}>
          {riskLabel} · Risk {overallRisk}/100
        </div>
        <div
          className="font-mono tabular-nums text-6xl sm:text-8xl font-semibold tracking-tight leading-none"
          style={{ color: riskColor }}
        >
          {formatVisibility(minVisSegment?.metrics.visibilityM ?? 10000, units)}
        </div>
        <p className="text-sm sm:text-base text-slate-400 mt-3">
          Lowest visibility near <span className="text-slate-100 font-medium">{minVisSegment?.fromName}</span>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-10 pt-8 border-t border-slate-800/80">
          <div>
            <div className="text-xs text-slate-500">{t.fogAdjustedEta}</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-100 mt-1">
              {formatDuration(analysis.fogAdjustedMinutes)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.routeDistance}</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-100 mt-1">
              {formatDistance(analysis.totalDistanceKm, units)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.bestDepartureWindow}</div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-slate-100 mt-1">
              {recommendation.isNowOptimal ? 'Now' : recommendation.bestTimeLabel}
            </div>
          </div>
        </div>

        {analysis.routeHazards.length > 0 && (
          <div className="mt-8 text-sm text-amber-300 font-medium">
            {analysis.routeHazards.map((h) => h.label).join(' · ')}
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500 text-center">
        Use voice briefings while parked or hands-free. Forecasts supplement official road signage and traffic advisories.
      </p>
    </div>
  );
};
