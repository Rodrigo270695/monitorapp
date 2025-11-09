import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useNetworkStatus } from './useNetworkStatus';
import { offlineQueueService, OfflineActionType } from '../services/OfflineQueueService';
import { cacheService } from '../services/CacheService';
import { syncService, SyncResult, SyncProgress } from '../services/SyncService';
import { useAuth } from './useAuth';

export interface OfflineContextType {
  // Estado de conectividad
  isOnline: boolean;
  isOffline: boolean;
  connectionType: string;
  
  // Cola offline
  pendingActions: number;
  queueStats: any;
  
  // Sincronización
  isSyncing: boolean;
  syncProgress: SyncProgress;
  lastSyncResult?: SyncResult;
  
  // Métodos
  addOfflineAction: (type: OfflineActionType, data: any, options?: any) => Promise<string>;
  syncNow: () => Promise<SyncResult>;
  syncHighPriority: () => Promise<SyncResult>;
  clearOfflineData: () => Promise<void>;
  
  // Cache
  getCachedData: <T>(key: string) => Promise<T | null>;
  setCachedData: <T>(key: string, data: T, options?: any) => Promise<void>;
  
  // Estadísticas
  getOfflineStats: () => Promise<any>;
}

const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

interface OfflineProviderProps {
  children: ReactNode;
  autoSync?: boolean;
  syncInterval?: number;
}

export function OfflineProvider({ 
  children, 
  autoSync = true, 
  syncInterval = 30000 // 30 segundos por defecto
}: OfflineProviderProps) {
  const { isOnline, isOffline, type: connectionType } = useNetworkStatus();
  const { user } = useAuth();
  
  // Estado de cola offline
  const [pendingActions, setPendingActions] = useState(0);
  const [queueStats, setQueueStats] = useState<any>({});
  
  // Estado de sincronización
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<SyncProgress>({
    total: 0,
    processed: 0,
    isRunning: false
  });
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult>();
  
  // Efecto para monitorear cambios de conectividad
  useEffect(() => {
    if (isOnline && autoSync) {
      console.log('🌐 Conectividad restaurada - iniciando sincronización automática...');
      handleAutoSync();
    }
  }, [isOnline, autoSync]);

  // Efecto para actualizar estadísticas de cola
  useEffect(() => {
    updateQueueStats();
    
    const interval = setInterval(updateQueueStats, 10000); // Cada 10 segundos
    return () => clearInterval(interval);
  }, []);

  // Efecto para sincronización automática periódica
  useEffect(() => {
    if (!autoSync || !isOnline) return;

    const interval = setInterval(() => {
      if (!isSyncing && pendingActions > 0) {
        console.log('⏰ Sincronización automática periódica...');
        handleAutoSync();
      }
    }, syncInterval);

    return () => clearInterval(interval);
  }, [autoSync, isOnline, isSyncing, pendingActions, syncInterval]);

  // Suscribirse a progreso de sincronización
  useEffect(() => {
    const unsubscribe = syncService.onSyncProgress((progress) => {
      setSyncProgress(progress);
      setIsSyncing(progress.isRunning);
    });

    return unsubscribe;
  }, []);

  // Actualizar estadísticas de cola
  const updateQueueStats = async () => {
    try {
      const stats = await offlineQueueService.getQueueStats();
      setQueueStats(stats);
      setPendingActions(stats.pending);
    } catch (error) {
      console.error('❌ Error actualizando estadísticas de cola:', error);
    }
  };

  // Sincronización automática inteligente
  const handleAutoSync = async () => {
    try {
      if (isSyncing) return;

      const stats = await offlineQueueService.getQueueStats();
      
      if (stats.pending === 0) {
        console.log('✅ No hay acciones pendientes para sincronizar');
        return;
      }

      // Decidir tipo de sincronización basado en cantidad y conectividad
      let syncResult: SyncResult;
      
      if (stats.byPriority.high > 0) {
        // Si hay acciones de alta prioridad, sincronizar solo esas primero
        console.log('⚡ Sincronizando acciones de alta prioridad...');
        syncResult = await syncService.syncHighPriority();
      } else if (stats.pending <= 10 || connectionType === 'wifi') {
        // Si hay pocas acciones o estamos en WiFi, sincronizar todo
        console.log('🔄 Sincronización completa...');
        syncResult = await syncService.syncAll();
      } else {
        // En datos móviles con muchas acciones, solo alta prioridad
        console.log('📶 Datos móviles: solo alta prioridad...');
        syncResult = await syncService.syncHighPriority();
      }

      setLastSyncResult(syncResult);
      await updateQueueStats();

      console.log('✅ Sincronización automática completada:', {
        processed: syncResult.processed,
        failed: syncResult.failed,
        duration: syncResult.duration
      });

    } catch (error) {
      console.error('❌ Error en sincronización automática:', error);
    }
  };

  // Agregar acción a la cola offline
  const addOfflineAction = async (
    type: OfflineActionType,
    data: any,
    options: any = {}
  ): Promise<string> => {
    try {
      // Agregar userId automáticamente si está disponible
      const enrichedData = {
        ...data,
        userId: data.userId || user?.id || 'unknown'
      };

      const actionId = await offlineQueueService.addAction(type, enrichedData, options);
      
      // Actualizar estadísticas
      await updateQueueStats();
      
      // Si estamos online, intentar sincronizar inmediatamente acciones de alta prioridad
      if (isOnline && (options.priority === 'high' || !options.priority)) {
        setTimeout(() => {
          if (!isSyncing) {
            handleAutoSync();
          }
        }, 1000); // Pequeño delay para permitir batch de acciones
      }

      return actionId;
    } catch (error) {
      console.error('❌ Error agregando acción offline:', error);
      throw error;
    }
  };

  // Sincronizar ahora (manual)
  const syncNow = async (): Promise<SyncResult> => {
    try {
      if (!isOnline) {
        throw new Error('No hay conectividad para sincronizar');
      }

      console.log('🚀 Sincronización manual iniciada...');
      const result = await syncService.syncAll();
      
      setLastSyncResult(result);
      await updateQueueStats();
      
      return result;
    } catch (error) {
      console.error('❌ Error en sincronización manual:', error);
      throw error;
    }
  };

  // Sincronizar solo alta prioridad
  const syncHighPriority = async (): Promise<SyncResult> => {
    try {
      if (!isOnline) {
        throw new Error('No hay conectividad para sincronizar');
      }

      console.log('⚡ Sincronización de alta prioridad manual...');
      const result = await syncService.syncHighPriority();
      
      setLastSyncResult(result);
      await updateQueueStats();
      
      return result;
    } catch (error) {
      console.error('❌ Error en sincronización de alta prioridad:', error);
      throw error;
    }
  };

  // Limpiar todos los datos offline
  const clearOfflineData = async (): Promise<void> => {
    try {
      console.log('🗑️ Limpiando datos offline...');
      
      await Promise.all([
        offlineQueueService.clearQueue(),
        cacheService.clearAll()
      ]);
      
      await updateQueueStats();
      
      console.log('✅ Datos offline limpiados');
    } catch (error) {
      console.error('❌ Error limpiando datos offline:', error);
      throw error;
    }
  };

  // Obtener datos del cache
  const getCachedData = async <T>(key: string): Promise<T | null> => {
    try {
      return await cacheService.get<T>(key);
    } catch (error) {
      console.error(`❌ Error obteniendo datos del cache (${key}):`, error);
      return null;
    }
  };

  // Guardar datos en cache
  const setCachedData = async <T>(key: string, data: T, options: any = {}): Promise<void> => {
    try {
      await cacheService.set(key, data, options);
    } catch (error) {
      console.error(`❌ Error guardando en cache (${key}):`, error);
      throw error;
    }
  };

  // Obtener estadísticas completas
  const getOfflineStats = async () => {
    try {
      return await syncService.getSyncStats();
    } catch (error) {
      console.error('❌ Error obteniendo estadísticas offline:', error);
      return null;
    }
  };

  const contextValue: OfflineContextType = {
    // Estado de conectividad
    isOnline,
    isOffline,
    connectionType,
    
    // Cola offline
    pendingActions,
    queueStats,
    
    // Sincronización
    isSyncing,
    syncProgress,
    lastSyncResult,
    
    // Métodos
    addOfflineAction,
    syncNow,
    syncHighPriority,
    clearOfflineData,
    
    // Cache
    getCachedData,
    setCachedData,
    
    // Estadísticas
    getOfflineStats,
  };

  return (
    <OfflineContext.Provider value={contextValue}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextType {
  const context = useContext(OfflineContext);
  if (context === undefined) {
    throw new Error('useOffline debe usarse dentro de OfflineProvider');
  }
  return context;
}

export default useOffline;
