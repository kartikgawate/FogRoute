import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CommunityHazardReport, CommunityReportType, RouteAnalysis } from '../types/fogroute';

interface ReportHazardModalProps {
  open: boolean;
  analysis: RouteAnalysis;
  routeKey: string;
  onClose: () => void;
  onSubmitReport: (report: CommunityHazardReport) => void;
}

const REPORT_TYPES: Array<{ id: CommunityReportType; label: string }> = [
  { id: 'fog', label: 'Dense Fog' },
  { id: 'ice', label: 'Black Ice' },
  { id: 'rain', label: 'Flooding / Heavy Rain' },
  { id: 'closure', label: 'Road Closure' },
  { id: 'accident', label: 'Accident / Slowdown' },
];

export const ReportHazardModal: React.FC<ReportHazardModalProps> = ({
  open,
  analysis,
  routeKey,
  onClose,
  onSubmitReport,
}) => {
  const [type, setType] = useState<CommunityReportType>('fog');
  const [checkpointIdx, setCheckpointIdx] = useState(
    Math.min(3, Math.max(0, analysis.samplePoints.length - 1))
  );
  const [note, setNote] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pt = analysis.samplePoints[checkpointIdx] ?? analysis.samplePoints[0];
    if (!pt) return;

    onSubmitReport({
      id: `rep-${Date.now()}`,
      type,
      locationName: pt.name,
      lat: pt.lat,
      lng: pt.lng,
      note: note.trim() || `${REPORT_TYPES.find((r) => r.id === type)?.label ?? 'Hazard'} reported along corridor.`,
      createdAt: new Date().toISOString(),
      confirmations: 1,
      routeKey,
    });
    setNote('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-hazard-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#0F151D] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div>
            <h2 id="report-hazard-title" className="text-base font-semibold text-slate-100">
              Report Live Road Hazard
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Drop a visible pin on {analysis.highwayName}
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
          <div>
            <span className="block text-xs font-medium text-slate-300 mb-2">Hazard type</span>
            <div className="grid grid-cols-2 gap-2">
              {REPORT_TYPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium text-left transition-colors ${
                    type === item.id
                      ? 'border-amber-500/70 bg-amber-500/12 text-amber-200'
                      : 'border-slate-800 bg-[#090D12] text-slate-400 hover:border-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nearest checkpoint
            </label>
            <select
              value={checkpointIdx}
              onChange={(e) => setCheckpointIdx(Number(e.target.value))}
              className="w-full h-9 px-3 text-sm bg-[#090D12] text-slate-100 rounded-lg border border-slate-700/80 focus:outline-none focus:border-sky-400/70"
            >
              {analysis.samplePoints.map((pt, idx) => (
                <option key={pt.index} value={idx}>
                  {pt.name} ({pt.distanceKm} km)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Short note <span className="text-slate-500 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Zero visibility past toll plaza, left lane clear"
              className="w-full h-9 px-3 text-sm bg-[#090D12] text-slate-100 placeholder:text-slate-600 rounded-lg border border-slate-700/80 focus:outline-none focus:border-sky-400/70"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg text-xs font-medium text-slate-300 border border-slate-700/80 hover:border-slate-500 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-white text-[#090D12] transition-colors"
            >
              Post Pin to Map
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
