import axios from 'axios';
import { API_ENDPOINTS } from '../constants/Config';

/**
 * Servicio para conectar con el backend Laravel MovilMacga
 * APIs disponibles en routes/api.php
 * 
 * IMPORTANTE: Usa axios global para heredar los interceptors de useAuth.tsx
 * que manejan automáticamente el token de autenticación
 */
class ApiService {
  constructor() {
    // La configuración de axios se hace en useAuth.tsx
    // Solo registramos que el servicio está listo
    console.log('🔧 ApiService listo - usará axios global configurado por useAuth');
  }

  // ===========================================
  // DATOS DEL USUARIO (desde UserDataController)
  // ===========================================

  /**
   * GET /api/user/circuits
   * Obtener circuitos asignados al usuario
   */
  async getUserCircuits() {
    const response = await axios.get(API_ENDPOINTS.USER_CIRCUITS);
    return response.data;
  }

  /**
   * GET /api/user/pdvs-today  
   * Obtener PDVs que debe visitar hoy
   */
  async getTodayPdvs() {
    const response = await axios.get(API_ENDPOINTS.USER_PDVS_TODAY);
    return response.data;
  }

  /**
   * GET /api/user/stats?period=today
   * Obtener estadísticas del usuario
   */
  async getUserStats(period: 'today' | 'week' | 'month' = 'today') {
    const response = await axios.get(API_ENDPOINTS.USER_STATS, {
      params: { period }
    });
    return response.data;
  }

  // ===========================================
  // JORNADAS LABORALES (desde WorkingSessionController)
  // ===========================================

  /**
   * POST /api/working-sessions/start
   * Iniciar jornada laboral
   */
  async startWorkingSession(latitude: number, longitude: number, accuracy?: number) {
    const response = await axios.post(API_ENDPOINTS.WORKING_SESSION_START, {
      latitude,
      longitude,
      accuracy: accuracy || 10,
    });
    return response.data;
  }

  /**
   * POST /api/working-sessions/end
   * Finalizar jornada laboral
   */
  async endWorkingSession(latitude: number, longitude: number, accuracy?: number) {
    try {
      console.log('🌐 Enviando petición para finalizar jornada:', {
        latitude,
        longitude,
        accuracy: accuracy || 10,
        endpoint: API_ENDPOINTS.WORKING_SESSION_END
      });
      
      const response = await axios.post(API_ENDPOINTS.WORKING_SESSION_END, {
        latitude,
        longitude,
        accuracy: accuracy || 10,
      });
      
      console.log('✅ Respuesta exitosa al finalizar jornada:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ Error en API endWorkingSession:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      
      // Re-lanzar el error con más información
      throw new Error(error.response?.data?.message || error.message || 'Error al finalizar jornada en servidor');
    }
  }

  /**
   * GET /api/working-sessions/current
   * Obtener jornada actual
   */
  async getCurrentWorkingSession() {
    const response = await axios.get(API_ENDPOINTS.WORKING_SESSION_CURRENT);
    return response.data;
  }

  // ===========================================
  // GPS TRACKING (desde GpsTrackingController) - Fase 2
  // ===========================================

  /**
   * POST /api/gps/record-location
   * Enviar ubicación GPS individual
   */
  async recordGpsLocation(locationData: any) {
    try {
      const response = await axios.post(API_ENDPOINTS.GPS_RECORD, {
        latitude: locationData.latitude,
        longitude: locationData.longitude,
        accuracy: locationData.accuracy,
        speed: locationData.speed,
        heading: locationData.heading,
        is_mock_location: locationData.isMockLocation || false,
        battery_level: null, // Se puede agregar después
        recorded_at: new Date().toISOString()
      });
      return response.data;
    } catch (error: any) {
      console.error(`❌ GPS API Error: ${error.response?.status}`, error.response?.data);
      throw error;
    }
  }

  /**
   * POST /api/gps/batch-locations
   * Enviar múltiples ubicaciones GPS
   */
  async recordBatchGpsLocations(locations: any[]) {
    try {
      const response = await axios.post(API_ENDPOINTS.GPS_BATCH, {
        locations: locations.map(loc => ({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy: loc.coords.accuracy || 0,
          speed: loc.coords.speed || null,
          heading: loc.coords.heading || null,
          is_mock_location: loc.mocked || false,
          recorded_at: loc.timestamp || new Date().toISOString()
        }))
      });
      return response.data;
    } catch (error: any) {
      console.error(`❌ GPS Batch API Error: ${error.response?.status}`, error.response?.data);
      throw error;
    }
  }

  // ===========================================
  // VISITAS PDV (desde PdvVisitController) - Fase 2  
  // ===========================================

  /**
   * POST /api/pdv-visits/check-in
   * Check-in en un PDV
   */
  async startPdvVisit(
    pdvId: number,
    latitude: number,
    longitude: number,
    distanceToPdv: number,
    isMockLocation: boolean = false
  ) {
    try {
      const response = await axios.post(API_ENDPOINTS.PDV_VISIT_CHECKIN, {
        pdv_id: pdvId,
        latitude,
        longitude,
        distance_to_pdv: distanceToPdv,
        check_in_at: new Date().toISOString(),
        is_mock_location: isMockLocation,
      });
      return response.data;
    } catch (error: any) {
      console.error(`❌ Visit Check-in API Error: ${error.response?.status}`, error.response?.data);
      throw error;
    }
  }

  /**
   * POST /api/pdv-visits/check-out
   * Check-out de un PDV
   */
  async endPdvVisit(
    visitId: number,
    latitude: number,
    longitude: number,
    notes?: string,
    visitData?: any,
    isMockLocation: boolean = false
  ) {
    try {
      const response = await axios.post(API_ENDPOINTS.PDV_VISIT_CHECKOUT, {
        visit_id: visitId,
        latitude,
        longitude,
        notes,
        visit_data: visitData,
        check_out_at: new Date().toISOString(),
        is_mock_location: isMockLocation,
      });
      return response.data;
    } catch (error: any) {
      console.error(`❌ Visit Check-out API Error: ${error.response?.status}`, error.response?.data);
      throw error;
    }
  }

  /**
   * POST /api/pdv-visits/upload-photo
   * Subir foto de evidencia
   */
  async uploadVisitPhoto(visitId: number, photoUri: string) {
    try {
      const formData = new FormData();
      formData.append('visit_id', visitId.toString());
      formData.append('photo', {
        uri: photoUri,
        type: 'image/jpeg',
        name: `visit_${visitId}_${Date.now()}.jpg`,
      } as any);

      const response = await axios.post(API_ENDPOINTS.PDV_VISIT_PHOTO, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    } catch (error: any) {
      console.error(`❌ Visit Photo API Error: ${error.response?.status}`, error.response?.data);
      throw error;
    }
  }

  /**
   * GET /api/pdv-visits/my-visits-today
   * Obtener mis visitas de hoy
   */
  async getMyVisitsToday() {
    const response = await axios.get(API_ENDPOINTS.PDV_VISITS_TODAY);
    return response.data;
  }

  /**
   * GET /api/user/pdvs-by-circuit/{circuit}
   * Obtener PDVs de un circuito específico
   */
  async getPdvsByCircuit(circuitId: number) {
    const response = await axios.get(`/api/user/pdvs-by-circuit/${circuitId}`);
    return response.data;
  }

  /**
   * GET /api/user/circuit/{circuit}/routes-with-dates
   * Obtener rutas de un circuito con sus fechas de visita específicas
   */
  async getCircuitRoutesWithDates(circuitId: number) {
    const response = await axios.get(`/api/user/circuit/${circuitId}/routes-with-dates`);
    return response.data;
  }

  /**
   * GET /api/circuit-routes/{circuit}/all
   * Obtener rutas de un circuito con sus fechas de visita
   * @param circuitId - ID del circuito
   * @param todayOnly - Si es true, solo muestra rutas con visita programada para hoy
   */
  async getCircuitRoutesAll(circuitId: number, todayOnly: boolean = false) {
    const params = todayOnly ? { today_only: 'true' } : {};
    const response = await axios.get(`/api/circuit-routes/${circuitId}/all`, { params });
    return response.data;
  }

  /**
   * GET /api/circuit-routes/{circuit}/today
   * Obtener solo las rutas de un circuito que tienen visita programada para hoy
   */
  async getCircuitRoutesToday(circuitId: number) {
    const response = await axios.get(`/api/circuit-routes/${circuitId}/today`);
    return response.data;
  }

  /**
   * GET /api/route-pdvs/{route}/all
   * Obtener todos los PDVs de una ruta específica
   * @param routeId - ID de la ruta
   * @param todayOnly - Si es true, solo muestra PDVs si la ruta tiene visita programada para hoy
   */
  async getRoutePdvs(routeId: number, todayOnly: boolean = false) {
    const params = todayOnly ? { today_only: 'true' } : {};
    const response = await axios.get(`/api/route-pdvs/${routeId}/all`, { params });
    return response.data;
  }

  /**
   * GET /api/route-pdvs/{route}/today
   * Obtener PDVs de una ruta que deben visitarse hoy
   * Solo devuelve PDVs si la ruta tiene visita programada para hoy
   */
  async getTodayRoutePdvs(routeId: number) {
    const response = await axios.get(`/api/route-pdvs/${routeId}/today`);
    return response.data;
  }

  /**
   * GET /api/pdv-forms/{pdv}
   * Obtener el formulario asignado a un PDV específico
   */
  async getPdvForm(pdvId: number) {
    try {
      console.log('🌐 ApiService.getPdvForm - Iniciando llamada:', { pdvId });
      console.log('🌐 ApiService.getPdvForm - URL:', `/api/pdv-forms/${pdvId}`);
      
      const response = await axios.get(`/api/pdv-forms/${pdvId}`);
      
      console.log('✅ ApiService.getPdvForm - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.getPdvForm - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        pdvId
      });
      throw error;
    }
  }

  /**
   * POST /api/pdv-forms/{pdv}/responses
   * Guardar las respuestas del formulario de una visita
   */
  async saveFormResponses(pdvId: number, visitId: number, responses: any[]) {
    try {
      console.log('🌐 ApiService.saveFormResponses - Iniciando:', { pdvId, visitId, responsesCount: responses.length });
      
      const response = await axios.post(`/api/pdv-forms/${pdvId}/responses`, {
        visit_id: visitId,
        responses: responses
      });
      
      console.log('✅ ApiService.saveFormResponses - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.saveFormResponses - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        pdvId,
        visitId
      });
      throw error;
    }
  }

  /**
   * GET /api/pdv-visits/my-visits
   * Obtener todas mis visitas (historial completo)
   */
  async getAllMyVisits(params?: {
    page?: number;
    per_page?: number;
    status?: 'completed' | 'in_progress' | 'cancelled';
    date_from?: string;
    date_to?: string;
  }) {
    try {
      console.log('🌐 getAllMyVisits - Parámetros:', params);
      console.log('🌐 getAllMyVisits - Endpoint:', API_ENDPOINTS.PDV_VISITS_ALL);
      
      const response = await axios.get(API_ENDPOINTS.PDV_VISITS_ALL, { params });
      
      console.log('✅ getAllMyVisits - Respuesta:', {
        success: response.data.success,
        total: response.data.data?.visits?.length || 0,
        summary: response.data.data?.summary
      });
      
      return response.data;
    } catch (error: any) {
      console.error(`❌ All Visits API Error: ${error.response?.status}`, error.response?.data);
      throw error;
    }
  }

  /**
   * DELETE /api/pdv-visits/visit/{visit}
   * Eliminar una visita (solo si está en progreso)
   */
  async deleteVisit(visitId: number) {
    try {
      console.log('🌐 ApiService.deleteVisit - Iniciando:', { visitId });
      
      const response = await axios.delete(`/api/pdv-visits/visit/${visitId}`);
      
      console.log('✅ ApiService.deleteVisit - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.deleteVisit - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        visitId
      });
      throw error;
    }
  }

  /**
   * GET /api/pdv-visits/visit/{visit}
   * Obtener detalles de una visita específica
   */
  async getVisitDetails(visitId: number) {
    try {
      console.log('🌐 ApiService.getVisitDetails - Iniciando:', { visitId });
      const response = await axios.get(`/api/pdv-visits/visit/${visitId}`);
      console.log('✅ ApiService.getVisitDetails - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.getVisitDetails - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        visitId
      });
      throw error;
    }
  }

  /**
   * GET /api/forms/visit/{visitId}/responses
   * Obtener respuestas del formulario de una visita
   */
  async getVisitFormResponses(visitId: number) {
    try {
      console.log('🌐 ApiService.getVisitFormResponses - Iniciando:', { visitId });
      const response = await axios.get(`/api/forms/visit/${visitId}/responses`);
      console.log('✅ ApiService.getVisitFormResponses - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.getVisitFormResponses - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        visitId
      });
      throw error;
    }
  }

  /**
   * PATCH /api/pdv-visits/visit/{visit}/update-data
   * Actualizar datos adicionales de la visita (para guardar datos mientras se llena)
   */
  async updateVisitData(visitId: number, visitData: any) {
    try {
      console.log('🌐 ApiService.updateVisitData - Iniciando:', { visitId, visitData });
      const response = await axios.patch(`/api/pdv-visits/visit/${visitId}/update-data`, {
        visit_data: visitData
      });
      console.log('✅ ApiService.updateVisitData - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.updateVisitData - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message,
        visitId
      });
      throw error;
    }
  }

  /**
   * GET /api/profile/stats
   * Obtener estadísticas del usuario
   */
  async getProfileStats() {
    try {
      console.log('🌐 ApiService.getProfileStats - Iniciando llamada');
      const response = await axios.get(API_ENDPOINTS.PROFILE_STATS);
      console.log('✅ ApiService.getProfileStats - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.getProfileStats - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  }

  /**
   * GET /api/profile/info
   * Obtener información del perfil del usuario
   */
  async getProfileInfo() {
    try {
      console.log('🌐 ApiService.getProfileInfo - Iniciando llamada');
      const response = await axios.get(API_ENDPOINTS.PROFILE_INFO);
      console.log('✅ ApiService.getProfileInfo - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.getProfileInfo - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  }

  /**
   * POST /api/profile/change-password
   * Cambiar contraseña del usuario
   */
  async changePassword(data: {
    current_password: string;
    new_password: string;
    new_password_confirmation: string;
  }) {
    try {
      console.log('🌐 ApiService.changePassword - Iniciando llamada');
      const response = await axios.post(API_ENDPOINTS.PROFILE_CHANGE_PASSWORD, data);
      console.log('✅ ApiService.changePassword - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.changePassword - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  }

  async updateProfile(data: {
    first_name: string;
    last_name: string;
    email: string;
    phone_number?: string;
  }) {
    try {
      console.log('🌐 ApiService.updateProfile - Iniciando llamada');
      const response = await axios.put(API_ENDPOINTS.PROFILE_UPDATE, data);
      console.log('✅ ApiService.updateProfile - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.updateProfile - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  }

  // ===========================================
  // SOLICITUDES DE CAMBIO PDV
  // ===========================================

  /**
   * POST /api/pdv-change-requests
   * Crear una solicitud de cambio de PDV
   */
  async createPdvChangeRequest(data: {
    pdv_id: number;
    address?: string;
    reference?: string;
    latitude?: number;
    longitude?: number;
    reason?: string;
  }) {
    try {
      console.log('🌐 ApiService.createPdvChangeRequest - Iniciando llamada');
      const response = await axios.post(API_ENDPOINTS.PDV_CHANGE_REQUEST_CREATE, data);
      console.log('✅ ApiService.createPdvChangeRequest - Respuesta exitosa:', response.data);
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.createPdvChangeRequest - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  }

  /**
   * GET /api/pdv-change-requests/my-requests
   * Obtener mis solicitudes de cambio
   */
  async getMyChangeRequests() {
    try {
      console.log('🌐 ApiService.getMyChangeRequests - Iniciando llamada');
      const response = await axios.get(API_ENDPOINTS.PDV_CHANGE_REQUEST_MY_REQUESTS);
      console.log('✅ ApiService.getMyChangeRequests - Respuesta exitosa');
      return response.data;
    } catch (error: any) {
      console.error('❌ ApiService.getMyChangeRequests - Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw error;
    }
  }
}

// Instancia única
export const apiService = new ApiService();
export default apiService;