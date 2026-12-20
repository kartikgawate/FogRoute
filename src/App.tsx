/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, ThumbsUp, Trash2 } from 'lucide-react';
import { DriverModeOverlay } from './components/DriverModeOverlay';
import { FogMap } from './components/FogMap';
import { HeroRecommendationCard } from './components/HeroRecommendationCard';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReportHazardModal } from './components/ReportHazardModal';
import { RouteCommandBar } from './components/RouteCommandBar';
import { SafetyInfoModal } from './components/SafetyInfoModal';
import { SaveAlertModal } from './components/SaveAlertModal';
import { SegmentBreakdownTable } from './components/SegmentBreakdownTable';
import { PRESET_ROUTES } from './data/indianCities';
import { TRANSLATIONS } from './i18n/translations';
import {
  analyzeRoute,
  buildRouteSegments,
  computeBestDeparture,
  geocodePlace,
  getRouteKey,
  getRouteOverallRisk,
  loadCachedLastAnalysis,
  reverseGeocode,
  selectRouteAlternative,
} from './services/fogEngine';
import {
  CommunityHazardReport,
  LocaleCode,
  PlaceOption,
  PresetRoute,
  RouteAnalysis,
  SavedFogAlert,
  TransportMode,
  UnitSystem,
} from './types/fogroute';

const ALERTS_STORAGE_KEY = 'fogroute_saved_alerts_v1';
const REPORTS_STORAGE_KEY = 'fogroute_hazard_reports_v1';
const UNITS_STORAGE_KEY = 'fogroute_units_v1';
const LOCALE_STORAGE_KEY = 'fogroute_locale_v1';
const MODE_STORAGE_KEY = 'fogroute_transport_mode_v1';

function loadJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getInitialUnits(): UnitSystem {
  try {
    const param = new URLSearchParams(window.location.search).get('units');
    if (param === 'imperial' || param === 'metric') return param;
    const saved = localStorage.getItem(UNITS_STORAGE_KEY);
    if (saved === 'imperial' || saved === 'metric') return saved;
  } catch {
    // Fallback below
  }
  return 'metric';
}

function getInitialLocale(): LocaleCode {
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'en' || param === 'es' || param === 'hi' || param === 'fr') return param;
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'es' || saved === 'hi' || saved === 'fr') return saved;
  } catch {
    // Fallback below
  }
  return 'en';
}

function isValidMode(val: string | null): val is TransportMode {
  return val === 'car' || val === 'motorcycle' || val === 'walking' || val === 'truck';
}

function getInitialTransportMode(): TransportMode {
  try {
    const param = new URLSearchParams(window.location.search).get('mode');
    if (isValidMode(param)) return param;
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (isValidMode(saved)) return saved;
  } catch {
    // Fallback below
  }
  return 'car';
}

export default function App() {
  const defaultPreset = PRESET_ROUTES[1]; // Delhi -> Agra (Yamuna Expressway)

  const [originText, setOriginText] = useState(defaultPreset.origin.name);
  const [destinationText, setDestinationText] = useState(defaultPreset.destination.name);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);

  const [analysis, setAnalysis] = useState<RouteAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [units, setUnits] = useState<UnitSystem>(() => getInitialUnits());
  const [locale, setLocale] = useState<LocaleCode>(() => getInitialLocale());
  const [transportMode, setTransportMode] = useState<TransportMode>(() => getInitialTransportMode());
  const t = TRANSLATIONS[locale];

  const [selectedHourIndex, setSelectedHourIndex] = useState(0);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [driverModeOpen, setDriverModeOpen] = useState(false);
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);

  const [savedAlerts, setSavedAlerts] = useState<SavedFogAlert[]>(() =>
    loadJsonArray<SavedFogAlert>(ALERTS_STORAGE_KEY)
  );
  const [reports, setReports] = useState<CommunityHazardReport[]>(() =>
    loadJsonArray<CommunityHazardReport>(REPORTS_STORAGE_KEY)
  );

  const runAnalysis = useCallback(
    async (
      origin: PlaceOption,
      destination: PlaceOption,
      presetId: string | null,
      modeOverride?: TransportMode,
      forceRefresh = false
    ) => {
      const modeToUse = modeOverride ?? transportMode;
      setLoading(true);
      setError(null);
      setSelectedSegmentId(null);
      setSelectedHourIndex(0);
      setActivePresetId(presetId);

      try {
        const result = await analyzeRoute(origin, destination, modeToUse, forceRefresh);
        setAnalysis(result);
        setOriginText(origin.name);
        setDestinationText(destination.name);
      } catch (err) {
        const cached = loadCachedLastAnalysis();
        if (cached) {
          setAnalysis(cached);
          setError('Live weather unreachable right now. Showing last cached route forecast.');
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch live Open-Meteo visibility data. Please try again.'
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [transportMode]
  );

  // Startup: honor shared URL query parameters (?origin=...&dest=...&mode=...) or load default corridor
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qOrigin = params.get('origin');
    const qDest = params.get('dest');
    const qMode = params.get('mode');
    const initialMode: TransportMode = isValidMode(qMode) ? qMode : getInitialTransportMode();

    if (qOrigin && qDest) {
      void (async () => {
        const [orig, dest] = await Promise.all([geocodePlace(qOrigin), geocodePlace(qDest)]);
        if (orig && dest) {
          await runAnalysis(orig, dest, null, initialMode);
        } else {
          await runAnalysis(
            defaultPreset.origin,
            defaultPreset.destination,
            defaultPreset.id,
            initialMode
          );
        }
      })();
      return;
    }

    void runAnalysis(defaultPreset.origin, defaultPreset.destination, defaultPreset.id, initialMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultPreset]);

  const handleToggleUnits = () => {
    setUnits((prev) => {
      const next: UnitSystem = prev === 'metric' ? 'imperial' : 'metric';
      try {
        localStorage.setItem(UNITS_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleChangeLocale = (next: LocaleCode) => {
    setLocale(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  };

  const handleChangeTransportMode = (next: TransportMode) => {
    if (next === transportMode) return;
    setTransportMode(next);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
    if (analysis) {
      void runAnalysis(analysis.origin, analysis.destination, activePresetId, next);
    }
  };

  const handleShareRoute = async () => {
    if (!analysis) return;
    const url = new URL(window.location.href);
    url.searchParams.set('origin', analysis.origin.name);
    url.searchParams.set('dest', analysis.destination.name);
    url.searchParams.set('mode', transportMode);
    url.searchParams.set('units', units);
    url.searchParams.set('lang', locale);
    const shareString = url.toString();

    window.history.replaceState({}, '', shareString);

    try {
      await navigator.clipboard.writeText(shareString);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    }
  };

  const handleSelectPreset = useCallback(
    (preset: PresetRoute) => {
      void runAnalysis(preset.origin, preset.destination, preset.id);
    },
    [runAnalysis]
  );

  const handleSelectAlternative = useCallback((index: number) => {
    setAnalysis((prev) => (prev ? selectRouteAlternative(prev, index) : prev));
    setSelectedSegmentId(null);
    setSelectedHourIndex(0);
  }, []);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const [origin, destination] = await Promise.all([
      geocodePlace(originText),
      geocodePlace(destinationText),
    ]);

    if (!origin) {
      setError(`Could not locate origin "${originText}". Try a city name, town, or lat,lng coordinates.`);
      return;
    }
    if (!destination) {
      setError(
        `Could not locate destination "${destinationText}". Try a city name, town, or lat,lng coordinates.`
      );
      return;
    }

    const matchingPreset = PRESET_ROUTES.find(
      (p) =>
        p.origin.name.toLowerCase() === origin.name.toLowerCase() &&
        p.destination.name.toLowerCase() === destination.name.toLowerCase()
    );

    await runAnalysis(origin, destination, matchingPreset?.id ?? null);
  };

  const handleSwap = () => {
    const prevOrigin = originText;
    const prevDest = destinationText;
    setOriginText(prevDest);
    setDestinationText(prevOrigin);
    setActivePresetId(null);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }

    setGpsLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const origin = await reverseGeocode(latitude, longitude);
          const dest = (await geocodePlace(destinationText)) ?? defaultPreset.destination;
          await runAnalysis(origin, dest, null);
        } finally {
          setGpsLoading(false);
        }
      },
      (geoErr) => {
        setGpsLoading(false);
        setError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission denied. Allow GPS access or enter an origin city.'
            : 'Unable to determine your GPS location right now.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSaveAlert = (alert: SavedFogAlert) => {
    setSavedAlerts((prev) => {
      const next = [alert, ...prev];
      try {
        localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleDeleteAlert = (id: string) => {
    setSavedAlerts((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleAddReport = (report: CommunityHazardReport) => {
    setReports((prev) => {
      const next = [report, ...prev];
      try {
        localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleConfirmReport = (id: string) => {
    setReports((prev) => {
      const next = prev.map((r) =>
        r.id === id ? { ...r, confirmations: r.confirmations + 1 } : r
      );
      try {
        localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleDeleteReport = (id: string) => {
    setReports((prev) => {
      const next = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const currentRouteKey = useMemo(
    () => (analysis ? getRouteKey(analysis.origin, analysis.destination) : ''),
    [analysis]
  );

  const activeRouteReports = useMemo(
    () => reports.filter((r) => r.routeKey === currentRouteKey),
    [reports, currentRouteKey]
  );

  const segments = useMemo(
    () => (analysis ? buildRouteSegments(analysis, selectedHourIndex) : []),
    [analysis, selectedHourIndex]
  );

  const overallRisk = useMemo(
    () => (analysis ? getRouteOverallRisk(analysis, selectedHourIndex) : 0),
    [analysis, selectedHourIndex]
  );

  const recommendation = useMemo(
    () => (analysis ? computeBestDeparture(analysis) : null),
    [analysis]
  );

  const activeTimeLabel = useMemo(() => {
    if (!analysis || selectedHourIndex === 0) return 'Live Open-Meteo data';
    return `Forecast for ${analysis.hourlySummaries[selectedHourIndex]?.label ?? ''} ${analysis.timezoneAbbr}`;
  }, [analysis, selectedHourIndex]);

  const lastUpdatedText = useMemo(() => {
    if (!analysis) return '';
    return new Date(analysis.fetchedAtIso).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  }, [analysis]);

  return (
    <div id="top" className="min-h-screen bg-[#090D12] text-slate-100 flex flex-col">
      <RouteCommandBar
        originText={originText}
        destinationText={destinationText}
        activePresetId={activePresetId}
        loading={loading}
        gpsLoading={gpsLoading}
        units={units}
        locale={locale}
        transportMode={transportMode}
        t={t}
        copiedShare={copiedShare}
        hasAnalysis={Boolean(analysis)}
        onOriginChange={(val) => {
          setOriginText(val);
          setActivePresetId(null);
        }}
        onDestinationChange={(val) => {
          setDestinationText(val);
          setActivePresetId(null);
        }}
        onSwap={handleSwap}
        onSubmit={handleSearchSubmit}
        onSelectPreset={handleSelectPreset}
        onUseGps={handleUseGps}
        onToggleUnits={handleToggleUnits}
        onChangeLocale={handleChangeLocale}
        onChangeTransportMode={handleChangeTransportMode}
        onShareRoute={() => void handleShareRoute()}
        onOpenDriverMode={() => setDriverModeOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span className="truncate">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-medium text-red-300 hover:text-white whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && !analysis && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 h-[440px] lg:h-[540px] rounded-xl border border-slate-800/80 bg-[#0F151D] animate-pulse" />
            <div className="lg:col-span-4 h-[540px] rounded-xl border border-slate-800/80 bg-[#0F151D] animate-pulse" />
          </div>
        )}

        {analysis && recommendation && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-8 relative">
                <FogMap
                  analysis={analysis}
                  segments={segments}
                  reports={activeRouteReports}
                  selectedHourIndex={selectedHourIndex}
                  selectedSegmentId={selectedSegmentId}
                  units={units}
                  onSelectSegment={setSelectedSegmentId}
                  onSelectAlternative={handleSelectAlternative}
                />
                {loading && (
                  <div className="absolute inset-0 z-[500] rounded-xl bg-[#090D12]/55 backdrop-blur-[2px] flex items-center justify-center">
                    <div className="flex items-center gap-2.5 px-4 py-2 rounded-lg border border-slate-700 bg-[#0F151D] text-xs font-medium text-slate-200">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400" />
                      <span>Fetching live route weather…</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-4">
                <HeroRecommendationCard
                  analysis={analysis}
                  segments={segments}
                  overallRisk={overallRisk}
                  recommendation={recommendation}
                  selectedHourIndex={selectedHourIndex}
                  savedAlertsCount={savedAlerts.length}
                  units={units}
                  t={t}
                  onSelectHour={setSelectedHourIndex}
                  onSelectAlternative={handleSelectAlternative}
                  onOpenAlertModal={() => setAlertModalOpen(true)}
                  onOpenReportHazard={() => setReportModalOpen(true)}
                />
              </div>
            </div>

            <SegmentBreakdownTable
              segments={segments}
              selectedSegmentId={selectedSegmentId}
              activeTimeLabel={activeTimeLabel}
              units={units}
              t={t}
              onSelectSegment={setSelectedSegmentId}
            />

            {/* Community Hazard Reports for the active corridor */}
            {activeRouteReports.length > 0 && (
              <section
                aria-label="Driver hazard reports"
                className="rounded-xl border border-slate-800/90 bg-[#0F151D] overflow-hidden"
              >
                <div className="px-5 py-3 border-b border-slate-800/80 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100">Driver Hazard Reports</h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {activeRouteReports.length} active
                  </span>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {activeRouteReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold capitalize ${
                              rep.type === 'closure' || rep.type === 'accident'
                                ? 'text-red-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {rep.type}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-100 font-medium">{rep.locationName}</span>
                        </div>
                        <p className="text-slate-400 mt-0.5">{rep.note}</p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleConfirmReport(rep.id)}
                          className="inline-flex items-center gap-1 text-slate-300 hover:text-emerald-400 transition-colors tabular-nums"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span>{rep.confirmations}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReport(rep.id)}
                          aria-label="Remove hazard report"
                          className="text-slate-500 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Saved Trip Alerts */}
            {savedAlerts.length > 0 && (
              <section
                aria-label="Saved fog alerts"
                className="rounded-xl border border-slate-800/90 bg-[#0F151D] overflow-hidden"
              >
                <div className="px-5 py-3 border-b border-slate-800/80 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100">{t.savedAlerts}</h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {savedAlerts.length} saved
                  </span>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {savedAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => void runAnalysis(alert.origin, alert.destination, null)}
                          className="text-sm font-medium text-slate-100 hover:text-sky-400 transition-colors"
                        >
                          {alert.origin.name} → {alert.destination.name}
                        </button>
                        <div className="text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>{alert.contact}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Dep {alert.preferredDeparture} {alert.timezoneAbbr ?? 'local'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Trigger &ge; {alert.threshold}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              alert.status === 'synced' ? 'text-emerald-400' : 'text-slate-400'
                            }
                          >
                            {alert.status === 'synced'
                              ? `POST synced (${alert.httpStatus})`
                              : 'Saved locally'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(alert.id)}
                        aria-label={`Remove alert for ${alert.origin.name} to ${alert.destination.name}`}
                        className="inline-flex items-center gap-1 self-start sm:self-center text-slate-500 hover:text-red-400 transition-colors px-2 py-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-800/70 py-4 mt-4">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>FogRoute · Global Highway Visibility Intelligence</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setSafetyModalOpen(true)}
              className="text-slate-400 hover:text-slate-200 transition-colors underline underline-offset-4"
            >
              {t.safetyInfo}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>Open-Meteo · OSRM</span>
            <span aria-hidden="true">·</span>
            <span>CARTO &amp; Esri</span>
            {analysis && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() =>
                    void runAnalysis(
                      analysis.origin,
                      analysis.destination,
                      activePresetId,
                      transportMode,
                      true
                    )
                  }
                  disabled={loading}
                  className="text-slate-400 hover:text-slate-200 transition-colors inline-flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  <span>Updated {lastUpdatedText}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {analysis && recommendation && (
        <>
          <SaveAlertModal
            open={alertModalOpen}
            analysis={analysis}
            overallRisk={overallRisk}
            recommendation={recommendation}
            onClose={() => setAlertModalOpen(false)}
            onSaved={handleSaveAlert}
          />
          <ReportHazardModal
            open={reportModalOpen}
            analysis={analysis}
            routeKey={currentRouteKey}
            onClose={() => setReportModalOpen(false)}
            onSubmitReport={handleAddReport}
          />
          <DriverModeOverlay
            open={driverModeOpen}
            analysis={analysis}
            segments={segments}
            overallRisk={overallRisk}
            recommendation={recommendation}
            units={units}
            t={t}
            onClose={() => setDriverModeOpen(false)}
          />
        </>
      )}

      <SafetyInfoModal open={safetyModalOpen} onClose={() => setSafetyModalOpen(false)} />
    </div>
  );
}
