export type RiskLevel = 'clear' | 'hazy' | 'dense';
export type UnitSystem = 'metric' | 'imperial';
export type LocaleCode = 'en' | 'es' | 'hi' | 'fr';
export type TransportMode = 'car' | 'motorcycle' | 'walking' | 'truck';

export interface TransportModeProfile {
  id: TransportMode;
  label: string;
  osrmProfile: 'driving' | 'foot';
  baseSpeedFactor: number;
  summary: string;
}

export const TRANSPORT_MODE_PROFILES: Record<TransportMode, TransportModeProfile> = {
  car: {
    id: 'car',
    label: 'Car',
    osrmProfile: 'driving',
    baseSpeedFactor: 1,
    summary: 'Car profile: standard highway visibility & dew-point fog scoring',
  },
  motorcycle: {
    id: 'motorcycle',
    label: 'Motorcycle',
    osrmProfile: 'driving',
    baseSpeedFactor: 0.96,
    summary: 'Motorcycle profile: visor mist, rain grip & crosswinds ≥ 25 km/h',
  },
  walking: {
    id: 'walking',
    label: 'Walking',
    osrmProfile: 'foot',
    baseSpeedFactor: 1,
    summary: 'Walking profile: pedestrian paths, rain/wind chill & crossing visibility',
  },
  truck: {
    id: 'truck',
    label: 'Truck',
    osrmProfile: 'driving',
    baseSpeedFactor: 1.24,
    summary: 'Truck profile: heavy braking margins & high-profile crosswinds ≥ 32 km/h',
  },
};

export type HazardType = 'dense_fog' | 'black_ice' | 'rain_snow' | 'crosswind' | 'sun_glare';

export interface HazardFlag {
  type: HazardType;
  label: string;
  severity: 'warning' | 'critical';
}

export type CommunityReportType = 'fog' | 'ice' | 'rain' | 'closure' | 'accident';

export interface CommunityHazardReport {
  id: string;
  type: CommunityReportType;
  locationName: string;
  lat: number;
  lng: number;
  note: string;
  createdAt: string;
  confirmations: number;
  routeKey: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PlaceOption {
  name: string;
  state?: string;
  lat: number;
  lng: number;
}

export interface PresetRoute {
  id: string;
  label: string;
  highway: string;
  origin: PlaceOption;
  destination: PlaceOption;
  checkpointNames: string[];
  fallbackWaypoints: LatLng[];
  estimatedKm: number;
  estimatedMinutes: number;
}

export interface WeatherMetrics {
  temperatureC: number;
  dewPointC: number;
  humidityPct: number;
  visibilityM: number;
  windSpeedKmh: number;
  windGustKmh: number;
  precipitationMm: number;
  snowfallCm: number;
  elevationM: number;
  weatherCode: number;
  fogRisk: number;
  riskLevel: RiskLevel;
  dewPointSpreadC: number;
  hazards: HazardFlag[];
}

export interface HourlyPointForecast extends WeatherMetrics {
  timeIso: string;
  hourLabel: string;
}

export interface RouteSamplePoint {
  index: number;
  name: string;
  lat: number;
  lng: number;
  distanceKm: number;
  elevationM: number;
  current: WeatherMetrics;
  hourly12h: HourlyPointForecast[];
}

export interface RouteSegment {
  id: string;
  index: number;
  fromName: string;
  toName: string;
  startKm: number;
  endKm: number;
  lengthKm: number;
  elevationM: number;
  positions: LatLng[];
  metrics: WeatherMetrics;
  midpoint: LatLng;
}

export interface HourlyRouteSummary {
  hourIndex: number;
  timeIso: string;
  label: string;
  shortLabel: string;
  avgRisk: number;
  maxRisk: number;
  minVisibilityM: number;
  riskLevel: RiskLevel;
}

export interface DepartureRecommendation {
  bestHourIndex: number;
  bestTimeLabel: string;
  bestRisk: number;
  currentRisk: number;
  reductionPct: number;
  isNowOptimal: boolean;
  headline: string;
  subline: string;
  peakWindowLabel: string;
  peakRisk: number;
}

export interface GlareWindow {
  period: 'sunrise' | 'sunset';
  peakLabel: string;
  rangeLabel: string;
  isActiveNow: boolean;
}

export interface AlternateRouteSummary {
  id: string;
  label: string;
  highwayName: string;
  totalDistanceKm: number;
  durationMinutes: number;
  fogAdjustedMinutes: number;
  overallRisk: number;
  minVisibilityM: number;
  riskLevel: RiskLevel;
  polyline: LatLng[];
  samplePoints: RouteSamplePoint[];
  hourlySummaries: HourlyRouteSummary[];
  hazards: HazardFlag[];
  glareWindows: GlareWindow[];
  source: 'live' | 'fallback-geometry';
}

export interface RouteAnalysis {
  origin: PlaceOption;
  destination: PlaceOption;
  highwayName: string;
  totalDistanceKm: number;
  durationMinutes: number;
  fogAdjustedMinutes: number;
  polyline: LatLng[];
  samplePoints: RouteSamplePoint[];
  hourlySummaries: HourlyRouteSummary[];
  fetchedAtIso: string;
  timezoneAbbr: string;
  glareWindows: GlareWindow[];
  routeHazards: HazardFlag[];
  confidenceLevel: 'High' | 'Moderate';
  confidenceNote: string;
  source: 'live' | 'fallback-geometry';
  alternatives: AlternateRouteSummary[];
  selectedRouteIndex: number;
  transportMode: TransportMode;
  fromCache?: boolean;
}

export interface SavedFogAlert {
  id: string;
  createdAt: string;
  origin: PlaceOption;
  destination: PlaceOption;
  contact: string;
  threshold: 40 | 70;
  preferredDeparture: string;
  timezoneAbbr?: string;
  endpointUrl: string;
  status: 'synced' | 'local';
  httpStatus?: number;
  riskSnapshot: number;
}

export function getRiskLevel(risk: number): RiskLevel {
  if (risk > 70) return 'dense';
  if (risk >= 40) return 'hazy';
  return 'clear';
}

export function getRiskColor(level: RiskLevel): string {
  switch (level) {
    case 'dense':
      return '#EF4444';
    case 'hazy':
      return '#F59E0B';
    case 'clear':
      return '#10B981';
  }
}

export function getRiskLabel(level: RiskLevel): string {
  switch (level) {
    case 'dense':
      return 'Dense Fog';
    case 'hazy':
      return 'Hazy';
    case 'clear':
      return 'Clear';
  }
}

export function formatVisibility(meters: number, units: UnitSystem = 'metric'): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (units === 'imperial') {
    const feet = meters * 3.28084;
    if (feet < 1500) return `${Math.round(feet)} ft`;
    return `${(meters / 1609.34).toFixed(1)} mi`;
  }
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDistance(km: number, units: UnitSystem = 'metric'): string {
  if (!Number.isFinite(km) || km < 0) return '—';
  if (units === 'imperial') {
    return `${(km * 0.621371).toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatTemp(celsius: number, units: UnitSystem = 'metric'): string {
  if (!Number.isFinite(celsius)) return '—';
  if (units === 'imperial') {
    return `${((celsius * 9) / 5 + 32).toFixed(1)}°F`;
  }
  return `${celsius.toFixed(1)}°C`;
}

export function formatTempShort(celsius: number, units: UnitSystem = 'metric'): string {
  if (!Number.isFinite(celsius)) return '—';
  if (units === 'imperial') {
    return `${((celsius * 9) / 5 + 32).toFixed(0)}°`;
  }
  return `${celsius.toFixed(1)}°`;
}

export function formatSpeed(kmh: number, units: UnitSystem = 'metric'): string {
  if (!Number.isFinite(kmh)) return '—';
  if (units === 'imperial') {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function formatElevation(meters: number, units: UnitSystem = 'metric'): string {
  if (!Number.isFinite(meters)) return '—';
  if (units === 'imperial') {
    return `${Math.round(meters * 3.28084)} ft`;
  }
  return `${Math.round(meters)} m`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
