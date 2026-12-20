import React from 'react';
import { X } from 'lucide-react';

interface SafetyInfoModalProps {
  open: boolean;
  onClose: () => void;
}

export const SafetyInfoModal: React.FC<SafetyInfoModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-info-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#0F151D] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <h2 id="safety-info-title" className="text-base font-semibold text-slate-100">
            Safety Notice, Methodology &amp; Data Sources
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed max-h-[75vh] overflow-y-auto">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 mb-1">Road Safety Disclaimer</h3>
            <p className="text-slate-400">
              FogRoute forecasts supplement—and do not replace—official highway advisories, variable message signs, local police alerts, or your own judgment behind the wheel. Always slow down and use fog lamps when visibility drops.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <h3 className="text-sm font-semibold text-slate-100 mb-1">How Risk Scores Are Calculated</h3>
            <p className="text-slate-400">
              Each corridor is sampled across 7 evenly spaced GPS points. Fog risk (0–100) combines horizontal visibility (up to 55 pts), dew-point spread (up to 30 pts), humidity/wind stillness, and WMO fog codes (45/48). Black ice alerts trigger near or below 2°C with moisture; crosswind alerts trigger at gusts ≥ 40 km/h (25 mph); sun glare windows span ±45 min around local sunrise and sunset.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <h3 className="text-sm font-semibold text-slate-100 mb-1">Live Data Providers</h3>
            <p className="text-slate-400">
              Weather, visibility, elevation, and sunrise/sunset: <strong>Open-Meteo</strong>. Driving routes &amp; alternatives: <strong>OSRM</strong>. Geocoding: <strong>OpenStreetMap Nominatim</strong>. Map tiles: <strong>CARTO</strong> (Dark) &amp; <strong>Esri World Imagery</strong> (Satellite &amp; Hybrid).
            </p>
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <h3 className="text-sm font-semibold text-slate-100 mb-1">Privacy &amp; Storage</h3>
            <p className="text-slate-400">
              Location access is only requested when you tap &ldquo;Use My GPS&rdquo;. Saved alerts, unit preferences, cached routes, and hazard pins are stored locally in your browser unless you configure your own AWS API Gateway endpoint.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800/80 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-slate-100 hover:bg-white text-[#090D12] text-xs font-semibold transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
