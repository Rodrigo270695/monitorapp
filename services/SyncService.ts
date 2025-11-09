import { apiService } from './ApiService';
import { cacheService } from './CacheService';
import { OfflineAction, offlineQueueService } from './OfflineQueueService';

export interface SyncResult {
  success: boolean;
  processed: number;
  failed: number;
  errors: string[];
  duration: number;
}

export interface SyncProgress {
  total: number;
  processed: number;
  current?: OfflineAction;
  isRunning: boolean;
}

class SyncService {
  private isSyncing = false;
  private syncListeners: ((progress: SyncProgress) => void)[] = [];
  private currentSyncProgress: SyncProgress = {
    total: 0,
    processed: 0,
    isRunning: false
  };

  constructor() {
    this.initializeSyncService();
  }

  private initializeSyncService() {
    console.log('🔄 Sync Service inicializado');
  }

  /**
   * Sincronizar todas las acciones pendientes
   */
  async syncAll(forceSync = false): Promise<SyncResult> {
    if (this.isSyncing && !forceSync) {
      console.log('⚠️ Sincronización ya en progreso');
      return {
        success: false,
        processed: 0,
        failed: 0,
        errors: ['Sincronización ya en progreso'],
        duration: 0
      };
    }

    const startTime = Date.now();
    this.isSyncing = true;

    try {
      console.log('🚀 Iniciando sincronización completa...');

      // Obtener acciones pendientes ordenadas por prioridad
      const pendingActions = await offlineQueueService.getPendingActions();

      if (pendingActions.length === 0) {
        console.log('✅ No hay acciones pendientes para sincronizar');
        return {
          success: true,
          processed: 0,
          failed: 0,
          errors: [],
          duration: Date.now() - startTime
        };
      }

      // Inicializar progreso
      this.currentSyncProgress = {
        total: pendingActions.length,
        processed: 0,
        isRunning: true
      };
      this.notifyProgress();

      const result: SyncResult = {
        success: true,
        processed: 0,
        failed: 0,
        errors: [],
        duration: 0
      };

      // Procesar cada acción
      for (const action of pendingActions) {
        this.currentSyncProgress.current = action;
        this.notifyProgress();

        try {
          const actionResult = await this.processAction(action);
          if (actionResult.success) {
            await offlineQueueService.completeAction(action.id);
            result.processed++;
            console.log(`✅ Acción sincronizada: ${action.type} (${action.id})`);
          } else {
            await offlineQueueService.failAction(action.id, actionResult.error || 'Unknown error');
            result.failed++;
            result.errors.push(`${action.type}: ${actionResult.error}`);
            console.error(`❌ Error sincronizando: ${action.type}`, actionResult.error);
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          await offlineQueueService.failAction(action.id, errorMessage);
          result.failed++;
          result.errors.push(`${action.type}: ${errorMessage}`);
          console.error(`❌ Error procesando acción: ${action.type}`, error);
        }

        this.currentSyncProgress.processed++;
        this.notifyProgress();

        // Pequeña pausa para no saturar el servidor
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      result.duration = Date.now() - startTime;
      result.success = result.failed === 0;

      console.log('🎯 Sincronización completada:', {
        processed: result.processed,
        failed: result.failed,
        duration: `${result.duration}ms`
      });

      // Limpiar acciones antiguas después de sincronizar
      await offlineQueueService.cleanOldActions();

      return result;

    } catch (error) {
      console.error('❌ Error en sincronización completa:', error);
      return {
        success: false,
        processed: 0,
        failed: 0,
        errors: [error instanceof Error ? error.message : String(error)],
        duration: Date.now() - startTime
      };
    } finally {
      this.isSyncing = false;
      this.currentSyncProgress.isRunning = false;
      this.notifyProgress();
    }
  }

  /**
   * Sincronizar solo acciones de alta prioridad
   */
  async syncHighPriority(): Promise<SyncResult> {
    console.log('⚡ Sincronizando acciones de alta prioridad...');
    
    const highPriorityActions = await offlineQueueService.getPendingActions('high');
    
    if (highPriorityActions.length === 0) {
      return {
        success: true,
        processed: 0,
        failed: 0,
        errors: [],
        duration: 0
      };
    }

    // Usar el mismo método pero solo con acciones de alta prioridad
    const startTime = Date.now();
    const result: SyncResult = {
      success: true,
      processed: 0,
      failed: 0,
      errors: [],
      duration: 0
    };

    for (const action of highPriorityActions) {
      try {
        const actionResult = await this.processAction(action);
        if (actionResult.success) {
          await offlineQueueService.completeAction(action.id);
          result.processed++;
        } else {
          await offlineQueueService.failAction(action.id, actionResult.error || 'Unknown error');
          result.failed++;
          result.errors.push(`${action.type}: ${actionResult.error}`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        await offlineQueueService.failAction(action.id, errorMessage);
        result.failed++;
        result.errors.push(`${action.type}: ${errorMessage}`);
      }
    }

    result.duration = Date.now() - startTime;
    result.success = result.failed === 0;

    console.log(`⚡ Sincronización de alta prioridad completada: ${result.processed} procesadas`);

    return result;
  }

  /**
   * Procesar una acción específica
   */
  private async processAction(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      console.log(`🔄 Procesando acción: ${action.type}`);

      switch (action.type) {
        case 'START_WORKING_SESSION':
          return await this.processStartWorkingSession(action);
        
        case 'END_WORKING_SESSION':
          return await this.processEndWorkingSession(action);
        
        case 'RECORD_GPS_LOCATION':
          return await this.processGpsLocation(action);
        
        case 'BATCH_GPS_LOCATIONS':
          return await this.processBatchGpsLocations(action);
        
        case 'START_PDV_VISIT':
          return await this.processStartPdvVisit(action);
        
        case 'END_PDV_VISIT':
          return await this.processEndPdvVisit(action);
        
        case 'UPLOAD_VISIT_PHOTO':
          return await this.processUploadVisitPhoto(action);
        
        default:
          return { success: false, error: `Tipo de acción no soportado: ${action.type}` };
      }
    } catch (error) {
      console.error(`❌ Error procesando acción ${action.type}:`, error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  }

  // Procesadores específicos para cada tipo de acción

  private async processStartWorkingSession(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.startWorkingSession(
        action.data.latitude,
        action.data.longitude,
        action.data.accuracy
      );
      
      if (response.success) {
        // Actualizar cache con la nueva sesión
        await cacheService.cacheCurrentSession(action.data.userId, response.data);
        return { success: true };
      } else {
        return { success: false, error: response.message || 'Error iniciando sesión' };
      }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async processEndWorkingSession(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.endWorkingSession(
        action.data.latitude,
        action.data.longitude,
        action.data.accuracy
      );
      
      if (response.success) {
        // Limpiar sesión del cache
        await cacheService.remove(`session_${action.data.userId}`);
        return { success: true };
      } else {
        return { success: false, error: response.message || 'Error finalizando sesión' };
      }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async processGpsLocation(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.recordGpsLocation(action.data);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async processBatchGpsLocations(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.recordBatchGpsLocations(action.data.locations);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async processStartPdvVisit(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.startPdvVisit(
        action.data.pdvId,
        action.data.latitude,
        action.data.longitude,
        action.data.distanceToPdv,
        Boolean(action.data.isMockLocation)
      );
      
      if (response.success) {
        return { success: true };
      } else {
        return { success: false, error: response.message || 'Error iniciando visita' };
      }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async processEndPdvVisit(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.endPdvVisit(
        action.data.visitId,
        action.data.latitude,
        action.data.longitude,
        action.data.notes,
        action.data.visitData,
        Boolean(action.data.isMockLocation)
      );
      
      if (response.success) {
        return { success: true };
      } else {
        return { success: false, error: response.message || 'Error finalizando visita' };
      }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async processUploadVisitPhoto(action: OfflineAction): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiService.uploadVisitPhoto(
        action.data.visitId,
        action.data.photoUri
      );
      
      if (response.success) {
        return { success: true };
      } else {
        return { success: false, error: response.message || 'Error subiendo foto' };
      }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  /**
   * Suscribirse a actualizaciones de progreso
   */
  onSyncProgress(listener: (progress: SyncProgress) => void): () => void {
    this.syncListeners.push(listener);
    
    // Retornar función para desuscribirse
    return () => {
      const index = this.syncListeners.indexOf(listener);
      if (index > -1) {
        this.syncListeners.splice(index, 1);
      }
    };
  }

  /**
   * Obtener progreso actual
   */
  getCurrentProgress(): SyncProgress {
    return { ...this.currentSyncProgress };
  }

  /**
   * Verificar si está sincronizando
   */
  isSyncRunning(): boolean {
    return this.isSyncing;
  }

  /**
   * Obtener estadísticas de sincronización
   */
  async getSyncStats(): Promise<{
    queueStats: any;
    cacheStats: any;
    lastSyncTime?: string;
  }> {
    const [queueStats, cacheStats] = await Promise.all([
      offlineQueueService.getQueueStats(),
      cacheService.getCacheStats()
    ]);

    // TODO: Implementar tracking de última sincronización
    const lastSyncTime = undefined;

    return {
      queueStats,
      cacheStats,
      lastSyncTime
    };
  }

  // Métodos privados

  private notifyProgress() {
    this.syncListeners.forEach(listener => {
      try {
        listener({ ...this.currentSyncProgress });
      } catch (error) {
        console.error('❌ Error notificando progreso de sync:', error);
      }
    });
  }
}

// Instancia singleton
export const syncService = new SyncService();
export default syncService;
