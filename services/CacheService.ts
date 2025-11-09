import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CacheItem<T = any> {
  data: T;
  timestamp: number;
  expiresAt?: number;
  version: string;
  key: string;
}

export interface CacheOptions {
  ttl?: number; // Time to live en milisegundos
  version?: string;
  skipExpiry?: boolean;
}

class CacheService {
  private readonly CACHE_PREFIX = 'cache_';
  private readonly DEFAULT_TTL = 30 * 60 * 1000; // 30 minutos
  private readonly CACHE_VERSION = '1.0';

  constructor() {
    this.initializeCache();
  }

  private async initializeCache() {
    try {
      await this.cleanExpiredItems();
      console.log('✅ Cache service inicializado');
    } catch (error) {
      console.error('❌ Error inicializando cache:', error);
    }
  }

  /**
   * Guardar datos en cache
   */
  async set<T>(key: string, data: T, options: CacheOptions = {}): Promise<void> {
    try {
      const now = Date.now();
      const ttl = options.ttl || this.DEFAULT_TTL;
      
      const cacheItem: CacheItem<T> = {
        data,
        timestamp: now,
        expiresAt: options.skipExpiry ? undefined : now + ttl,
        version: options.version || this.CACHE_VERSION,
        key,
      };

      const cacheKey = this.getCacheKey(key);
      await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheItem));

      console.log(`💾 Datos guardados en cache: ${key}`, {
        size: JSON.stringify(data).length,
        expiresIn: options.skipExpiry ? 'Never' : `${Math.round(ttl / 1000)}s`
      });
    } catch (error) {
      console.error(`❌ Error guardando en cache (${key}):`, error);
      throw error;
    }
  }

  /**
   * Obtener datos del cache
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const cacheKey = this.getCacheKey(key);
      const cached = await AsyncStorage.getItem(cacheKey);

      if (!cached) {
        console.log(`📭 Cache miss: ${key}`);
        return null;
      }

      const cacheItem: CacheItem<T> = JSON.parse(cached);

      // Verificar expiración
      if (cacheItem.expiresAt && Date.now() > cacheItem.expiresAt) {
        console.log(`⏰ Cache expirado: ${key}`);
        await this.remove(key);
        return null;
      }

      // Verificar versión
      if (cacheItem.version !== this.CACHE_VERSION) {
        console.log(`🔄 Versión de cache obsoleta: ${key}`);
        await this.remove(key);
        return null;
      }

      console.log(`💾 Cache hit: ${key}`);
      return cacheItem.data;
    } catch (error) {
      console.error(`❌ Error obteniendo del cache (${key}):`, error);
      return null;
    }
  }

  /**
   * Verificar si existe en cache y no ha expirado
   */
  async has(key: string): Promise<boolean> {
    try {
      const data = await this.get(key);
      return data !== null;
    } catch (error) {
      console.error(`❌ Error verificando cache (${key}):`, error);
      return false;
    }
  }

  /**
   * Remover item del cache
   */
  async remove(key: string): Promise<void> {
    try {
      const cacheKey = this.getCacheKey(key);
      await AsyncStorage.removeItem(cacheKey);
      console.log(`🗑️ Removido del cache: ${key}`);
    } catch (error) {
      console.error(`❌ Error removiendo del cache (${key}):`, error);
    }
  }

  /**
   * Obtener o establecer (get or set pattern)
   */
  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    try {
      // Intentar obtener del cache primero
      const cached = await this.get<T>(key);
      if (cached !== null) {
        return cached;
      }

      // Si no está en cache, obtener datos frescos
      console.log(`🔄 Fetching fresh data for: ${key}`);
      const freshData = await fetcher();

      // Guardar en cache
      await this.set(key, freshData, options);

      return freshData;
    } catch (error) {
      console.error(`❌ Error en getOrSet (${key}):`, error);
      throw error;
    }
  }

  /**
   * Cache específico para datos de usuario
   */
  async cacheUserData(userId: string | number, data: any): Promise<void> {
    await this.set(`user_${userId}`, data, {
      ttl: 60 * 60 * 1000, // 1 hora
      skipExpiry: false
    });
  }

  async getUserData(userId: string | number): Promise<any | null> {
    return await this.get(`user_${userId}`);
  }

  /**
   * Cache específico para circuitos
   */
  async cacheCircuits(userId: string | number, circuits: any[]): Promise<void> {
    await this.set(`circuits_${userId}`, circuits, {
      ttl: 2 * 60 * 60 * 1000, // 2 horas
      skipExpiry: false
    });
  }

  async getCircuits(userId: string | number): Promise<any[] | null> {
    return await this.get(`circuits_${userId}`);
  }

  /**
   * Cache específico para PDVs del día
   */
  async cacheTodayPdvs(userId: string | number, pdvs: any[]): Promise<void> {
    const today = new Date().toDateString();
    await this.set(`pdvs_${userId}_${today}`, pdvs, {
      ttl: 60 * 60 * 1000, // 1 hora
      skipExpiry: false
    });
  }

  async getTodayPdvs(userId: string | number): Promise<any[] | null> {
    const today = new Date().toDateString();
    return await this.get(`pdvs_${userId}_${today}`);
  }

  /**
   * Cache específico para estadísticas
   */
  async cacheUserStats(userId: string | number, stats: any): Promise<void> {
    await this.set(`stats_${userId}`, stats, {
      ttl: 15 * 60 * 1000, // 15 minutos
      skipExpiry: false
    });
  }

  async getUserStats(userId: string | number): Promise<any | null> {
    return await this.get(`stats_${userId}`);
  }

  /**
   * Cache para jornada actual
   */
  async cacheCurrentSession(userId: string | number, session: any): Promise<void> {
    await this.set(`session_${userId}`, session, {
      ttl: 5 * 60 * 1000, // 5 minutos (datos críticos)
      skipExpiry: false
    });
  }

  async getCurrentSession(userId: string | number): Promise<any | null> {
    return await this.get(`session_${userId}`);
  }

  /**
   * Limpiar items expirados
   */
  async cleanExpiredItems(): Promise<number> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      let cleanedCount = 0;
      const now = Date.now();

      for (const key of cacheKeys) {
        try {
          const cached = await AsyncStorage.getItem(key);
          if (cached) {
            const cacheItem: CacheItem = JSON.parse(cached);
            
            // Verificar expiración o versión
            if (
              (cacheItem.expiresAt && now > cacheItem.expiresAt) ||
              (cacheItem.version !== this.CACHE_VERSION)
            ) {
              await AsyncStorage.removeItem(key);
              cleanedCount++;
            }
          }
        } catch (error) {
          // Si hay error parseando, remover el item corrupto
          await AsyncStorage.removeItem(key);
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        console.log(`🧹 Cache limpiado: ${cleanedCount} items removidos`);
      }

      return cleanedCount;
    } catch (error) {
      console.error('❌ Error limpiando cache:', error);
      return 0;
    }
  }

  /**
   * Obtener estadísticas del cache
   */
  async getCacheStats(): Promise<{
    totalItems: number;
    totalSize: number;
    expiredItems: number;
    itemsByType: Record<string, number>;
  }> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      const stats = {
        totalItems: cacheKeys.length,
        totalSize: 0,
        expiredItems: 0,
        itemsByType: {} as Record<string, number>
      };

      const now = Date.now();

      for (const key of cacheKeys) {
        try {
          const cached = await AsyncStorage.getItem(key);
          if (cached) {
            stats.totalSize += cached.length;
            
            const cacheItem: CacheItem = JSON.parse(cached);
            
            // Contar expirados
            if (cacheItem.expiresAt && now > cacheItem.expiresAt) {
              stats.expiredItems++;
            }

            // Contar por tipo
            const type = key.split('_')[1] || 'unknown';
            stats.itemsByType[type] = (stats.itemsByType[type] || 0) + 1;
          }
        } catch (error) {
          // Item corrupto
          stats.expiredItems++;
        }
      }

      return stats;
    } catch (error) {
      console.error('❌ Error obteniendo estadísticas de cache:', error);
      return {
        totalItems: 0,
        totalSize: 0,
        expiredItems: 0,
        itemsByType: {}
      };
    }
  }

  /**
   * Limpiar todo el cache
   */
  async clearAll(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      await AsyncStorage.multiRemove(cacheKeys);
      console.log(`🗑️ Cache limpiado completamente: ${cacheKeys.length} items removidos`);
    } catch (error) {
      console.error('❌ Error limpiando cache completamente:', error);
    }
  }

  // Métodos privados

  private getCacheKey(key: string): string {
    return `${this.CACHE_PREFIX}${key}`;
  }
}

// Instancia singleton
export const cacheService = new CacheService();
export default cacheService;
