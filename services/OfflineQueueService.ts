import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/Config';

export interface OfflineAction {
  id: string;
  type: OfflineActionType;
  data: any;
  timestamp: string;
  retries: number;
  maxRetries: number;
  priority: 'high' | 'medium' | 'low';
  requiresAuth: boolean;
  createdAt: string;
  lastAttempt?: string;
  error?: string;
}

export type OfflineActionType =
  // Jornadas laborales
  | 'START_WORKING_SESSION'
  | 'END_WORKING_SESSION'
  | 'PAUSE_WORKING_SESSION'
  | 'RESUME_WORKING_SESSION'
  
  // GPS Tracking
  | 'RECORD_GPS_LOCATION'
  | 'BATCH_GPS_LOCATIONS'
  
  // Visitas PDV
  | 'START_PDV_VISIT'
  | 'END_PDV_VISIT'
  | 'UPLOAD_VISIT_PHOTO'
  
  // Datos generales
  | 'UPDATE_USER_STATS'
  | 'SYNC_OFFLINE_DATA';

class OfflineQueueService {
  private readonly QUEUE_KEY = STORAGE_KEYS.OFFLINE_QUEUE || 'offline_queue';
  private readonly MAX_QUEUE_SIZE = 1000;
  private processingQueue = false;

  constructor() {
    this.initializeQueue();
  }

  private async initializeQueue() {
    try {
      // Verificar si existe la cola, si no, crearla
      const existingQueue = await AsyncStorage.getItem(this.QUEUE_KEY);
      if (!existingQueue) {
        await AsyncStorage.setItem(this.QUEUE_KEY, JSON.stringify([]));
        console.log('✅ Cola offline inicializada');
      }
    } catch (error) {
      console.error('❌ Error inicializando cola offline:', error);
    }
  }

  /**
   * Agregar acción a la cola offline
   */
  async addAction(
    type: OfflineActionType,
    data: any,
    options: {
      priority?: 'high' | 'medium' | 'low';
      maxRetries?: number;
      requiresAuth?: boolean;
    } = {}
  ): Promise<string> {
    try {
      const actionId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const now = new Date().toISOString();

      const action: OfflineAction = {
        id: actionId,
        type,
        data,
        timestamp: now,
        retries: 0,
        maxRetries: options.maxRetries || this.getDefaultMaxRetries(type),
        priority: options.priority || this.getDefaultPriority(type),
        requiresAuth: options.requiresAuth !== false, // Por defecto requiere auth
        createdAt: now,
      };

      const queue = await this.getQueue();
      
      // Verificar límite de cola
      if (queue.length >= this.MAX_QUEUE_SIZE) {
        console.warn('⚠️ Cola offline llena, removiendo acciones antiguas');
        await this.cleanOldActions();
      }

      // Insertar según prioridad
      const insertIndex = this.findInsertIndex(queue, action.priority);
      queue.splice(insertIndex, 0, action);

      await this.saveQueue(queue);

      console.log(`📥 Acción agregada a cola offline: ${type}`, {
        id: actionId,
        priority: action.priority,
        queueSize: queue.length
      });

      return actionId;
    } catch (error) {
      console.error('❌ Error agregando acción a cola offline:', error);
      throw error;
    }
  }

  /**
   * Obtener toda la cola
   */
  async getQueue(): Promise<OfflineAction[]> {
    try {
      const queueData = await AsyncStorage.getItem(this.QUEUE_KEY);
      return queueData ? JSON.parse(queueData) : [];
    } catch (error) {
      console.error('❌ Error obteniendo cola offline:', error);
      return [];
    }
  }

  /**
   * Obtener acciones pendientes por prioridad
   */
  async getPendingActions(priority?: 'high' | 'medium' | 'low'): Promise<OfflineAction[]> {
    const queue = await this.getQueue();
    
    let filtered = queue.filter(action => action.retries < action.maxRetries);
    
    if (priority) {
      filtered = filtered.filter(action => action.priority === priority);
    }

    // Ordenar por prioridad y timestamp
    return filtered.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      const aPriority = priorityOrder[a.priority];
      const bPriority = priorityOrder[b.priority];
      
      if (aPriority !== bPriority) {
        return bPriority - aPriority; // Prioridad mayor primero
      }
      
      return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(); // Más antiguo primero
    });
  }

  /**
   * Marcar acción como completada y remover de la cola
   */
  async completeAction(actionId: string): Promise<void> {
    try {
      const queue = await this.getQueue();
      const filteredQueue = queue.filter(action => action.id !== actionId);
      
      await this.saveQueue(filteredQueue);
      
      console.log(`✅ Acción completada y removida de cola: ${actionId}`);
    } catch (error) {
      console.error('❌ Error completando acción:', error);
    }
  }

  /**
   * Marcar acción como fallida e incrementar reintentos
   */
  async failAction(actionId: string, error: string): Promise<void> {
    try {
      const queue = await this.getQueue();
      const actionIndex = queue.findIndex(action => action.id === actionId);
      
      if (actionIndex !== -1) {
        const action = queue[actionIndex];
        action.retries += 1;
        action.lastAttempt = new Date().toISOString();
        action.error = error;

        if (action.retries >= action.maxRetries) {
          console.warn(`❌ Acción alcanzó máximo de reintentos: ${action.type}`, {
            id: actionId,
            retries: action.retries,
            error
          });
        }

        await this.saveQueue(queue);
      }
    } catch (error) {
      console.error('❌ Error marcando acción como fallida:', error);
    }
  }

  /**
   * Obtener estadísticas de la cola
   */
  async getQueueStats(): Promise<{
    total: number;
    pending: number;
    failed: number;
    byPriority: { high: number; medium: number; low: number };
    byType: Record<string, number>;
  }> {
    const queue = await this.getQueue();
    
    const stats = {
      total: queue.length,
      pending: 0,
      failed: 0,
      byPriority: { high: 0, medium: 0, low: 0 },
      byType: {} as Record<string, number>
    };

    queue.forEach(action => {
      // Contar por estado
      if (action.retries >= action.maxRetries) {
        stats.failed++;
      } else {
        stats.pending++;
      }

      // Contar por prioridad
      stats.byPriority[action.priority]++;

      // Contar por tipo
      stats.byType[action.type] = (stats.byType[action.type] || 0) + 1;
    });

    return stats;
  }

  /**
   * Limpiar acciones antiguas y fallidas
   */
  async cleanOldActions(): Promise<number> {
    try {
      const queue = await this.getQueue();
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const cleanedQueue = queue.filter(action => {
        const actionDate = new Date(action.createdAt);
        const isRecent = actionDate > oneDayAgo;
        const canRetry = action.retries < action.maxRetries;
        
        return isRecent && canRetry;
      });

      const removedCount = queue.length - cleanedQueue.length;
      
      if (removedCount > 0) {
        await this.saveQueue(cleanedQueue);
        console.log(`🧹 Limpieza de cola: ${removedCount} acciones removidas`);
      }

      return removedCount;
    } catch (error) {
      console.error('❌ Error limpiando cola:', error);
      return 0;
    }
  }

  /**
   * Limpiar toda la cola (usar con cuidado)
   */
  async clearQueue(): Promise<void> {
    try {
      await AsyncStorage.setItem(this.QUEUE_KEY, JSON.stringify([]));
      console.log('🗑️ Cola offline limpiada completamente');
    } catch (error) {
      console.error('❌ Error limpiando cola:', error);
    }
  }

  // Métodos privados

  private async saveQueue(queue: OfflineAction[]): Promise<void> {
    await AsyncStorage.setItem(this.QUEUE_KEY, JSON.stringify(queue));
  }

  private findInsertIndex(queue: OfflineAction[], priority: 'high' | 'medium' | 'low'): number {
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    const targetPriority = priorityOrder[priority];

    for (let i = 0; i < queue.length; i++) {
      const currentPriority = priorityOrder[queue[i].priority];
      if (currentPriority < targetPriority) {
        return i;
      }
    }

    return queue.length; // Insertar al final
  }

  private getDefaultPriority(type: OfflineActionType): 'high' | 'medium' | 'low' {
    const highPriority: OfflineActionType[] = [
      'START_WORKING_SESSION',
      'END_WORKING_SESSION',
      'START_PDV_VISIT',
      'END_PDV_VISIT'
    ];

    const mediumPriority: OfflineActionType[] = [
      'RECORD_GPS_LOCATION',
      'UPLOAD_VISIT_PHOTO'
    ];

    if (highPriority.includes(type)) return 'high';
    if (mediumPriority.includes(type)) return 'medium';
    return 'low';
  }

  private getDefaultMaxRetries(type: OfflineActionType): number {
    const criticalActions: OfflineActionType[] = [
      'START_WORKING_SESSION',
      'END_WORKING_SESSION',
      'START_PDV_VISIT',
      'END_PDV_VISIT'
    ];

    return criticalActions.includes(type) ? 10 : 5;
  }
}

// Instancia singleton
export const offlineQueueService = new OfflineQueueService();
export default offlineQueueService;
