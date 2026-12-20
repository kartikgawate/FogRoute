import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Bike,
  Car,
  Check,
  Footprints,
  Gauge,
  LocateFixed,
  Loader2,
  Navigation,
  Search,
  Share2,
  Truck,
} from 'lucide-react';
import { GLOBAL_CITIES, PRESET_ROUTES } from '../data/indianCities';
import { LOCALE_LABELS, Translations } from '../i18n/translations';
import { LocaleCode, PresetRoute, TransportMode, UnitSystem } from '../types/fogroute';
import { PWAInstallButton } from './PWAInstallButton';

interface RouteCommandBarProps {
  originText: string;
  destinationText: string;
  activePresetId: string | null;
  loading: boolean;
  gpsLoading: boolean;
  units: UnitSystem;
  locale: LocaleCode;
  transportMode: TransportMode;
  t: Translations;
  copiedShare: boolean;
  hasAnalysis: boolean;
  onOriginChange: (value: string) => void;
  onDestinationChange: (value: string) => void;
  onSwap: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onSelectPreset: (preset: PresetRoute) => void;
  onUseGps: () => void;
  onToggleUnits: () => void;
  onChangeLocale: (locale: LocaleCode) => void;
  onChangeTransportMode: (mode: TransportMode) => void;
  onShareRoute: () => void;
  onOpenDriverMode: () => void;
}

export const RouteCommandBar: React.FC<RouteCommandBarProps> = ({
  originText,
  destinationText,
  activePresetId,
  loading,
  gpsLoading,
  units,
  locale,
  transportMode,
  t,
  copiedShare,
  hasAnalysis,
  onOriginChange,
  onDestinationChange,
  onSwap,
  onSubmit,
  onSelectPreset,
  onUseGps,
  onToggleUnits,
  onChangeLocale,
  onChangeTransportMode,
  onShareRoute,
  onOpenDriverMode,
}) => {
  const modeOptions: Array<{ id: TransportMode; label: string; Icon: React.FC<{ className?: string }> }> = [
    { id: 'car', label: t.modeCar, Icon: Car },
    { id: 'motorcycle', label: t.modeMotorcycle, Icon: Bike },
    { id: 'walking', label: t.modeWalking, Icon: Footprints },
    { id: 'truck', label: t.modeTruck, Icon: Truck },
  ];
  const [focusedField, setFocusedField] = useState<'origin' | 'dest' | null>(null);

  return (
    <header className="border-b border-slate-800/80 bg-[#0B1017]/95 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Primary Row: Brand · Origin/Destination Search · GPS Action */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 py-3">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center justify-between lg:justify-start gap-4 shrink-0">
            <a
              href="#top"
              className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  d="M3 16.5L9 7.5L13.5 13.5L17 9L21 16.5"
                  stroke="#94A3B8"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M4 19.5H20" stroke="#10B981" strokeWidth="1.75" strokeLinecap="round" />
                <path d="M7 13H12.5" stroke="#F59E0B" strokeWidth="1.75" strokeLinecap="round" />
                <path d="M14 10H19" stroke="#EF4444" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
              <span>FogRoute</span>
            </a>

            {/* Mobile GPS Button */}
            <button
              type="button"
              onClick={onUseGps}
              disabled={gpsLoading || loading}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131B25] hover:bg-[#1A2432] border border-slate-700/70 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{t.useGps}</span>
            </button>
          </div>

          {/* Zone 2: Origin & Destination Route Form */}
          <form
            onSubmit={onSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 lg:max-w-[660px]"
          >
            <div className="relative flex-1 min-w-0">
              <Navigation className="w-3.5 h-3.5 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                list="fogroute-global-cities"
                value={originText}
                onChange={(e) => onOriginChange(e.target.value)}
                onFocus={() => setFocusedField('origin')}
                onBlur={() => setFocusedField(null)}
                placeholder={t.originPlaceholder}
                aria-label="Origin"
                className={`w-full h-9 pl-9 pr-3 text-sm bg-[#0F151D] text-slate-100 placeholder:text-slate-500 rounded-lg border transition-colors focus:outline-none ${
                  focusedField === 'origin'
                    ? 'border-sky-400/70 ring-1 ring-sky-400/30'
                    : 'border-slate-700/70 hover:border-slate-600'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={onSwap}
              title="Swap origin and destination"
              aria-label="Swap origin and destination"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700/70 bg-[#0F151D] text-slate-400 hover:text-slate-100 hover:border-slate-500 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                list="fogroute-global-cities"
                value={destinationText}
                onChange={(e) => onDestinationChange(e.target.value)}
                onFocus={() => setFocusedField('dest')}
                onBlur={() => setFocusedField(null)}
                placeholder={t.destPlaceholder}
                aria-label="Destination"
                className={`w-full h-9 pl-9 pr-3 text-sm bg-[#0F151D] text-slate-100 placeholder:text-slate-500 rounded-lg border transition-colors focus:outline-none ${
                  focusedField === 'dest'
                    ? 'border-sky-400/70 ring-1 ring-sky-400/30'
                    : 'border-slate-700/70 hover:border-slate-600'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={loading || !originText.trim() || !destinationText.trim()}
              className="h-9 px-4 text-xs font-semibold text-[#090D12] bg-slate-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t.analyzing}</span>
                </>
              ) : (
                <span>{t.checkVisibility}</span>
              )}
            </button>
          </form>

          {/* Zone 3: Desktop Use My GPS */}
          <div className="hidden lg:flex items-center shrink-0">
            <button
              type="button"
              onClick={onUseGps}
              disabled={gpsLoading || loading}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium text-slate-200 bg-[#131B25] hover:bg-[#1A2432] border border-slate-700/70 hover:border-slate-600 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{t.useGps}</span>
            </button>
          </div>
        </div>

        {/* Secondary bar: Transport Mode switcher + Featured corridors + utility controls */}
        <div className="flex flex-col gap-2 pb-2.5">
          <div className="flex items-center justify-between gap-3 overflow-x-auto">
            {/* Transport mode segmented selector */}
            <div
              role="group"
              aria-label="Transportation mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#090D12] border border-slate-800 shrink-0"
            >
              {modeOptions.map(({ id, label, Icon }) => {
                const isActive = transportMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTransportMode(id)}
                    aria-pressed={isActive}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      isActive
                        ? 'bg-slate-100 text-[#090D12]'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Right utility controls */}
            <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleUnits}
              title="Toggle metric / imperial units"
              className="h-8 px-2.5 text-xs font-mono font-medium rounded-lg border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
            >
              {units === 'metric' ? 'km · °C' : 'mi · °F'}
            </button>

            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => onChangeLocale(e.target.value as LocaleCode)}
              className="h-8 px-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#0F151D] text-slate-300 hover:border-slate-600 focus:outline-none focus:border-sky-400/70"
            >
              {LOCALE_LABELS.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>

            {hasAnalysis && (
              <>
                <button
                  type="button"
                  onClick={onShareRoute}
                  className="h-8 inline-flex items-center gap-1.5 px-2.5 text-xs font-medium rounded-lg border border-slate-800 bg-[#0F151D] text-slate-300 hover:text-white hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedShare ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span className="hidden sm:inline">
                    {copiedShare ? t.copiedLink : t.shareRoute}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDriverMode}
                  className="h-8 inline-flex items-center gap-1.5 px-2.5 text-xs font-medium rounded-lg border border-slate-700/80 bg-[#131B25] text-slate-200 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Gauge className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">{t.driverMode}</span>
                </button>
              </>
            )}

            <PWAInstallButton label={t.installApp} />
            </div>
          </div>

          {/* Featured global corridors row */}
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 mr-1 hidden sm:inline">
              {t.featuredCorridors}
            </span>
            {PRESET_ROUTES.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  disabled={loading}
                  className={`px-3 py-1 text-xs font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isActive
                      ? 'bg-slate-100/12 text-slate-100 border-slate-400/50'
                      : 'bg-[#0F151D] text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <datalist id="fogroute-global-cities">
        {GLOBAL_CITIES.map((city) => (
          <option key={city.name} value={city.name} />
        ))}
      </datalist>
    </header>
  );
};
