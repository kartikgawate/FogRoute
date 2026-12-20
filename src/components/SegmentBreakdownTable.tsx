import React from 'react';
import { Translations } from '../i18n/translations';
import {
  RouteSegment,
  UnitSystem,
  formatDistance,
  formatElevation,
  formatSpeed,
  formatTempShort,
  formatVisibility,
  getRiskColor,
} from '../types/fogroute';

interface SegmentBreakdownTableProps {
  segments: RouteSegment[];
  selectedSegmentId: string | null;
  activeTimeLabel: string;
  units: UnitSystem;
  t: Translations;
  onSelectSegment: (segmentId: string) => void;
}

export const SegmentBreakdownTable: React.FC<SegmentBreakdownTableProps> = ({
  segments,
  selectedSegmentId,
  activeTimeLabel,
  units,
  t,
  onSelectSegment,
}) => {
  return (
    <section
      aria-label="Corridor segment breakdown"
      className="rounded-xl border border-slate-800/90 bg-[#0F151D] overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{t.segmentBreakdown}</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Click any stretch to focus it on the map · {activeTimeLabel}
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          {segments.length} highway segments
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-400">
              <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">{t.stretch}</th>
              <th className="py-2.5 px-3 whitespace-nowrap">{t.condition}</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.risk}</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.visibility}</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.elevation}</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.tempDew}</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.humidity}</th>
              <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">{t.wind}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {segments.map((seg) => {
              const color = getRiskColor(seg.metrics.riskLevel);
              const label =
                seg.metrics.riskLevel === 'dense'
                  ? t.denseFog
                  : seg.metrics.riskLevel === 'hazy'
                    ? t.hazy
                    : t.clear;
              const isSelected = selectedSegmentId === seg.id;
              const extraHazards = seg.metrics.hazards.filter((h) => h.type !== 'dense_fog');

              return (
                <tr
                  key={seg.id}
                  onClick={() => onSelectSegment(seg.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-slate-800/55' : 'hover:bg-slate-800/30'
                  }`}
                >
                  <td className="py-3 pl-5 pr-3 min-w-[230px]">
                    <div className="text-sm font-medium text-slate-100 leading-tight">
                      {seg.fromName} <span className="text-slate-500 font-normal">→</span>{' '}
                      {seg.toName}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span>
                        {formatDistance(seg.startKm, units)} – {formatDistance(seg.endKm, units)}
                      </span>
                      {extraHazards.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans text-amber-400">
                            {extraHazards.map((h) => h.label).join(', ')}
                          </span>
                        </>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-medium min-w-[68px]" style={{ color }}>
                        {label}
                      </span>
                      <div className="hidden sm:block w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${seg.metrics.fogRisk}%`,
                            backgroundColor: color,
                            transition: 'width 240ms cubic-bezier(0.16, 1, 0.3, 1)',
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right font-mono tabular-nums text-sm font-semibold text-slate-100 whitespace-nowrap">
                    {seg.metrics.fogRisk}
                  </td>

                  <td className="py-3 px-3 text-right font-mono tabular-nums text-sm text-slate-200 whitespace-nowrap">
                    {formatVisibility(seg.metrics.visibilityM, units)}
                  </td>

                  <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                    {formatElevation(seg.elevationM, units)}
                  </td>

                  <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                    <span>{formatTempShort(seg.metrics.temperatureC, units)}</span>
                    <span className="text-slate-600 mx-1">/</span>
                    <span className="text-slate-400">
                      {formatTempShort(seg.metrics.dewPointC, units)}
                    </span>
                  </td>

                  <td className="py-3 px-3 text-right font-mono tabular-nums text-sm text-slate-300 whitespace-nowrap">
                    {seg.metrics.humidityPct}%
                  </td>

                  <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums text-sm text-slate-400 whitespace-nowrap">
                    {formatSpeed(seg.metrics.windSpeedKmh, units)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
