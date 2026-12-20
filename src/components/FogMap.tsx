import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CommunityHazardReport,
  RouteAnalysis,
  RouteSegment,
  UnitSystem,
  formatDistance,
  formatElevation,
  formatTemp,
  formatVisibility,
  getRiskColor,
  getRiskLabel,
} from '../types/fogroute';

type MapStyle = 'dark' | 'satellite' | 'hybrid';

interface FogMapProps {
  analysis: RouteAnalysis;
  segments: RouteSegment[];
  reports: CommunityHazardReport[];
  selectedHourIndex: number;
  selectedSegmentId: string | null;
  units: UnitSystem;
  onSelectSegment: (segmentId: string) => void;
  onSelectAlternative: (index: number) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatAgo(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.round(diffMin / 60)}h ago`;
}

export const FogMap: React.FC<FogMapProps> = ({
  analysis,
  segments,
  reports,
  selectedHourIndex,
  selectedSegmentId,
  units,
  onSelectSegment,
  onSelectAlternative,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const segmentLayersRef = useRef<Map<string, L.Polyline>>(new Map());
  const routeKeyRef = useRef<string>('');
  const [mapStyle, setMapStyle] = useState<MapStyle>('dark');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [21.15, 76.2],
      zoom: 6,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    baseLayerGroupRef.current = L.layerGroup().addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Switch between Dark CartoDB, Esri Satellite, and Hybrid (Satellite + Roads/Labels)
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current;
    if (!baseGroup) return;

    baseGroup.clearLayers();

    if (mapStyle === 'dark') {
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 18,
      }).addTo(baseGroup);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
          maxZoom: 18,
        }
      ).addTo(baseGroup);

      if (mapStyle === 'hybrid') {
        L.tileLayer(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 18, opacity: 0.72 }
        ).addTo(baseGroup);
        L.tileLayer(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 18, opacity: 0.92 }
        ).addTo(baseGroup);
      }
    }
  }, [mapStyle]);

  // Draw alternate routes, active colored segments, checkpoint markers, and hazard pins
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    segmentLayersRef.current.clear();

    // Draw inactive alternate routes behind active corridor for instant visual comparison
    analysis.alternatives.forEach((alt, idx) => {
      if (idx === analysis.selectedRouteIndex) return;
      const altLatLngs: L.LatLngExpression[] = alt.polyline.map((p) => [p.lat, p.lng]);
      const altLine = L.polyline(altLatLngs, {
        color: '#94A3B8',
        weight: 4,
        opacity: 0.42,
        dashArray: '6, 8',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      altLine.bindTooltip(
        `${alt.label}: ${alt.highwayName} · Risk ${alt.overallRisk}/100 · ${formatDistance(alt.totalDistanceKm, units)}`,
        { sticky: true, opacity: 0.94 }
      );
      altLine.on('click', () => onSelectAlternative(idx));
    });

    const fullLatLngs: L.LatLngExpression[] = analysis.polyline.map((p) => [p.lat, p.lng]);
    L.polyline(fullLatLngs, {
      color: '#020617',
      weight: 11,
      opacity: 0.78,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
    }).addTo(group);

    segments.forEach((seg) => {
      const color = getRiskColor(seg.metrics.riskLevel);
      const isSelected = selectedSegmentId === seg.id;
      const latlngs: L.LatLngExpression[] = seg.positions.map((p) => [p.lat, p.lng]);

      L.polyline(latlngs, {
        color,
        weight: isSelected ? 14 : 10,
        opacity: isSelected ? 0.34 : 0.16,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(group);

      const core = L.polyline(latlngs, {
        color,
        weight: isSelected ? 6.5 : 4.5,
        opacity: isSelected ? 1 : 0.94,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);

      const label = getRiskLabel(seg.metrics.riskLevel);
      const hazardHtml =
        seg.metrics.hazards.length > 0
          ? `<div style="margin-top:8px; padding-top:6px; border-top:1px solid rgba(148,163,184,0.16); font-size:11px; color:#FBBF24;">${seg.metrics.hazards.map((h) => escapeHtml(h.label)).join(' · ')}</div>`
          : '';

      const popupHtml = `
        <div style="padding:12px 14px; font-family:Plus Jakarta Sans,system-ui,sans-serif;">
          <div style="font-size:11px; color:#94A3B8; margin-bottom:2px;">
            ${formatDistance(seg.startKm, units)} – ${formatDistance(seg.endKm, units)} · Elev ${formatElevation(seg.elevationM, units)}
          </div>
          <div style="font-size:13px; font-weight:600; color:#F8FAFC; margin-bottom:8px;">
            ${escapeHtml(seg.fromName)} → ${escapeHtml(seg.toName)}
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid rgba(148,163,184,0.16);">
            <span style="font-size:12px; font-weight:600; color:${color};">${label}</span>
            <span style="font-family:JetBrains Mono,monospace; font-size:13px; font-weight:600; color:#F8FAFC;">Risk ${seg.metrics.fogRisk}/100</span>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px 12px; font-size:11px;">
            <div><span style="color:#64748B;">Visibility</span><div style="font-family:JetBrains Mono,monospace; color:#E2E8F0; font-size:12px;">${formatVisibility(seg.metrics.visibilityM, units)}</div></div>
            <div><span style="color:#64748B;">Humidity</span><div style="font-family:JetBrains Mono,monospace; color:#E2E8F0; font-size:12px;">${seg.metrics.humidityPct}%</div></div>
            <div><span style="color:#64748B;">Temp</span><div style="font-family:JetBrains Mono,monospace; color:#E2E8F0; font-size:12px;">${formatTemp(seg.metrics.temperatureC, units)}</div></div>
            <div><span style="color:#64748B;">Dew point</span><div style="font-family:JetBrains Mono,monospace; color:#E2E8F0; font-size:12px;">${formatTemp(seg.metrics.dewPointC, units)}</div></div>
          </div>
          ${hazardHtml}
        </div>
      `;

      core.bindPopup(popupHtml, { className: 'fogroute-popup', offset: [0, -4] });
      core.on('click', () => onSelectSegment(seg.id));
      core.on('mouseover', () => {
        if (selectedSegmentId !== seg.id) core.setStyle({ weight: 6, opacity: 1 });
      });
      core.on('mouseout', () => {
        if (selectedSegmentId !== seg.id) core.setStyle({ weight: 4.5, opacity: 0.94 });
      });

      segmentLayersRef.current.set(seg.id, core);
    });

    // Draw sampled GPS checkpoint markers
    analysis.samplePoints.forEach((pt, idx) => {
      const m =
        selectedHourIndex === 0 ? pt.current : (pt.hourly12h[selectedHourIndex] ?? pt.current);
      const color = getRiskColor(m.riskLevel);
      const isEndpoint = idx === 0 || idx === analysis.samplePoints.length - 1;

      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: isEndpoint ? 7.5 : 4.5,
        fillColor: isEndpoint ? '#F8FAFC' : color,
        color: isEndpoint ? color : '#090D12',
        weight: isEndpoint ? 2.5 : 1.5,
        fillOpacity: 1,
      }).addTo(group);

      marker.bindTooltip(
        `${pt.name} · ${formatVisibility(m.visibilityM, units)} · ${formatElevation(pt.elevationM, units)} · Risk ${m.fogRisk}`,
        { direction: 'top', offset: [0, -8], opacity: 0.94 }
      );
      marker.on('click', () => {
        const seg = segments[Math.min(idx, segments.length - 1)];
        if (seg) onSelectSegment(seg.id);
      });
    });

    // Draw user-submitted live hazard report pins
    reports.forEach((rep) => {
      const pinColor = rep.type === 'closure' || rep.type === 'accident' ? '#EF4444' : '#F59E0B';
      const marker = L.circleMarker([rep.lat, rep.lng], {
        radius: 8,
        fillColor: pinColor,
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.95,
      }).addTo(group);

      marker.bindPopup(
        `<div style="padding:10px 12px; font-family:Plus Jakarta Sans,system-ui,sans-serif;">
          <div style="font-size:11px; color:${pinColor}; font-weight:600; text-transform:capitalize;">Driver Report · ${escapeHtml(rep.type)}</div>
          <div style="font-size:12px; font-weight:600; color:#F8FAFC; margin-top:2px;">${escapeHtml(rep.locationName)}</div>
          <div style="font-size:11px; color:#CBD5E1; margin-top:4px;">${escapeHtml(rep.note)}</div>
          <div style="font-size:10px; color:#64748B; margin-top:6px;">${formatAgo(rep.createdAt)} · ${rep.confirmations} confirmed</div>
        </div>`,
        { className: 'fogroute-popup', offset: [0, -6] }
      );
    });

    const nextRouteKey = `${analysis.origin.lat.toFixed(3)},${analysis.origin.lng.toFixed(3)}-${analysis.destination.lat.toFixed(3)},${analysis.destination.lng.toFixed(3)}-${analysis.selectedRouteIndex}`;
    if (routeKeyRef.current !== nextRouteKey && fullLatLngs.length >= 2) {
      routeKeyRef.current = nextRouteKey;
      const bounds = L.latLngBounds(fullLatLngs);
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 12 });
    }
  }, [analysis, segments, reports, selectedHourIndex, selectedSegmentId, units, onSelectSegment, onSelectAlternative]);

  useEffect(() => {
    if (!selectedSegmentId || !mapRef.current) return;
    const layer = segmentLayersRef.current.get(selectedSegmentId);
    const seg = segments.find((s) => s.id === selectedSegmentId);
    if (layer && seg) {
      layer.openPopup([seg.midpoint.lat, seg.midpoint.lng]);
    }
  }, [selectedSegmentId, segments]);

  const activeTimeLabel =
    selectedHourIndex === 0
      ? `Live · ${analysis.timezoneAbbr}`
      : `Forecast: ${analysis.hourlySummaries[selectedHourIndex]?.label ?? ''} ${analysis.timezoneAbbr}`;

  return (
    <div className="relative w-full h-[440px] lg:h-[540px] rounded-xl overflow-hidden border border-slate-800/90 bg-[#0B1017]">
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Subtle top-left highway identifier overlay */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-[400] bg-[#0B1017]/88 backdrop-blur-md border border-slate-700/60 rounded-lg px-3 py-2 max-w-[290px]">
        <div className="text-xs font-semibold text-slate-100 truncate">
          {analysis.highwayName}
        </div>
        <div className="text-[11px] text-slate-400 tabular-nums flex items-center gap-1.5 mt-0.5">
          <span>{activeTimeLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{analysis.samplePoints.length} stations</span>
          {analysis.fromCache && (
            <>
              <span aria-hidden="true">·</span>
              <span>Cached</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom-left explicit semantic visibility legend */}
      <div className="pointer-events-none absolute bottom-3.5 left-3.5 z-[400] bg-[#0B1017]/88 backdrop-blur-md border border-slate-700/60 rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-1 rounded-full bg-emerald-500 inline-block" aria-hidden="true" />
          <span>Clear &lt;40</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-1 rounded-full bg-amber-500 inline-block" aria-hidden="true" />
          <span>Hazy 40–70</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-1 rounded-full bg-red-500 inline-block" aria-hidden="true" />
          <span>Dense Fog &gt;70</span>
        </div>
      </div>

      {/* Bottom-right map style switcher: Dark / Satellite / Hybrid */}
      <div
        role="group"
        aria-label="Map layer"
        className="absolute bottom-8 right-3.5 z-[400] inline-flex items-center p-1 rounded-lg bg-[#0B1017]/90 backdrop-blur-md border border-slate-700/70 shadow-lg"
      >
        {(
          [
            { id: 'dark', label: 'Dark' },
            { id: 'satellite', label: 'Satellite' },
            { id: 'hybrid', label: 'Hybrid' },
          ] as const
        ).map((option) => {
          const isActive = mapStyle === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setMapStyle(option.id)}
              aria-pressed={isActive}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isActive ? 'bg-slate-100 text-[#090D12]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
