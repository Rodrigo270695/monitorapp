/**
 * Configuración de la aplicación MonitorApp
 * Conexión con el backend Laravel MovilMacga
 * 
 * 🚨 IMPORTANTE: Cambiar ENVIRONMENT según necesites
 * - 'development' = localhost (desarrollo)
 * - 'production' = servidor en producción
 */

// ===========================================
// CONFIGURACIÓN DE ENTORNO
// ===========================================
const ENVIRONMENT = 'production'; // 'development' | 'production'

// Configuración según el entorno
const getApiConfig = () => {
  if (ENVIRONMENT === 'development') {
    return {
      BASE_URL: 'http://127.0.0.1:8000', // Tu localhost
      API_URL: 'http://127.0.0.1:8000',  // Tu localhost
      TIMEOUT: 30000,
      ENV: 'development'
    };
  } else {
    return {
      BASE_URL: 'https://movilmacga.grupomaclabi.com',
      API_URL: 'https://movilmacga.grupomaclabi.com',
      TIMEOUT: 60000, // Aumentar timeout a 60 segundos
      ENV: 'production'
    };
  }
};

export const API_CONFIG = getApiConfig() as const;

// Endpoints de la API
export const API_ENDPOINTS = {
  // Autenticación
  LOGIN: '/api/auth/login',
  LOGOUT: '/api/auth/logout',
  PROFILE: '/api/auth/profile',
  USER_DATA: '/api/user',
  REFRESH_TOKEN: '/api/auth/refresh-token',

  // Datos del usuario
  USER_CIRCUITS: '/api/user/circuits',
  USER_PDVS_TODAY: '/api/user/pdvs-today',
  USER_STATS: '/api/user/stats',
  USER_PDVS_BY_CIRCUIT: '/api/user/pdvs-by-circuit',
  USER_CIRCUIT_ROUTES_WITH_DATES: '/api/user/circuit',

  // Rutas de circuitos (nuevo controlador)
  CIRCUIT_ROUTES_ALL: '/api/circuit-routes',
  CIRCUIT_ROUTES_TODAY: '/api/circuit-routes',

  // Jornadas laborales
  WORKING_SESSION_START: '/api/working-sessions/start',
  WORKING_SESSION_END: '/api/working-sessions/end',
  WORKING_SESSION_CURRENT: '/api/working-sessions/current',
  WORKING_SESSION_PAUSE: '/api/working-sessions/pause',
  WORKING_SESSION_RESUME: '/api/working-sessions/resume',

  // GPS Tracking
  GPS_RECORD: '/api/gps/location',
  GPS_BATCH: '/api/gps/batch-locations',
  GPS_MY_ROUTE: '/api/gps/my-route-today',

  // Visitas PDV
  PDV_VISIT_CHECKIN: '/api/pdv-visits/check-in',
  PDV_VISIT_CHECKOUT: '/api/pdv-visits/check-out',
  PDV_VISIT_PHOTO: '/api/pdv-visits/upload-photo',
  PDV_VISITS_TODAY: '/api/pdv-visits/my-visits-today',
  PDV_VISITS_ALL: '/api/pdv-visits/my-visits',
  PDV_VISIT_DETAILS: '/api/pdv-visits/visit-details',

  // Perfil
  PROFILE_STATS: '/api/profile/stats',
  PROFILE_INFO: '/api/profile/info',
  PROFILE_CHANGE_PASSWORD: '/api/profile/change-password',
  PROFILE_UPDATE: '/api/profile/update',

  // Formularios PDV
  PDV_FORMS_GET: '/api/pdv-forms',
  PDV_FORMS_SAVE_RESPONSES: '/api/pdv-forms',

  // Solicitudes de cambio PDV
  PDV_CHANGE_REQUEST_CREATE: '/api/pdv-change-requests',
  PDV_CHANGE_REQUEST_MY_REQUESTS: '/api/pdv-change-requests/my-requests',
} as const;

// Configuración de almacenamiento
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  USER_DATA: 'user_data',
  SETTINGS: 'app_settings',
  GPS_TRACKING_ACTIVE: 'gps_tracking_active',
  LAST_LOCATION: 'last_location',
  OFFLINE_LOCATIONS: 'offline_locations',
  WORKING_SESSION: 'working_session',
  OFFLINE_QUEUE: 'offline_queue',
} as const;

// Configuración de colores
export const COLORS = {
  primary: '#1e3a8a',
  primaryLight: '#3b82f6',
  secondary: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
  gray: '#64748b',
  background: '#f8fafc',
  white: '#ffffff',
  // Colores para indicadores de entorno
  development: '#f59e0b', // Naranja para desarrollo
  production: '#10b981',  // Verde para producción
} as const;

// ===========================================
// UTILIDADES DE CONFIGURACIÓN
// ===========================================

/**
 * Obtener información del entorno actual
 */
export const getEnvironmentInfo = () => {
  const isDevelopment = API_CONFIG.ENV === 'development';
  return {
    isDevelopment,
    isProduction: !isDevelopment,
    environment: API_CONFIG.ENV,
    baseUrl: API_CONFIG.BASE_URL,
    color: isDevelopment ? COLORS.development : COLORS.production,
    label: isDevelopment ? 'DEV' : 'PROD'
  };
};

/**
 * Log de configuración al iniciar la app
 */
export const logEnvironmentConfig = () => {
  const envInfo = getEnvironmentInfo();
  console.log('🚀 MonitorApp iniciando...');
  console.log(`📱 Entorno: ${envInfo.environment.toUpperCase()}`);
  console.log(`🌐 API URL: ${envInfo.baseUrl}`);
  console.log(`🎨 Color indicador: ${envInfo.color}`);
  console.log('=====================================');
};