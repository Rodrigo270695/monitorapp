import { apiService } from './ApiService';
import { cacheService } from './CacheService';
import { offlineQueueService } from './OfflineQueueService';

/**
 * Wrapper del ApiService que agrega funcionalidad offline
 * Intercepta llamadas API y las maneja según el estado de conectividad
 */
class OfflineApiService {
  private isOnlineMode = true;

  constructor() {
    console.log('🔧 OfflineApiService inicializado');
  }

  /**
   * Establecer modo de conectividad
   */
  setOnlineMode(isOnline: boolean) {
    this.isOnlineMode = isOnline;
    console.log(`📡 Modo de conectividad: ${isOnline ? 'ONLINE' : 'OFFLINE'}`);
  }

  // ===========================================
  // DATOS DEL USUARIO CON CACHE
  // ===========================================

  /**
   * Obtener circuitos del usuario (con cache)
   */
  async getUserCircuits(userId?: string | number, forceRefresh = false) {
    const cacheKey = `circuits_${userId || 'current'}`;

    try {
      // Si está offline o no forzamos refresh, intentar cache primero
      if (!this.isOnlineMode || !forceRefresh) {
        const cached = await cacheService.get(cacheKey);
        if (cached) {
          console.log('💾 Circuitos obtenidos del cache');
          return { success: true, data: cached, fromCache: true };
        }
      }

      // Si estamos online, obtener datos frescos
      if (this.isOnlineMode) {
        const response = await apiService.getUserCircuits();
        
        if (response.success) {
          // Guardar en cache para uso offline
          await cacheService.set(cacheKey, response.data, {
            ttl: 2 * 60 * 60 * 1000 // 2 horas
          });
          console.log('🔄 Circuitos actualizados y guardados en cache');
        }
        
        return response;
      }

      // Si estamos offline y no hay cache, retornar error
      throw new Error('Sin conexión y sin datos en cache');

    } catch (error) {
      console.error('❌ Error obteniendo circuitos:', error);
      
      // Intentar fallback de cache si hay error de red
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        console.log('💾 Usando cache como fallback para circuitos');
        return { success: true, data: cached, fromCache: true, fallback: true };
      }
      
      throw error;
    }
  }

  /**
   * Obtener PDVs de hoy (con cache)
   */
  async getTodayPdvs(userId?: string | number, forceRefresh = false) {
    const cacheKey = `pdvs_today_${userId || 'current'}`;

    try {
      if (!this.isOnlineMode || !forceRefresh) {
        const cached = await cacheService.get(cacheKey);
        if (cached) {
          console.log('💾 PDVs de hoy obtenidos del cache');
          return { success: true, data: cached, fromCache: true };
        }
      }

      if (this.isOnlineMode) {
        const response = await apiService.getTodayPdvs();
        
        if (response.success) {
          await cacheService.set(cacheKey, response.data, {
            ttl: 60 * 60 * 1000 // 1 hora
          });
          console.log('🔄 PDVs de hoy actualizados y guardados en cache');
        }
        
        return response;
      }

      throw new Error('Sin conexión y sin datos en cache');

    } catch (error) {
      console.error('❌ Error obteniendo PDVs de hoy:', error);
      
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        console.log('💾 Usando cache como fallback para PDVs de hoy');
        return { success: true, data: cached, fromCache: true, fallback: true };
      }
      
      throw error;
    }
  }

  /**
   * Obtener estadísticas del usuario (con cache)
   */
  async getUserStats(userId?: string | number, period = 'today', forceRefresh = false) {
    const cacheKey = `stats_${userId || 'current'}_${period}`;

    try {
      if (!this.isOnlineMode || !forceRefresh) {
        const cached = await cacheService.get(cacheKey);
        if (cached) {
          console.log('💾 Estadísticas obtenidas del cache');
          return { success: true, data: cached, fromCache: true };
        }
      }

      if (this.isOnlineMode) {
        const response = await apiService.getUserStats(period as any);
        
        if (response.success) {
          await cacheService.set(cacheKey, response.data, {
            ttl: 15 * 60 * 1000 // 15 minutos
          });
          console.log('🔄 Estadísticas actualizadas y guardadas en cache');
        }
        
        return response;
      }

      throw new Error('Sin conexión y sin datos en cache');

    } catch (error) {
      console.error('❌ Error obteniendo estadísticas:', error);
      
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        console.log('💾 Usando cache como fallback para estadísticas');
        return { success: true, data: cached, fromCache: true, fallback: true };
      }
      
      throw error;
    }
  }

  /**
   * Obtener sesión de trabajo actual (con cache y offline queue)
   */
  async getCurrentWorkingSession(userId?: string | number, forceRefresh = false) {
    const cacheKey = `session_${userId || 'current'}`;

    try {
      if (!this.isOnlineMode || !forceRefresh) {
        const cached = await cacheService.get(cacheKey);
        if (cached) {
          console.log('💾 Sesión actual obtenida del cache');
          return { success: true, data: cached, fromCache: true };
        }
      }

      if (this.isOnlineMode) {
        const response = await apiService.getCurrentWorkingSession();
        
        if (response.success) {
          await cacheService.set(cacheKey, response.data, {
            ttl: 5 * 60 * 1000 // 5 minutos (datos críticos)
          });
          console.log('🔄 Sesión actual actualizada y guardada en cache');
        }
        
        return response;
      }

      throw new Error('Sin conexión y sin datos en cache');

    } catch (error) {
      console.error('❌ Error obteniendo sesión actual:', error);
      
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        console.log('💾 Usando cache como fallback para sesión actual');
        return { success: true, data: cached, fromCache: true, fallback: true };
      }
      
      throw error;
    }
  }

  // ===========================================
  // JORNADAS LABORALES CON OFFLINE QUEUE
  // ===========================================

  /**
   * Iniciar jornada laboral (con cola offline)
   */
  async startWorkingSession(latitude: number, longitude: number, accuracy = 10, userId?: string | number) {
    try {
      if (this.isOnlineMode) {
        // Online: intentar enviar inmediatamente
        const response = await apiService.startWorkingSession(latitude, longitude, accuracy);
        
        if (response.success) {
          // Actualizar cache con la nueva sesión
          const cacheKey = `session_${userId || 'current'}`;
          await cacheService.set(cacheKey, response.data, {
            ttl: 5 * 60 * 1000
          });
          console.log('✅ Jornada iniciada online y guardada en cache');
        }
        
        return response;
      } else {
        // Offline: agregar a cola
        console.log('📥 Agregando inicio de jornada a cola offline...');
        
        const actionId = await offlineQueueService.addAction(
          'START_WORKING_SESSION',
          { latitude, longitude, accuracy, userId },
          { priority: 'high', maxRetries: 10 }
        );

        // Crear sesión temporal en cache
        const tempSession = {
          id: `temp_${Date.now()}`,
          started_at: new Date().toISOString(),
          status: 'pending_sync',
          latitude,
          longitude,
          offline: true,
          actionId
        };

        const cacheKey = `session_${userId || 'current'}`;
        await cacheService.set(cacheKey, tempSession, {
          ttl: 24 * 60 * 60 * 1000 // 24 horas
        });

        console.log('📱 Jornada iniciada offline - se sincronizará cuando haya conexión');
        
        return {
          success: true,
          data: tempSession,
          offline: true,
          message: 'Jornada iniciada offline - se sincronizará automáticamente'
        };
      }
    } catch (error) {
      console.error('❌ Error iniciando jornada:', error);
      throw error;
    }
  }

  /**
   * Finalizar jornada laboral (con cola offline)
   */
  async endWorkingSession(latitude: number, longitude: number, accuracy = 10, userId?: string | number) {
    try {
      console.log('🏁 OfflineApiService.endWorkingSession iniciado:', { isOnlineMode: this.isOnlineMode });
      
      if (this.isOnlineMode) {
        // Online: intentar enviar inmediatamente
        console.log('🌐 Modo online - enviando a servidor...');
        const response = await apiService.endWorkingSession(latitude, longitude, accuracy);
        
        if (response.success) {
          // Limpiar sesión del cache (con manejo de errores)
          try {
            const cacheKey = `session_${userId || 'current'}`;
            await cacheService.remove(cacheKey);
            console.log('✅ Jornada finalizada online y cache limpiado');
          } catch (cacheError) {
            console.warn('⚠️ Error limpiando cache (no crítico):', cacheError);
          }
        }
        
        return response;
      } else {
        // Offline: agregar a cola
        console.log('📥 Modo offline - agregando a cola...');
        
        try {
          const actionId = await offlineQueueService.addAction(
            'END_WORKING_SESSION',
            { latitude, longitude, accuracy, userId },
            { priority: 'high', maxRetries: 10 }
          );

          // Marcar sesión como finalizada pending sync (con manejo de errores)
          try {
            const cacheKey = `session_${userId || 'current'}`;
            const currentSession = await cacheService.get(cacheKey);
            
            if (currentSession) {
              const updatedSession = {
                ...currentSession,
                ended_at: new Date().toISOString(),
                status: 'ended_pending_sync',
                offline: true,
                endActionId: actionId
              };

              await cacheService.set(cacheKey, updatedSession, {
                ttl: 24 * 60 * 60 * 1000
              });
            }
          } catch (cacheError) {
            console.warn('⚠️ Error actualizando cache (no crítico):', cacheError);
          }

          console.log('📱 Jornada finalizada offline - se sincronizará cuando haya conexión');
          
          return {
            success: true,
            data: { ended_at: new Date().toISOString() },
            offline: true,
            message: 'Jornada finalizada offline - se sincronizará automáticamente'
          };
        } catch (offlineError) {
          console.error('❌ Error en operaciones offline:', offlineError);
          // Si falla offline, intentar directo con API como fallback
          console.log('🔄 Fallback: intentando envío directo...');
          return await apiService.endWorkingSession(latitude, longitude, accuracy);
        }
      }
    } catch (error) {
      console.error('❌ Error finalizando jornada en OfflineApiService:', error);
      throw error;
    }
  }

  // ===========================================
  // GPS TRACKING CON COLA OFFLINE
  // ===========================================

  /**
   * Registrar ubicación GPS (con cola offline)
   */
  async recordGpsLocation(locationData: any, userId?: string | number) {
    try {
      if (this.isOnlineMode) {
        // Online: enviar inmediatamente
        return await apiService.recordGpsLocation(locationData);
      } else {
        // Offline: agregar a cola
        console.log('📥 Agregando ubicación GPS a cola offline...');
        
        const actionId = await offlineQueueService.addAction(
          'RECORD_GPS_LOCATION',
          { ...locationData, userId },
          { priority: 'medium', maxRetries: 5 }
        );

        return {
          success: true,
          offline: true,
          actionId,
          message: 'Ubicación guardada offline - se sincronizará automáticamente'
        };
      }
    } catch (error) {
      console.error('❌ Error registrando ubicación GPS:', error);
      throw error;
    }
  }

  /**
   * Registrar múltiples ubicaciones GPS (con cola offline)
   */
  async recordBatchGpsLocations(locations: any[], userId?: string | number) {
    try {
      if (this.isOnlineMode) {
        // Online: enviar inmediatamente
        return await apiService.recordBatchGpsLocations(locations);
      } else {
        // Offline: agregar a cola
        console.log(`📥 Agregando ${locations.length} ubicaciones GPS a cola offline...`);
        
        const actionId = await offlineQueueService.addAction(
          'BATCH_GPS_LOCATIONS',
          { locations, userId },
          { priority: 'medium', maxRetries: 5 }
        );

        return {
          success: true,
          offline: true,
          actionId,
          count: locations.length,
          message: `${locations.length} ubicaciones guardadas offline - se sincronizarán automáticamente`
        };
      }
    } catch (error) {
      console.error('❌ Error registrando ubicaciones GPS batch:', error);
      throw error;
    }
  }

  // ===========================================
  // MÉTODOS DE UTILIDAD
  // ===========================================

  /**
   * Limpiar cache de un usuario específico
   */
  async clearUserCache(userId: string | number) {
    try {
      const keys = [
        `circuits_${userId}`,
        `pdvs_today_${userId}`,
        `stats_${userId}_today`,
        `stats_${userId}_week`,
        `stats_${userId}_month`,
        `session_${userId}`
      ];

      for (const key of keys) {
        await cacheService.remove(key);
      }

      console.log(`🧹 Cache limpiado para usuario: ${userId}`);
    } catch (error) {
      console.error('❌ Error limpiando cache de usuario:', error);
    }
  }

  /**
   * Verificar si hay datos en cache para un usuario
   */
  async hasUserDataCached(userId: string | number): Promise<boolean> {
    try {
      const keys = [
        `circuits_${userId}`,
        `pdvs_today_${userId}`,
        `stats_${userId}_today`,
        `session_${userId}`
      ];

      for (const key of keys) {
        const hasData = await cacheService.has(key);
        if (hasData) return true;
      }

      return false;
    } catch (error) {
      console.error('❌ Error verificando cache de usuario:', error);
      return false;
    }
  }

  /**
   * Obtener estadísticas de uso offline
   */
  async getOfflineUsageStats() {
    try {
      const [queueStats, cacheStats] = await Promise.all([
        offlineQueueService.getQueueStats(),
        cacheService.getCacheStats()
      ]);

      return {
        queue: queueStats,
        cache: cacheStats,
        isOnlineMode: this.isOnlineMode
      };
    } catch (error) {
      console.error('❌ Error obteniendo estadísticas offline:', error);
      return null;
    }
  }
}

// Instancia singleton
export const offlineApiService = new OfflineApiService();
export default offlineApiService;
