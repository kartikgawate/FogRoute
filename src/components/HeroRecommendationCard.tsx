import React from 'react';
import { Bell, Clock, Flag, RotateCcw, Sun } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  getRiskLevel,
} from '../types/fogroute';

interface HeroRecommendationCardProps {
  analysis: RouteAnalysis;
  segments: RouteSegment[];
  overallRisk: number;
  recommendation: DepartureRecommendation;
  selectedHourIndex: number;
  savedAlertsCount: number;
  units: UnitSystem;
  t: Translations;
  onSelectHour: (hourIndex: number) => void;
  onSelectAlternative: (index: number) => void;
  onOpenAlertModal: () => void;
  onOpenReportHazard: () => void;
}

export const HeroRecommendationCard: React.FC<HeroRecommendationCardProps> = ({
  analysis,
  segments,
  overallRisk,
  recommendation,
  selectedHourIndex,
  savedAlertsCount,
  units,
  t,
  onSelectHour,
  onSelectAlternative,
  onOpenAlertModal,
  onOpenReportHazard,
}) => {
  const riskLevel = getRiskLevel(overallRisk);
  const riskColor = getRiskColor(riskLevel);
  const riskLabel =
    riskLevel === 'dense' ? t.denseFog : riskLevel === 'hazy' ? t.hazy : t.clear;

  const minVisSegment = segments.reduce(
    (worst, s) => (s.metrics.visibilityM < worst.metrics.visibilityM ? s : worst),
    segments[0]
  );
  const highestRiskSegment = segments.reduce(
    (worst, s) => (s.metrics.fogRisk > worst.metrics.fogRisk ? s : worst),
    segments[0]
  );

  const etaDelay = Math.max(0, analysis.fogAdjustedMinutes - analysis.durationMinutes);

  const radius = 56;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (overallRisk / 100) * circumference;

  const chartData = analysis.hourlySummaries.map((h) => {
    const score = Math.round(h.avgRisk * 0.65 + h.maxRisk * 0.35);
    return {
      ...h,
      score,
      color: getRiskColor(getRiskLevel(score)),
    };
  });

  const isPreviewingFuture = selectedHourIndex > 0;

  return (
    <section
      aria-label="Fog risk recommendation"
      className="flex flex-col justify-between h-full rounded-xl border border-slate-800/90 bg-[#0F151D] p-5 sm:p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400">
              {isPreviewingFuture
                ? `Forecast · ${analysis.hourlySummaries[selectedHourIndex]?.label} ${analysis.timezoneAbbr}`
                : t.overallFogRisk}
            </p>
            <h2 className="text-base font-semibold text-slate-100 mt-0.5 tracking-tight truncate">
              {analysis.origin.name} to {analysis.destination.name}
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {TRANSPORT_MODE_PROFILES[analysis.transportMode].summary}
            </p>
          </div>

          {isPreviewingFuture && (
            <button
              type="button"
              onClick={() => onSelectHour(0)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white px-2 py-1 rounded-md border border-slate-700/70 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Now</span>
            </button>
          )}
        </div>

        {/* Alternate Route Comparison Switcher (only shown when OSRM returns multiple routes) */}
        {analysis.alternatives.length > 1 && (
          <div className="mt-3 flex items-center gap-1 p-1 rounded-lg bg-[#090D12] border border-slate-800/80">
            {analysis.alternatives.map((alt, idx) => {
              const active = idx === analysis.selectedRouteIndex;
              const altColor = getRiskColor(alt.riskLevel);
              return (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => onSelectAlternative(idx)}
                  className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                    active
                      ? 'bg-[#182230] text-slate-100 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="truncate">{alt.label}</div>
                  <div className="font-mono tabular-nums text-[10px]" style={{ color: altColor }}>
                    Risk {alt.overallRisk} · {formatDuration(alt.fogAdjustedMinutes)}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Semi-Radial Risk Score Gauge + Best Departure Window */}
        <div className="mt-4 flex items-center gap-5 pb-4 border-b border-slate-800/80">
          <div className="relative w-[124px] h-[72px] shrink-0">
            <svg viewBox="0 0 132 76" className="w-full h-full overflow-visible" aria-hidden="true">
              <path
                d="M 10 68 A 56 56 0 0 1 122 68"
                fill="none"
                stroke="#1E293B"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M 10 68 A 56 56 0 0 1 122 68"
                fill="none"
                stroke={riskColor}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </svg>
            <div className="absolute inset-x-0 bottom-0 text-center">
              <div className="font-mono tabular-nums text-3xl font-semibold leading-none text-slate-50">
                {overallRisk}
              </div>
              <div className="text-[11px] font-medium mt-1" style={{ color: riskColor }}>
                {riskLabel}
              </div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{t.bestDepartureWindow}</span>
            </div>
            <p className="text-sm font-semibold text-slate-100 leading-snug mt-1 text-balance">
              {recommendation.headline}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">
              {recommendation.subline}
            </p>
            {!recommendation.isNowOptimal && selectedHourIndex !== recommendation.bestHourIndex && (
              <button
                type="button"
                onClick={() => onSelectHour(recommendation.bestHourIndex)}
                className="mt-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors underline underline-offset-4"
              >
                Preview {recommendation.bestTimeLabel} on map
              </button>
            )}
          </div>
        </div>

        {/* Unboxed inline hazard summary (ice, rain/snow, crosswind, sun glare) */}
        {analysis.routeHazards.length > 0 && (
          <div className="py-2.5 border-b border-slate-800/80 text-xs flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-slate-500">Hazards:</span>
            {analysis.routeHazards.map((h, idx) => (
              <React.Fragment key={h.type}>
                {idx > 0 && <span className="text-slate-700">·</span>}
                <span
                  className={
                    h.severity === 'critical'
                      ? 'text-red-400 font-medium'
                      : 'text-amber-400 font-medium'
                  }
                >
                  {h.label}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}

        {/* 12-Hour Fog Risk Interactive Chart */}
        <div className="pt-3.5 pb-3.5 border-b border-slate-800/80">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-300">{t.next12Hours}</span>
            <span className="text-[11px] text-slate-500">{t.clickBarPreview}</span>
          </div>
          <div className="h-[96px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 4, right: 0, left: -28, bottom: 0 }}
                barCategoryGap="22%"
              >
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={{ stroke: '#1E293B' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 50, 100]}
                  tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as (typeof chartData)[number];
                    return (
                      <div className="bg-[#090D12] border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs shadow-xl">
                        <div className="text-slate-200 font-medium">
                          {item.label} {item.hourIndex > 0 ? analysis.timezoneAbbr : ''}
                        </div>
                        <div className="font-mono tabular-nums mt-0.5" style={{ color: item.color }}>
                          Risk {item.score}/100
                        </div>
                        <div className="text-slate-400 font-mono tabular-nums text-[11px]">
                          Min vis {formatVisibility(item.minVisibilityM, units)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="score"
                  radius={[3, 3, 0, 0]}
                  cursor="pointer"
                  onClick={(_data, index) => {
                    if (typeof index === 'number' && chartData[index]) {
                      onSelectHour(chartData[index].hourIndex);
                    }
                  }}
                >
                  {chartData.map((entry) => {
                    const isActive = entry.hourIndex === selectedHourIndex;
                    return (
                      <Cell
                        key={`cell-${entry.hourIndex}`}
                        fill={entry.color}
                        fillOpacity={isActive ? 1 : 0.45}
                        stroke={isActive ? '#F8FAFC' : 'none'}
                        strokeWidth={isActive ? 1.5 : 0}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {analysis.glareWindows.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 tabular-nums">
              <Sun className="w-3 h-3 text-amber-400 shrink-0" />
              <span>Glare:</span>
              {analysis.glareWindows.map((gw, i) => (
                <React.Fragment key={gw.period}>
                  {i > 0 && <span className="text-slate-600">·</span>}
                  <span className={gw.isActiveNow ? 'text-amber-300 font-medium' : ''}>
                    {gw.period === 'sunrise' ? 'Sunrise' : 'Sunset'} {gw.peakLabel}
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {/* Hairline 2x2 Key Corridor Metrics */}
        <div className="grid grid-cols-2 divide-x divide-slate-800/80 pt-3">
          <div className="pr-3 pb-2.5 border-b border-slate-800/80">
            <div className="text-[11px] text-slate-500">{t.lowestVisibility}</div>
            <div className="font-mono tabular-nums text-base font-semibold text-slate-100 mt-0.5">
              {minVisSegment ? formatVisibility(minVisSegment.metrics.visibilityM, units) : '—'}
            </div>
          </div>
          <div className="pl-3 pb-2.5 border-b border-slate-800/80">
            <div className="text-[11px] text-slate-500">{t.routeDistance}</div>
            <div className="font-mono tabular-nums text-base font-semibold text-slate-100 mt-0.5">
              {formatDistance(analysis.totalDistanceKm, units)}
            </div>
          </div>
          <div className="pr-3 pt-2.5">
            <div className="text-[11px] text-slate-500">{t.fogAdjustedEta}</div>
            <div className="font-mono tabular-nums text-base font-semibold text-slate-100 mt-0.5">
              {formatDuration(analysis.fogAdjustedMinutes)}
              {etaDelay > 0 && (
                <span className="text-[11px] font-normal text-amber-400 ml-1">+{etaDelay}m</span>
              )}
            </div>
          </div>
          <div className="pl-3 pt-2.5 min-w-0">
            <div className="text-[11px] text-slate-500">{t.peakFogZone}</div>
            <div
              className="text-sm font-medium text-slate-200 mt-0.5 truncate"
              title={highestRiskSegment?.fromName}
            >
              {highestRiskSegment?.fromName ?? '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Actions */}
      <div className="pt-4 space-y-2">
        <button
          type="button"
          onClick={onOpenAlertModal}
          className="w-full h-10 px-4 rounded-lg bg-slate-100 hover:bg-white text-[#090D12] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          <Bell className="w-4 h-4" />
          <span>{t.saveTripAlert}</span>
        </button>

        <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums pt-0.5">
          <span>
            {analysis.confidenceLevel} confidence
            {savedAlertsCount > 0 ? ` · ${savedAlertsCount} alert${savedAlertsCount === 1 ? '' : 's'}` : ''}
          </span>
          <button
            type="button"
            onClick={onOpenReportHazard}
            className="inline-flex items-center gap-1 text-slate-400 hover:text-amber-300 transition-colors"
          >
            <Flag className="w-3 h-3" />
            <span>{t.reportHazard}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
