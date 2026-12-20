import { LocaleCode } from '../types/fogroute';

export interface Translations {
  checkVisibility: string;
  analyzing: string;
  useGps: string;
  featuredCorridors: string;
  overallFogRisk: string;
  bestDepartureWindow: string;
  next12Hours: string;
  clickBarPreview: string;
  lowestVisibility: string;
  routeDistance: string;
  fogAdjustedEta: string;
  peakFogZone: string;
  saveTripAlert: string;
  segmentBreakdown: string;
  stretch: string;
  condition: string;
  risk: string;
  visibility: string;
  elevation: string;
  tempDew: string;
  humidity: string;
  wind: string;
  shareRoute: string;
  copiedLink: string;
  driverMode: string;
  reportHazard: string;
  clear: string;
  hazy: string;
  denseFog: string;
  safetyInfo: string;
  originPlaceholder: string;
  destPlaceholder: string;
  installApp: string;
  exitDriverMode: string;
  readAloud: string;
  stopSpeaking: string;
  alternateRoutes: string;
  savedAlerts: string;
  modeCar: string;
  modeMotorcycle: string;
  modeWalking: string;
  modeTruck: string;
}

export const TRANSLATIONS: Record<LocaleCode, Translations> = {
  en: {
    checkVisibility: 'Check Visibility',
    analyzing: 'Analyzing',
    useGps: 'Use My GPS',
    featuredCorridors: 'Featured corridors',
    overallFogRisk: 'Overall Fog Risk',
    bestDepartureWindow: 'Best departure window',
    next12Hours: 'Next 12 hours risk',
    clickBarPreview: 'Click bar to preview',
    lowestVisibility: 'Lowest visibility',
    routeDistance: 'Route distance',
    fogAdjustedEta: 'Visibility-adjusted ETA',
    peakFogZone: 'Peak fog zone',
    saveTripAlert: 'Save Trip & Enable Fog Alert',
    segmentBreakdown: 'Segment Breakdown',
    stretch: 'Stretch',
    condition: 'Condition',
    risk: 'Risk',
    visibility: 'Visibility',
    elevation: 'Elevation',
    tempDew: 'Temp / Dew',
    humidity: 'Humidity',
    wind: 'Wind',
    shareRoute: 'Share',
    copiedLink: 'Copied',
    driverMode: 'Driver Mode',
    reportHazard: 'Report Hazard',
    clear: 'Clear',
    hazy: 'Hazy',
    denseFog: 'Dense Fog',
    safetyInfo: 'Safety & Sources',
    originPlaceholder: 'Origin city worldwide (e.g. London)',
    destPlaceholder: 'Destination (e.g. Oxford)',
    installApp: 'Install',
    exitDriverMode: 'Exit Driver Mode',
    readAloud: 'Read Briefing',
    stopSpeaking: 'Stop',
    alternateRoutes: 'Compare routes',
    savedAlerts: 'Saved Fog Alerts',
    modeCar: 'Car',
    modeMotorcycle: 'Motorcycle',
    modeWalking: 'Walking',
    modeTruck: 'Truck',
  },
  es: {
    checkVisibility: 'Ver Visibilidad',
    analyzing: 'Analizando',
    useGps: 'Usar Mi GPS',
    featuredCorridors: 'Rutas destacadas',
    overallFogRisk: 'Riesgo de Niebla',
    bestDepartureWindow: 'Mejor hora de salida',
    next12Hours: 'Riesgo próximas 12h',
    clickBarPreview: 'Clic para previsualizar',
    lowestVisibility: 'Visibilidad mínima',
    routeDistance: 'Distancia',
    fogAdjustedEta: 'Tiempo ajustado',
    peakFogZone: 'Zona crítica',
    saveTripAlert: 'Guardar Viaje y Alerta',
    segmentBreakdown: 'Desglose por Tramos',
    stretch: 'Tramo',
    condition: 'Estado',
    risk: 'Riesgo',
    visibility: 'Visibilidad',
    elevation: 'Elevación',
    tempDew: 'Temp / Rocío',
    humidity: 'Humedad',
    wind: 'Viento',
    shareRoute: 'Compartir',
    copiedLink: 'Copiado',
    driverMode: 'Modo Conductor',
    reportHazard: 'Reportar Peligro',
    clear: 'Despejado',
    hazy: 'Bruma',
    denseFog: 'Niebla Densa',
    safetyInfo: 'Seguridad y Fuentes',
    originPlaceholder: 'Ciudad origen (ej. Madrid)',
    destPlaceholder: 'Destino (ej. Segovia)',
    installApp: 'Instalar',
    exitDriverMode: 'Salir del Modo',
    readAloud: 'Leer Resumen',
    stopSpeaking: 'Detener',
    alternateRoutes: 'Comparar rutas',
    savedAlerts: 'Alertas Guardadas',
    modeCar: 'Coche',
    modeMotorcycle: 'Moto',
    modeWalking: 'A pie',
    modeTruck: 'Camión',
  },
  hi: {
    checkVisibility: 'दृश्यता देखें',
    analyzing: 'जाँच जारी',
    useGps: 'मेरा GPS',
    featuredCorridors: 'प्रमुख मार्ग',
    overallFogRisk: 'कुल कोहरा जोखिम',
    bestDepartureWindow: 'निकलने का श्रेष्ठ समय',
    next12Hours: 'अगले 12 घंटे जोखिम',
    clickBarPreview: 'प्रीव्यू के लिए क्लिक करें',
    lowestVisibility: 'न्यूनतम दृश्यता',
    routeDistance: 'कुल दूरी',
    fogAdjustedEta: 'अनुमानित समय (कोहरे सहित)',
    peakFogZone: 'सर्वाधिक कोहरा क्षेत्र',
    saveTripAlert: 'यात्रा सहेजें व अलर्ट चालू करें',
    segmentBreakdown: 'मार्ग खंड विवरण',
    stretch: 'मार्ग खंड',
    condition: 'स्थिति',
    risk: 'जोखिम',
    visibility: 'दृश्यता',
    elevation: 'ऊँचाई',
    tempDew: 'ताप / ओस',
    humidity: 'नमी',
    wind: 'हवा',
    shareRoute: 'शेयर',
    copiedLink: 'कॉपी हुआ',
    driverMode: 'ड्राइवर मोड',
    reportHazard: 'खतरा रिपोर्ट करें',
    clear: 'साफ़',
    hazy: 'धुंधला',
    denseFog: 'घना कोहरा',
    safetyInfo: 'सुरक्षा व स्रोत',
    originPlaceholder: 'प्रस्थान शहर (जैसे Delhi)',
    destPlaceholder: 'गंतव्य शहर (जैसे Agra)',
    installApp: 'इंस्टॉल',
    exitDriverMode: 'मोड बंद करें',
    readAloud: 'सुनें',
    stopSpeaking: 'रोकें',
    alternateRoutes: 'वैकल्पिक मार्ग',
    savedAlerts: 'सहेजे गए अलर्ट',
    modeCar: 'कार',
    modeMotorcycle: 'बाइक',
    modeWalking: 'पैदल',
    modeTruck: 'ट्रक',
  },
  fr: {
    checkVisibility: 'Vérifier',
    analyzing: 'Analyse',
    useGps: 'Mon GPS',
    featuredCorridors: 'Itinéraires clés',
    overallFogRisk: 'Risque de Brouillard',
    bestDepartureWindow: 'Meilleur créneau',
    next12Hours: 'Risque 12 prochaines h',
    clickBarPreview: 'Cliquer pour aperçu',
    lowestVisibility: 'Visibilité min.',
    routeDistance: 'Distance',
    fogAdjustedEta: 'Durée ajustée',
    peakFogZone: 'Zone à risque',
    saveTripAlert: 'Enregistrer et Alerter',
    segmentBreakdown: 'Détail des Segments',
    stretch: 'Segment',
    condition: 'Condition',
    risk: 'Risque',
    visibility: 'Visibilité',
    elevation: 'Altitude',
    tempDew: 'Temp / Rosée',
    humidity: 'Humidité',
    wind: 'Vent',
    shareRoute: 'Partager',
    copiedLink: 'Copié',
    driverMode: 'Mode Conduite',
    reportHazard: 'Signaler',
    clear: 'Clair',
    hazy: 'Brumeux',
    denseFog: 'Brouillard Dense',
    safetyInfo: 'Sécurité et Sources',
    originPlaceholder: 'Ville de départ (ex. Paris)',
    destPlaceholder: 'Destination (ex. Lyon)',
    installApp: 'Installer',
    exitDriverMode: 'Quitter le Mode',
    readAloud: 'Lire le Briefing',
    stopSpeaking: 'Arrêter',
    alternateRoutes: 'Comparer',
    savedAlerts: 'Alertes Enregistrées',
    modeCar: 'Voiture',
    modeMotorcycle: 'Moto',
    modeWalking: 'À pied',
    modeTruck: 'Camion',
  },
};

export const LOCALE_LABELS: Array<{ code: LocaleCode; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'hi', label: 'HI' },
  { code: 'fr', label: 'FR' },
];
