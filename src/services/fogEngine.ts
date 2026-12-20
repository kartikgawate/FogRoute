import { GLOBAL_CITIES, PRESET_ROUTES } from '../data/indianCities';
import {
  AlternateRouteSummary,
  DepartureRecommendation,
  GlareWindow,
  HazardFlag,
  HourlyPointForecast,
  HourlyRouteSummary,
  LatLng,
  PlaceOption,
  PresetRoute,
  RouteAnalysis,
  RouteSamplePoint,
  RouteSegment,
  TRANSPORT_MODE_PROFILES,
  TransportMode,
  WeatherMetrics,
  getRiskLevel,
} from '../types/fogroute';

const EARTH_RADIUS_KM = 6371;
const SAMPLE_POINT_COUNT = 7;
const ROUTE_CACHE_TTL_MS = 5 * 60 * 1000;
const LAST_ANALYSIS_STORAGE_KEY = 'fogroute_last_analysis_v1';

interface CachedEntry {
  timestamp: number;
  data: RouteAnalysis;
}

const memoryCache = new Map<string, CachedEntry>();

export function getRouteKey(origin: PlaceOption, destination: PlaceOption): string {
  return `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}->${destination.lat.toFixed(3)},${destination.lng.toFixed(3)}`;
}

export function loadCachedLastAnalysis(): RouteAnalysis | null {
  try {
    const raw = localStorage.getItem(LAST_ANALYSIS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RouteAnalysis;
    if (parsed && Array.isArray(parsed.polyline) && parsed.polyline.length >= 2) {
      return { ...parsed, transportMode: parsed.transportMode ?? 'car', fromCache: true };
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

function saveLastAnalysis(data: RouteAnalysis) {
  try {
    localStorage.setItem(LAST_ANALYSIS_STORAGE_KEY, JSON.stringify({ ...data, fromCache: false }));
  } catch {
    // Ignore quota limits
  }
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function cumulativeDistances(points: LatLng[]): number[] {
  const dist: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    dist.push(dist[i - 1] + haversineKm(points[i - 1], points[i]));
  }
  return dist;
}

function interpolateAlongPolyline(points: LatLng[], targetKm: number, cumDist: number[]): LatLng {
  if (targetKm <= 0) return points[0];
  const last = cumDist.length - 1;
  if (targetKm >= cumDist[last]) return points[last];

  for (let i = 1; i <= last; i++) {
    if (cumDist[i] >= targetKm) {
      const segLen = cumDist[i] - cumDist[i - 1];
      const t = segLen > 0 ? (targetKm - cumDist[i - 1]) / segLen : 0;
      return {
        lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * t,
        lng: points[i - 1].lng + (points[i].lng - points[i - 1].lng) * t,
      };
    }
  }
  return points[last];
}

function buildFallbackPolyline(origin: PlaceOption, destination: PlaceOption, steps = 28): LatLng[] {
  const pts: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({
      lat: origin.lat + (destination.lat - origin.lat) * t,
      lng: origin.lng + (destination.lng - origin.lng) * t,
    });
  }
  return pts;
}

function findMatchingPreset(origin: PlaceOption, destination: PlaceOption): PresetRoute | undefined {
  return PRESET_ROUTES.find(
    (p) =>
      p.origin.name.toLowerCase() === origin.name.toLowerCase() &&
      p.destination.name.toLowerCase() === destination.name.toLowerCase()
  );
}

export async function geocodePlace(query: string): Promise<PlaceOption | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const coordMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (coordMatch) {
    return {
      name: 'GPS Location',
      lat: parseFloat(coordMatch[1]),
      lng: parseFloat(coordMatch[2]),
    };
  }

  const lower = trimmed.toLowerCase();
  const exact = GLOBAL_CITIES.find((c) => c.name.toLowerCase() === lower);
  if (exact) return exact;

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const hit = data[0];
        const parts = String(hit.display_name || trimmed).split(',').map((s) => s.trim());
        const shortName = parts[0] || trimmed;
        const country = hit.address?.country ? String(hit.address.country) : undefined;
        const state = hit.address?.state ? String(hit.address.state) : undefined;
        return {
          name: shortName,
          state: [state, country].filter(Boolean).join(', ') || undefined,
          lat: parseFloat(hit.lat),
          lng: parseFloat(hit.lon),
        };
      }
    }
  } catch {
    // Fallback to fuzzy global city lookup below
  }

  const fuzzy = GLOBAL_CITIES.find((c) => c.name.toLowerCase().includes(lower));
  return fuzzy ?? null;
}

export async function reverseGeocode(lat: number, lng: number): Promise<PlaceOption> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const city = addr.city || addr.town || addr.suburb || addr.county || addr.state_district;
      if (city) {
        return {
          name: String(city),
          state: [addr.state, addr.country].filter(Boolean).join(', ') || undefined,
          lat,
          lng,
        };
      }
    }
  } catch {
    // Use coordinate label fallback
  }

  return {
    name: `GPS (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
    lat,
    lng,
  };
}

function detectPointHazards(
  input: {
    fogRisk: number;
    visibilityM: number;
    temperatureC: number;
    dewPointC: number;
    humidityPct: number;
    windGustKmh: number;
    precipitationMm: number;
    snowfallCm: number;
  },
  mode: TransportMode
): HazardFlag[] {
  const flags: HazardFlag[] = [];

  if (mode === 'walking') {
    if (input.visibilityM < 250) {
      flags.push({ type: 'dense_fog', label: 'Low crossing visibility', severity: 'warning' });
    }
    if (input.temperatureC <= 1 && (input.precipitationMm > 0 || input.snowfallCm > 0)) {
      flags.push({ type: 'black_ice', label: 'Slippery walkways', severity: 'warning' });
    }
    if (input.snowfallCm >= 0.2 || input.precipitationMm >= 0.6) {
      flags.push({
        type: 'rain_snow',
        label: input.snowfallCm >= 0.2 ? 'Snow exposure' : 'Rain exposure',
        severity: input.precipitationMm >= 3 ? 'critical' : 'warning',
      });
    }
    if (input.windGustKmh >= 45) {
      flags.push({ type: 'crosswind', label: 'Strong gusts', severity: 'warning' });
    }
    return flags;
  }

  // Motor vehicles: Car, Motorcycle, Truck
  const fogVisThreshold = mode === 'truck' ? 800 : mode === 'motorcycle' ? 700 : 500;
  if (input.fogRisk > 70 || input.visibilityM < fogVisThreshold) {
    flags.push({
      type: 'dense_fog',
      label: mode === 'truck' ? 'Long braking fog' : mode === 'motorcycle' ? 'Visor mist / dense fog' : 'Dense fog',
      severity: 'critical',
    });
  }

  if (
    input.temperatureC <= 2 &&
    (input.precipitationMm > 0 || input.snowfallCm > 0 || input.humidityPct >= 82 || input.temperatureC - input.dewPointC <= 2)
  ) {
    flags.push({
      type: 'black_ice',
      label:
        mode === 'motorcycle'
          ? 'Severe slip / ice risk'
          : input.temperatureC <= 0
            ? 'Black ice likely'
            : 'Ice watch',
      severity: mode === 'motorcycle' || input.temperatureC <= 0 ? 'critical' : 'warning',
    });
  }

  const rainThreshold = mode === 'motorcycle' ? 0.5 : 1.5;
  if (input.snowfallCm >= 0.2 || input.precipitationMm >= rainThreshold) {
    flags.push({
      type: 'rain_snow',
      label:
        input.snowfallCm >= 0.2
          ? 'Snowfall'
          : mode === 'motorcycle'
            ? 'Wet road / low grip'
            : 'Heavy rain',
      severity:
        input.snowfallCm >= 0.8 ||
        input.precipitationMm >= (mode === 'motorcycle' ? 2.5 : 5)
          ? 'critical'
          : 'warning',
    });
  }

  const windWarn = mode === 'motorcycle' ? 25 : mode === 'truck' ? 32 : 40;
  const windCrit = mode === 'motorcycle' ? 40 : mode === 'truck' ? 48 : 60;
  if (input.windGustKmh >= windWarn) {
    flags.push({
      type: 'crosswind',
      label: mode === 'truck' ? 'High-profile crosswind' : 'Strong crosswind',
      severity: input.windGustKmh >= windCrit ? 'critical' : 'warning',
    });
  }

  return flags;
}

/**
 * Computes a 0-100 Fog Risk Score grounded in Open-Meteo atmospheric metrics:
 * visibility (dominant), dew-point depression (condensation proximity),
 * relative humidity, wind stillness, and WMO fog codes (45, 48).
 */
export function computeFogRisk(
  input: {
    visibilityM: number;
    temperatureC: number;
    dewPointC: number;
    humidityPct: number;
    windSpeedKmh: number;
    windGustKmh?: number;
    precipitationMm?: number;
    snowfallCm?: number;
    elevationM?: number;
    weatherCode: number;
  },
  mode: TransportMode = 'car'
): WeatherMetrics {
  const visibilityM = Math.max(0, Number.isFinite(input.visibilityM) ? input.visibilityM : 10000);
  const temperatureC = Number.isFinite(input.temperatureC) ? input.temperatureC : 20;
  const dewPointC = Number.isFinite(input.dewPointC) ? input.dewPointC : 12;
  const humidityPct = Math.max(0, Math.min(100, Number.isFinite(input.humidityPct) ? input.humidityPct : 60));
  const windSpeedKmh = Math.max(0, Number.isFinite(input.windSpeedKmh) ? input.windSpeedKmh : 8);
  const windGustKmh = Math.max(windSpeedKmh, Number.isFinite(input.windGustKmh ?? NaN) ? (input.windGustKmh as number) : windSpeedKmh);
  const precipitationMm = Math.max(0, Number.isFinite(input.precipitationMm ?? NaN) ? (input.precipitationMm as number) : 0);
  const snowfallCm = Math.max(0, Number.isFinite(input.snowfallCm ?? NaN) ? (input.snowfallCm as number) : 0);
  const elevationM = Number.isFinite(input.elevationM ?? NaN) ? (input.elevationM as number) : 0;
  const weatherCode = Number.isFinite(input.weatherCode) ? input.weatherCode : 0;

  const spread = Math.max(0, temperatureC - dewPointC);

  // 1. Visibility component (0-55 pts)
  let visScore = 0;
  if (visibilityM < 200) visScore = 55;
  else if (visibilityM < 500) visScore = 44 + ((500 - visibilityM) / 300) * 11;
  else if (visibilityM < 1000) visScore = 32 + ((1000 - visibilityM) / 500) * 12;
  else if (visibilityM < 2500) visScore = 18 + ((2500 - visibilityM) / 1500) * 14;
  else if (visibilityM < 5000) visScore = 9 + ((5000 - visibilityM) / 2500) * 9;
  else if (visibilityM < 10000) visScore = 2 + ((10000 - visibilityM) / 5000) * 7;
  else visScore = 1;

  // 2. Dew-point spread component (0-30 pts)
  let spreadScore = 0;
  if (spread <= 0.8) spreadScore = 30;
  else if (spread <= 2.0) spreadScore = 22 + ((2.0 - spread) / 1.2) * 8;
  else if (spread <= 4.0) spreadScore = 10 + ((4.0 - spread) / 2.0) * 12;
  else if (spread <= 7.0) spreadScore = 3 + ((7.0 - spread) / 3.0) * 7;
  else spreadScore = Math.max(0, 3 - (spread - 7) * 0.4);

  // 3. Relative humidity & calm radiation-fog bonus (0-15 pts)
  let envScore = 0;
  if (humidityPct >= 92) envScore += 8;
  else if (humidityPct >= 82) envScore += 5;
  else if (humidityPct >= 70) envScore += 2.5;

  if (humidityPct >= 75 && windSpeedKmh <= 8) envScore += 4;
  else if (humidityPct >= 70 && windSpeedKmh <= 14) envScore += 2;

  // WMO fog codes: 45 (Fog), 48 (Depositing rime fog)
  if (weatherCode === 45 || weatherCode === 48) envScore += 18;
  else if (weatherCode === 51 || weatherCode === 53 || weatherCode === 55) envScore += 6;

  // 4. Transport-mode sensitivity adjustment
  let raw = visScore + spreadScore + envScore;
  if (mode === 'motorcycle') {
    // Open visor mist, rain grip loss, and gust instability increase exposure
    if (humidityPct >= 78 && spread <= 3) raw += 8;
    if (precipitationMm >= 0.5 || snowfallCm >= 0.1) raw += 10;
    if (windGustKmh >= 25) raw += 6;
    if (visibilityM < 1500) raw += 6;
  } else if (mode === 'truck') {
    // Longer braking distance & high-profile wind vulnerability
    if (visibilityM < 1500) raw += 12;
    else if (visibilityM < 3000) raw += 6;
    if (windGustKmh >= 32) raw += 7;
    if (temperatureC <= 1) raw += 6;
  } else if (mode === 'walking') {
    // Lower fog hazard on foot; rain/snow/extreme wind drives pedestrian risk
    raw = raw * 0.58;
    if (precipitationMm >= 0.6 || snowfallCm >= 0.2) raw += 18;
    if (windGustKmh >= 40) raw += 8;
    if (temperatureC <= 0 || temperatureC >= 38) raw += 10;
  }

  const fogRisk = Math.max(0, Math.min(100, Math.round(raw)));
  const hazards = detectPointHazards(
    {
      fogRisk,
      visibilityM,
      temperatureC,
      dewPointC,
      humidityPct,
      windGustKmh,
      precipitationMm,
      snowfallCm,
    },
    mode
  );

  return {
    temperatureC,
    dewPointC,
    humidityPct,
    visibilityM,
    windSpeedKmh,
    windGustKmh,
    precipitationMm,
    snowfallCm,
    elevationM,
    weatherCode,
    fogRisk,
    riskLevel: getRiskLevel(fogRisk),
    dewPointSpreadC: Number(spread.toFixed(1)),
    hazards,
  };
}

function estimateFogAdjustedMinutes(
  baseMinutes: number,
  minVisibilityM: number,
  hazards: HazardFlag[],
  mode: TransportMode
): number {
  let factor = 1;

  if (mode === 'walking') {
    if (hazards.some((h) => h.type === 'rain_snow' || h.type === 'black_ice')) factor = 1.1;
    else if (minVisibilityM < 200) factor = 1.08;
    return Math.max(baseMinutes, Math.round(baseMinutes * factor));
  }

  if (mode === 'motorcycle') {
    if (minVisibilityM < 200) factor = 1.6;
    else if (minVisibilityM < 500) factor = 1.42;
    else if (minVisibilityM < 1000) factor = 1.24;
    else if (minVisibilityM < 2500) factor = 1.1;
  } else if (mode === 'truck') {
    if (minVisibilityM < 200) factor = 1.65;
    else if (minVisibilityM < 500) factor = 1.46;
    else if (minVisibilityM < 1000) factor = 1.28;
    else if (minVisibilityM < 2500) factor = 1.14;
  } else {
    if (minVisibilityM < 200) factor = 1.48;
    else if (minVisibilityM < 500) factor = 1.32;
    else if (minVisibilityM < 1000) factor = 1.18;
    else if (minVisibilityM < 2500) factor = 1.08;
  }

  if (hazards.some((h) => h.type === 'black_ice')) factor += 0.14;
  else if (hazards.some((h) => h.type === 'rain_snow' && h.severity === 'critical')) factor += 0.12;

  return Math.max(baseMinutes, Math.round(baseMinutes * factor));
}

function formatHourLabel(iso: string): string {
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return iso;
  const hour24 = parseInt(match[1], 10);
  const minute = match[2];
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

function formatShortHour(iso: string): string {
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return iso;
  const hour24 = parseInt(match[1], 10);
  const suffix = hour24 >= 12 ? 'p' : 'a';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}${suffix}`;
}

function parseMinutesOfDay(iso: string): number | null {
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return null;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

function minutesToClockLabel(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function buildGlareWindows(currentIso: string, sunriseIso?: string, sunsetIso?: string): GlareWindow[] {
  const windows: GlareWindow[] = [];
  const curMin = parseMinutesOfDay(currentIso);

  if (sunriseIso) {
    const sr = parseMinutesOfDay(sunriseIso);
    if (sr !== null) {
      windows.push({
        period: 'sunrise',
        peakLabel: minutesToClockLabel(sr),
        rangeLabel: `${minutesToClockLabel(sr)} – ${minutesToClockLabel(sr + 45)}`,
        isActiveNow: curMin !== null && curMin >= sr - 10 && curMin <= sr + 50,
      });
    }
  }
  if (sunsetIso) {
    const ss = parseMinutesOfDay(sunsetIso);
    if (ss !== null) {
      windows.push({
        period: 'sunset',
        peakLabel: minutesToClockLabel(ss),
        rangeLabel: `${minutesToClockLabel(ss - 45)} – ${minutesToClockLabel(ss + 10)}`,
        isActiveNow: curMin !== null && curMin >= ss - 50 && curMin <= ss + 10,
      });
    }
  }
  return windows;
}

function dedupeHazards(flags: HazardFlag[]): HazardFlag[] {
  const byType = new Map<HazardFlag['type'], HazardFlag>();
  for (const flag of flags) {
    const existing = byType.get(flag.type);
    if (!existing || (flag.severity === 'critical' && existing.severity !== 'critical')) {
      byType.set(flag.type, flag);
    }
  }
  return Array.from(byType.values());
}

interface OpenMeteoLocationPayload {
  elevation?: number;
  timezone_abbreviation?: string;
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    dew_point_2m?: number;
    visibility?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
    precipitation?: number;
    snowfall?: number;
    weather_code?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    relative_humidity_2m?: number[];
    dew_point_2m?: number[];
    visibility?: number[];
    wind_speed_10m?: number[];
    wind_gusts_10m?: number[];
    precipitation?: number[];
    snowfall?: number[];
    weather_code?: number[];
  };
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
}

interface OsrmRawRoute {
  polyline: LatLng[];
  totalDistanceKm: number;
  durationMinutes: number;
  highwayName: string;
  source: 'live' | 'fallback-geometry';
}

async function fetchOsrmRoutes(
  origin: PlaceOption,
  destination: PlaceOption,
  mode: TransportMode,
  preset?: PresetRoute
): Promise<OsrmRawRoute[]> {
  const profileMeta = TRANSPORT_MODE_PROFILES[mode];
  const osrmProfile = profileMeta.osrmProfile;

  try {
    const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?alternatives=true&overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const rawRoutes = Array.isArray(json?.routes) ? json.routes : [];
      if (rawRoutes.length > 0) {
        return rawRoutes.slice(0, 3).map((route: any, idx: number) => {
          const coords: [number, number][] = route?.geometry?.coordinates ?? [];
          const summaryName =
            typeof route?.legs?.[0]?.summary === 'string' && route.legs[0].summary.trim()
              ? route.legs[0].summary.trim()
              : null;
          const distKm = Math.max(1, Number((route.distance / 1000).toFixed(1)));
          const rawMin = Math.max(5, Math.round(route.duration / 60));
          // Public OSRM foot profile can return car-like times on rare servers; guard with realistic ~4.8 km/h minimum
          const adjustedMin =
            mode === 'walking'
              ? Math.max(Math.round((distKm / 4.8) * 60), rawMin)
              : Math.max(5, Math.round(rawMin * profileMeta.baseSpeedFactor));

          return {
            polyline: coords.map((c) => ({ lat: c[1], lng: c[0] })),
            totalDistanceKm: distKm,
            durationMinutes: adjustedMin,
            highwayName:
              idx === 0
                ? (preset?.highway && mode !== 'walking'
                    ? preset.highway
                    : summaryName ?? `${origin.name} – ${destination.name} ${mode === 'walking' ? 'Path' : 'Route'}`)
                : (summaryName ? `Via ${summaryName}` : `Alternate Route ${idx}`),
            source: 'live' as const,
          };
        });
      }
    }
  } catch {
    // Graceful fallback below
  }

  const fallbackLine = preset?.fallbackWaypoints ?? buildFallbackPolyline(origin, destination);
  const cum = cumulativeDistances(fallbackLine);
  const approxKm = preset?.estimatedKm ?? Math.max(1, Number(cum[cum.length - 1].toFixed(1)));
  const approxMin =
    mode === 'walking'
      ? Math.max(10, Math.round((approxKm / 4.8) * 60))
      : Math.round(
          (preset?.estimatedMinutes ?? Math.max(10, Math.round((approxKm / 55) * 60))) *
            profileMeta.baseSpeedFactor
        );

  return [
    {
      polyline: fallbackLine,
      totalDistanceKm: approxKm,
      durationMinutes: approxMin,
      highwayName:
        mode === 'walking'
          ? `${origin.name} – ${destination.name} Walking Corridor`
          : (preset?.highway ?? `${origin.name} – ${destination.name} Corridor`),
      source: 'fallback-geometry',
    },
  ];
}

function sampleRouteCoords(
  raw: OsrmRawRoute,
  origin: PlaceOption,
  destination: PlaceOption,
  preset?: PresetRoute,
  isPrimary = true
): Array<{ lat: number; lng: number; distanceKm: number; name: string }> {
  const cumDist = cumulativeDistances(raw.polyline);
  const polylineTotal = cumDist[cumDist.length - 1] || 1;
  const sampled: Array<{ lat: number; lng: number; distanceKm: number; name: string }> = [];

  for (let i = 0; i < SAMPLE_POINT_COUNT; i++) {
    const frac = i / (SAMPLE_POINT_COUNT - 1);
    const targetAlong = frac * polylineTotal;
    const pt = interpolateAlongPolyline(raw.polyline, targetAlong, cumDist);
    const kmLabel = Number((frac * raw.totalDistanceKm).toFixed(1));
    const fallbackName =
      i === 0
        ? origin.name
        : i === SAMPLE_POINT_COUNT - 1
          ? destination.name
          : `Checkpoint ${i} (${Math.round(kmLabel)} km)`;

    sampled.push({
      lat: pt.lat,
      lng: pt.lng,
      distanceKm: kmLabel,
      name: isPrimary && preset?.checkpointNames[i] ? preset.checkpointNames[i] : fallbackName,
    });
  }
  return sampled;
}

function parseRouteWeather(
  raw: OsrmRawRoute,
  sampledCoords: Array<{ lat: number; lng: number; distanceKm: number; name: string }>,
  payloads: OpenMeteoLocationPayload[],
  label: string,
  id: string,
  mode: TransportMode
): { summary: AlternateRouteSummary; timezoneAbbr: string } {
  const timezoneAbbr = payloads[0]?.timezone_abbreviation || 'local';
  const currentIso = payloads[0]?.current?.time ?? new Date().toISOString();
  const glareWindows = buildGlareWindows(
    currentIso,
    payloads[0]?.daily?.sunrise?.[0],
    payloads[0]?.daily?.sunset?.[0]
  );

  const samplePoints: RouteSamplePoint[] = sampledCoords.map((coord, idx) => {
    const p = payloads[idx] ?? payloads[0] ?? {};
    const cur = p.current ?? {};
    const elevationM = Math.round(Number.isFinite(p.elevation ?? NaN) ? (p.elevation as number) : 0);

    const currentMetrics = computeFogRisk(
      {
        visibilityM: cur.visibility ?? 10000,
        temperatureC: cur.temperature_2m ?? 18,
        dewPointC: cur.dew_point_2m ?? 12,
        humidityPct: cur.relative_humidity_2m ?? 65,
        windSpeedKmh: cur.wind_speed_10m ?? 6,
        windGustKmh: cur.wind_gusts_10m ?? cur.wind_speed_10m ?? 10,
        precipitationMm: cur.precipitation ?? 0,
        snowfallCm: cur.snowfall ?? 0,
        elevationM,
        weatherCode: cur.weather_code ?? 0,
      },
      mode
    );

    const hourly = p.hourly ?? {};
    const times = hourly.time ?? [];
    const currentTimePrefix = cur.time ? cur.time.slice(0, 13) : '';
    let startIdx = times.findIndex((t) => t.slice(0, 13) === currentTimePrefix);
    if (startIdx < 0) startIdx = 0;

    const hourly12h: HourlyPointForecast[] = [];
    for (let h = 0; h < 12; h++) {
      const ti = Math.min(startIdx + h, Math.max(0, times.length - 1));
      const iso = times[ti] ?? new Date(Date.now() + h * 3600_000).toISOString();
      const metrics = computeFogRisk(
        {
          visibilityM: hourly.visibility?.[ti] ?? currentMetrics.visibilityM,
          temperatureC: hourly.temperature_2m?.[ti] ?? currentMetrics.temperatureC,
          dewPointC: hourly.dew_point_2m?.[ti] ?? currentMetrics.dewPointC,
          humidityPct: hourly.relative_humidity_2m?.[ti] ?? currentMetrics.humidityPct,
          windSpeedKmh: hourly.wind_speed_10m?.[ti] ?? currentMetrics.windSpeedKmh,
          windGustKmh: hourly.wind_gusts_10m?.[ti] ?? currentMetrics.windGustKmh,
          precipitationMm: hourly.precipitation?.[ti] ?? 0,
          snowfallCm: hourly.snowfall?.[ti] ?? 0,
          elevationM,
          weatherCode: hourly.weather_code?.[ti] ?? currentMetrics.weatherCode,
        },
        mode
      );

      hourly12h.push({
        ...metrics,
        timeIso: iso,
        hourLabel: h === 0 ? 'Now' : formatHourLabel(iso),
      });
    }

    return {
      index: idx,
      name: coord.name,
      lat: coord.lat,
      lng: coord.lng,
      distanceKm: coord.distanceKm,
      elevationM,
      current: currentMetrics,
      hourly12h,
    };
  });

  const hourlySummaries: HourlyRouteSummary[] = Array.from({ length: 12 }, (_, h) => {
    const slice = samplePoints.map((pt) => pt.hourly12h[h]).filter(Boolean);
    const avgRisk = Math.round(
      slice.reduce((sum, item) => sum + item.fogRisk, 0) / Math.max(1, slice.length)
    );
    const maxRisk = slice.reduce((m, item) => Math.max(m, item.fogRisk), 0);
    const minVisibilityM = slice.reduce((m, item) => Math.min(m, item.visibilityM), Infinity);
    const iso = slice[0]?.timeIso ?? new Date(Date.now() + h * 3600_000).toISOString();

    return {
      hourIndex: h,
      timeIso: iso,
      label: h === 0 ? 'Now' : formatHourLabel(iso),
      shortLabel: h === 0 ? 'Now' : formatShortHour(iso),
      avgRisk,
      maxRisk,
      minVisibilityM: Number.isFinite(minVisibilityM) ? minVisibilityM : 10000,
      riskLevel: getRiskLevel(avgRisk),
    };
  });

  const avgRisk =
    samplePoints.reduce((acc, p) => acc + p.current.fogRisk, 0) / Math.max(1, samplePoints.length);
  const maxRisk = samplePoints.reduce((m, p) => Math.max(m, p.current.fogRisk), 0);
  const overallRisk = Math.round(avgRisk * 0.65 + maxRisk * 0.35);
  const minVisibilityM = samplePoints.reduce((m, p) => Math.min(m, p.current.visibilityM), Infinity);

  const combinedHazards: HazardFlag[] = samplePoints.flatMap((p) => p.current.hazards);
  if (glareWindows.some((g) => g.isActiveNow)) {
    combinedHazards.push({ type: 'sun_glare', label: 'Sun glare active', severity: 'warning' });
  }
  const hazards = dedupeHazards(combinedHazards);
  const fogAdjustedMinutes = estimateFogAdjustedMinutes(
    raw.durationMinutes,
    Number.isFinite(minVisibilityM) ? minVisibilityM : 10000,
    hazards,
    mode
  );

  return {
    timezoneAbbr,
    summary: {
      id,
      label,
      highwayName: raw.highwayName,
      totalDistanceKm: raw.totalDistanceKm,
      durationMinutes: raw.durationMinutes,
      fogAdjustedMinutes,
      overallRisk,
      minVisibilityM: Number.isFinite(minVisibilityM) ? minVisibilityM : 10000,
      riskLevel: getRiskLevel(overallRisk),
      polyline: raw.polyline,
      samplePoints,
      hourlySummaries,
      hazards,
      glareWindows,
      source: raw.source,
    },
  };
}

export async function analyzeRoute(
  origin: PlaceOption,
  destination: PlaceOption,
  mode: TransportMode = 'car',
  forceRefresh = false
): Promise<RouteAnalysis> {
  const key = `${getRouteKey(origin, destination)}::${mode}`;
  if (!forceRefresh) {
    const cached = memoryCache.get(key);
    if (cached && Date.now() - cached.timestamp < ROUTE_CACHE_TTL_MS) {
      return { ...cached.data, fromCache: true };
    }
  }

  const preset = findMatchingPreset(origin, destination);
  const rawRoutes = await fetchOsrmRoutes(origin, destination, mode, preset);

  // Sample coordinates for every route and fetch ALL points in ONE batched Open-Meteo call
  const sampledPerRoute = rawRoutes.map((raw, idx) =>
    sampleRouteCoords(raw, origin, destination, preset, idx === 0)
  );
  const flatCoords = sampledPerRoute.flat();
  const lats = flatCoords.map((p) => p.lat.toFixed(4)).join(',');
  const lngs = flatCoords.map((p) => p.lng.toFixed(4)).join(',');

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
    `&current=temperature_2m,relative_humidity_2m,dew_point_2m,visibility,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,snowfall` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,visibility,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,snowfall` +
    `&daily=sunrise,sunset&timezone=auto&forecast_days=2`;

  const res = await fetch(weatherUrl);
  if (!res.ok) {
    throw new Error(`Open-Meteo weather request failed (${res.status}).`);
  }

  const rawJson = await res.json();
  const allPayloads: OpenMeteoLocationPayload[] = Array.isArray(rawJson) ? rawJson : [rawJson];

  let offset = 0;
  let primaryTimezone = 'local';
  const alternatives: AlternateRouteSummary[] = rawRoutes.map((raw, idx) => {
    const coords = sampledPerRoute[idx];
    const slice = allPayloads.slice(offset, offset + coords.length);
    offset += coords.length;
    const parsed = parseRouteWeather(
      raw,
      coords,
      slice,
      idx === 0 ? 'Fastest' : `Alternate ${idx}`,
      `route-${idx}`,
      mode
    );
    if (idx === 0) primaryTimezone = parsed.timezoneAbbr;
    return parsed.summary;
  });

  // Tag clearest alternative if more than one route returned
  if (alternatives.length > 1) {
    let bestIdx = 0;
    for (let i = 1; i < alternatives.length; i++) {
      if (alternatives[i].overallRisk < alternatives[bestIdx].overallRisk) {
        bestIdx = i;
      }
    }
    if (bestIdx > 0) {
      alternatives[bestIdx] = { ...alternatives[bestIdx], label: 'Clearest' };
    }
  }

  const primary = alternatives[0];
  const confidenceLevel = primary.source === 'live' ? 'High' : 'Moderate';
  const confidenceNote =
    primary.source === 'live'
      ? `7 live Open-Meteo stations + elevation along OSRM highway geometry.`
      : `Live Open-Meteo weather sampled along estimated corridor geometry.`;

  const result: RouteAnalysis = {
    origin,
    destination,
    highwayName: primary.highwayName,
    totalDistanceKm: primary.totalDistanceKm,
    durationMinutes: primary.durationMinutes,
    fogAdjustedMinutes: primary.fogAdjustedMinutes,
    polyline: primary.polyline,
    samplePoints: primary.samplePoints,
    hourlySummaries: primary.hourlySummaries,
    fetchedAtIso: new Date().toISOString(),
    timezoneAbbr: primaryTimezone,
    glareWindows: primary.glareWindows,
    routeHazards: primary.hazards,
    confidenceLevel,
    confidenceNote,
    source: primary.source,
    alternatives,
    selectedRouteIndex: 0,
    transportMode: mode,
    fromCache: false,
  };

  memoryCache.set(key, { timestamp: Date.now(), data: result });
  saveLastAnalysis(result);
  return result;
}

export function selectRouteAlternative(analysis: RouteAnalysis, routeIndex: number): RouteAnalysis {
  const chosen = analysis.alternatives[routeIndex];
  if (!chosen) return analysis;
  return {
    ...analysis,
    selectedRouteIndex: routeIndex,
    highwayName: chosen.highwayName,
    totalDistanceKm: chosen.totalDistanceKm,
    durationMinutes: chosen.durationMinutes,
    fogAdjustedMinutes: chosen.fogAdjustedMinutes,
    polyline: chosen.polyline,
    samplePoints: chosen.samplePoints,
    hourlySummaries: chosen.hourlySummaries,
    glareWindows: chosen.glareWindows,
    routeHazards: chosen.hazards,
    source: chosen.source,
  };
}

/**
 * Slices the route polyline into 6 colored segments between consecutive
 * sampled GPS points for the selected hour index (0 = live current, 1..11 = forecast hour).
 */
export function buildRouteSegments(analysis: RouteAnalysis, hourIndex: number): RouteSegment[] {
  const { polyline, samplePoints, totalDistanceKm } = analysis;
  const cum = cumulativeDistances(polyline);
  const polyTotal = cum[cum.length - 1] || 1;
  const segments: RouteSegment[] = [];

  for (let i = 0; i < samplePoints.length - 1; i++) {
    const startPt = samplePoints[i];
    const endPt = samplePoints[i + 1];
    const startFrac = i / (samplePoints.length - 1);
    const endFrac = (i + 1) / (samplePoints.length - 1);
    const startDist = startFrac * polyTotal;
    const endDist = endFrac * polyTotal;

    const segPositions: LatLng[] = [interpolateAlongPolyline(polyline, startDist, cum)];
    for (let k = 0; k < polyline.length; k++) {
      if (cum[k] > startDist && cum[k] < endDist) {
        segPositions.push(polyline[k]);
      }
    }
    segPositions.push(interpolateAlongPolyline(polyline, endDist, cum));

    const mStart = hourIndex === 0 ? startPt.current : (startPt.hourly12h[hourIndex] ?? startPt.current);
    const mEnd = hourIndex === 0 ? endPt.current : (endPt.hourly12h[hourIndex] ?? endPt.current);

    const blendedRisk = Math.round(
      Math.max(mStart.fogRisk, mEnd.fogRisk) * 0.6 + Math.min(mStart.fogRisk, mEnd.fogRisk) * 0.4
    );

    const avgVisibility = Math.min(mStart.visibilityM, mEnd.visibilityM);
    const avgTemp = Number(((mStart.temperatureC + mEnd.temperatureC) / 2).toFixed(1));
    const avgDew = Number(((mStart.dewPointC + mEnd.dewPointC) / 2).toFixed(1));
    const avgHum = Math.round((mStart.humidityPct + mEnd.humidityPct) / 2);
    const avgWind = Number(((mStart.windSpeedKmh + mEnd.windSpeedKmh) / 2).toFixed(1));
    const maxGust = Number(Math.max(mStart.windGustKmh, mEnd.windGustKmh).toFixed(1));
    const maxPrecip = Number(Math.max(mStart.precipitationMm, mEnd.precipitationMm).toFixed(1));
    const maxSnow = Number(Math.max(mStart.snowfallCm, mEnd.snowfallCm).toFixed(1));
    const avgElev = Math.round((startPt.elevationM + endPt.elevationM) / 2);
    const spread = Number(Math.max(0, avgTemp - avgDew).toFixed(1));
    const hazards = dedupeHazards([...mStart.hazards, ...mEnd.hazards]);

    const midIdx = Math.floor(segPositions.length / 2);
    const startKm = Number((startFrac * totalDistanceKm).toFixed(1));
    const endKm = Number((endFrac * totalDistanceKm).toFixed(1));

    segments.push({
      id: `seg-${i}`,
      index: i,
      fromName: startPt.name,
      toName: endPt.name,
      startKm,
      endKm,
      lengthKm: Number((endKm - startKm).toFixed(1)),
      elevationM: avgElev,
      positions: segPositions,
      midpoint: segPositions[midIdx] ?? {
        lat: (startPt.lat + endPt.lat) / 2,
        lng: (startPt.lng + endPt.lng) / 2,
      },
      metrics: {
        temperatureC: avgTemp,
        dewPointC: avgDew,
        humidityPct: avgHum,
        visibilityM: avgVisibility,
        windSpeedKmh: avgWind,
        windGustKmh: maxGust,
        precipitationMm: maxPrecip,
        snowfallCm: maxSnow,
        elevationM: avgElev,
        weatherCode: mStart.fogRisk >= mEnd.fogRisk ? mStart.weatherCode : mEnd.weatherCode,
        fogRisk: blendedRisk,
        riskLevel: getRiskLevel(blendedRisk),
        dewPointSpreadC: spread,
        hazards,
      },
    });
  }

  return segments;
}

export function getRouteOverallRisk(analysis: RouteAnalysis, hourIndex: number): number {
  if (hourIndex === 0) {
    const avg =
      analysis.samplePoints.reduce((acc, p) => acc + p.current.fogRisk, 0) /
      Math.max(1, analysis.samplePoints.length);
    const max = analysis.samplePoints.reduce((m, p) => Math.max(m, p.current.fogRisk), 0);
    return Math.round(avg * 0.65 + max * 0.35);
  }
  const summary = analysis.hourlySummaries[hourIndex];
  if (!summary) return 0;
  return Math.round(summary.avgRisk * 0.65 + summary.maxRisk * 0.35);
}

export function computeBestDeparture(analysis: RouteAnalysis): DepartureRecommendation {
  const summaries = analysis.hourlySummaries;
  const currentRisk = getRouteOverallRisk(analysis, 0);

  let best = summaries[0];
  let bestScore = currentRisk;
  let peak = summaries[0];
  let peakScore = currentRisk;

  for (let i = 0; i < summaries.length; i++) {
    const score = Math.round(summaries[i].avgRisk * 0.65 + summaries[i].maxRisk * 0.35);
    if (score < bestScore) {
      bestScore = score;
      best = summaries[i];
    }
    if (score > peakScore) {
      peakScore = score;
      peak = summaries[i];
    }
  }

  const diff = currentRisk - bestScore;
  const reductionPct = currentRisk > 0 ? Math.max(0, Math.round((diff / currentRisk) * 100)) : 0;
  const isNowOptimal = best.hourIndex === 0 || diff <= 2;

  let headline: string;
  let subline: string;

  if (isNowOptimal) {
    headline = 'Leave now for the clearest drive in the next 12 hours';
    subline =
      peakScore > currentRisk + 5
        ? `Fog risk builds to ${peakScore}/100 around ${peak.label} ${analysis.timezoneAbbr}.`
        : `Conditions stay steady with risk near ${currentRisk}/100 through the window.`;
  } else if (reductionPct >= 10) {
    headline = `Leave at ${best.label} to cut fog risk by ${reductionPct}%`;
    subline = `Projected risk drops from ${currentRisk} to ${bestScore}/100 with better corridor visibility.`;
  } else {
    headline = `Best window is ${best.label} (risk ${bestScore}/100)`;
    subline = `Slightly clearer than departing now (${currentRisk}/100). Peak fog expected around ${peak.label}.`;
  }

  return {
    bestHourIndex: best.hourIndex,
    bestTimeLabel: best.label,
    bestRisk: bestScore,
    currentRisk,
    reductionPct,
    isNowOptimal,
    headline,
    subline,
    peakWindowLabel: peak.label,
    peakRisk: peakScore,
  };
}
