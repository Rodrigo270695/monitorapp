import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { STORAGE_KEYS } from '../constants/Config';
import { apiService } from './ApiService';

// Importaciones condicionales para evitar errores en web
let Location: any;
let TaskManager: any;

try {
  if (Platform.OS !== 'web') {
    Location = require('expo-location');
    TaskManager = require('expo-task-manager');
    console.log('✅ Módulos GPS cargados correctamente para móvil');
  } else {
    console.log('🌐 Modo web - usando APIs nativas del navegador');
  }
} catch (error) {
  console.error('❌ Error cargando módulos GPS:', error);
  // Módulos no disponibles - usar fallbacks
}

const LOCATION_TASK_NAME = 'background-location-task';
const GPS_UPDATE_INTERVAL = 30000; // 30 segundos
const GPS_MIN_DISTANCE = 10; // 10 metros mínimo para actualizar

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
  isMockLocation?: boolean;
}

class GpsTrackingService {
  private isTracking = false;
  private foregroundSubscription: any = null;
  private webTrackingInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.setupBackgroundTask();
  }

  // 🔧 Configurar tarea en background
  private setupBackgroundTask() {
    // Solo configurar en plataformas móviles
    if (Platform.OS !== 'web' && TaskManager) {
      TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: any) => {
        if (error) {
          console.error('❌ Error en GPS background:', error);
          return;
        }

        if (data) {
          const { locations } = data;
          console.log('📍 GPS Background actualizado:', locations.length, 'puntos');
          
          // Procesar cada ubicación
          for (const location of locations) {
            await this.processLocation(location);
          }
        }
      });
    }
  }

  // 📍 Procesar ubicación y enviar al servidor
  private async processLocation(location: Location.LocationObject) {
    try {
      const locationData: LocationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy || 0,
        speed: location.coords.speed || null,
        heading: location.coords.heading || null,
        isMockLocation: location.mocked || false
      };

      console.log('📡 Enviando GPS:', {
        lat: locationData.latitude.toFixed(6),
        lng: locationData.longitude.toFixed(6),
        accuracy: locationData.accuracy,
        mock: locationData.isMockLocation
      });

      // Enviar al servidor Laravel
      await apiService.recordGpsLocation(locationData);

      // Guardar última ubicación localmente
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_LOCATION, JSON.stringify(locationData));

    } catch (error) {
      console.error('❌ Error procesando GPS:', error);
      
      // Guardar offline para enviar después
      await this.saveOfflineLocation(location);
    }
  }

  // 💾 Guardar ubicación offline para enviar después
  private async saveOfflineLocation(location: Location.LocationObject) {
    try {
      const offlineLocations = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_LOCATIONS);
      const locations = offlineLocations ? JSON.parse(offlineLocations) : [];
      
      locations.push({
        ...location,
        timestamp: new Date().toISOString()
      });

      // Mantener solo las últimas 100 ubicaciones offline
      if (locations.length > 100) {
        locations.splice(0, locations.length - 100);
      }

      await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_LOCATIONS, JSON.stringify(locations));
      console.log('💾 GPS guardado offline, total:', locations.length);
    } catch (error) {
      console.error('❌ Error guardando GPS offline:', error);
    }
  }

  // 🚀 Iniciar tracking GPS
  async startTracking(): Promise<boolean> {
    try {
      console.log('🚀 Iniciando GPS tracking...');

      // Verificar que los módulos estén disponibles
      if (Platform.OS !== 'web' && (!Location || !TaskManager)) {
        console.error('❌ Módulos GPS no disponibles');
        return false;
      }

      // Verificar si estamos en web
      if (Platform.OS === 'web') {
        console.log('🌐 Iniciando GPS tracking web...');
        
        // Verificar soporte de geolocalización
        if (!navigator.geolocation) {
          console.error('❌ Geolocation no soportada en este navegador');
          return false;
        }
        
        // Solicitar permisos y obtener ubicación inicial
        try {
          const location = await this.getCurrentLocation();
          if (location) {
            this.isTracking = true;
            await AsyncStorage.setItem(STORAGE_KEYS.GPS_TRACKING_ACTIVE, 'true');
            
            // Iniciar tracking periódico para web
            this.startWebTracking();
            
            console.log('✅ GPS Tracking web iniciado');
            return true;
          }
        } catch (error) {
          console.error('❌ Error solicitando permisos GPS web:', error);
          return false;
        }
        
        return false;
      }

      // 1. Verificar permisos (solo en móvil)
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.error('❌ Permisos GPS denegados');
        return false;
      }

      const backgroundStatus = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus.status !== 'granted') {
        console.warn('⚠️ Permisos GPS background denegados - solo foreground');
      }

      // 2. Iniciar tracking en foreground
      this.foregroundSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: GPS_UPDATE_INTERVAL,
          distanceInterval: GPS_MIN_DISTANCE,
        },
        (location) => {
          this.processLocation(location);
        }
      );

      // 3. Iniciar tracking en background (si hay permisos)
      if (backgroundStatus.status === 'granted') {
        await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
          accuracy: Location.Accuracy.High,
          timeInterval: GPS_UPDATE_INTERVAL,
          distanceInterval: GPS_MIN_DISTANCE,
          foregroundService: {
            notificationTitle: 'MovilMacga - Tracking GPS',
            notificationBody: 'Seguimiento de vendedor activo',
          },
        });
        console.log('✅ GPS Background activado');
      }

      this.isTracking = true;
      await AsyncStorage.setItem(STORAGE_KEYS.GPS_TRACKING_ACTIVE, 'true');
      console.log('✅ GPS Tracking iniciado');
      return true;

    } catch (error) {
      console.error('❌ Error iniciando GPS:', error);
      return false;
    }
  }

  // ⏹️ Detener tracking GPS
  async stopTracking(): Promise<void> {
    try {
      console.log('⏹️ Deteniendo GPS tracking...');

      if (Platform.OS === 'web') {
        this.isTracking = false;
        await AsyncStorage.setItem(STORAGE_KEYS.GPS_TRACKING_ACTIVE, 'false');
        
        // Detener tracking web periódico
        if (this.webTrackingInterval) {
          clearInterval(this.webTrackingInterval);
          this.webTrackingInterval = null;
        }
        
        console.log('✅ GPS Tracking web detenido');
        return;
      }

      // Detener foreground
      if (this.foregroundSubscription) {
        this.foregroundSubscription.remove();
        this.foregroundSubscription = null;
      }

      // Detener background
      const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
      if (isRegistered) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }

      this.isTracking = false;
      await AsyncStorage.setItem(STORAGE_KEYS.GPS_TRACKING_ACTIVE, 'false');
      console.log('✅ GPS Tracking detenido');

    } catch (error) {
      console.error('❌ Error deteniendo GPS:', error);
    }
  }

  // 📍 Obtener ubicación actual
  async getCurrentLocation(): Promise<LocationData | null> {
    try {
      // Verificar que los módulos estén disponibles para móvil
      if (Platform.OS !== 'web' && !Location) {
        console.error('❌ Módulo Location no disponible');
        return null;
      }

      if (Platform.OS === 'web') {
        // Usar Geolocation API nativa del navegador
        return new Promise((resolve, reject) => {
          if (!navigator.geolocation) {
            console.log('🌐 Geolocation no soportada, usando ubicación por defecto');
            resolve({
              latitude: -12.0464,
              longitude: -77.0428,
              accuracy: 10,
              speed: null,
              heading: null,
              isMockLocation: true
            });
            return;
          }

          navigator.geolocation.getCurrentPosition(
            (position) => {
              const location = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy || 10,
                speed: position.coords.speed || null,
                heading: position.coords.heading || null,
                isMockLocation: false
              };
              
              console.log('🌐 Ubicación web obtenida:', location);
              AsyncStorage.setItem(STORAGE_KEYS.LAST_LOCATION, JSON.stringify(location));
              resolve(location);
            },
            (error) => {
              console.warn('⚠️ Error GPS web, usando ubicación por defecto:', error);
              // Fallback a ubicación corregida (Plus Code 64RM+GX2 Chiclayo)
              const fallbackLocation = {
                latitude: -6.7587, // Cerca del PDV real
                longitude: -79.8648,
                accuracy: 100,
                speed: null,
                heading: null,
                isMockLocation: true
              };
              AsyncStorage.setItem(STORAGE_KEYS.LAST_LOCATION, JSON.stringify(fallbackLocation));
              resolve(fallbackLocation);
            },
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 300000 // 5 minutos
            }
          );
        });
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Permisos GPS requeridos');
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy || 0,
        speed: location.coords.speed || null,
        heading: location.coords.heading || null,
        isMockLocation: location.mocked || false
      };

    } catch (error) {
      console.error('❌ Error obteniendo ubicación:', error);
      return null;
    }
  }

  // 📊 Sincronizar ubicaciones offline
  async syncOfflineLocations(): Promise<void> {
    try {
      const offlineLocations = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_LOCATIONS);
      if (!offlineLocations) return;

      const locations = JSON.parse(offlineLocations);
      console.log('🔄 Sincronizando', locations.length, 'ubicaciones offline...');

      // Enviar por lotes de 10
      const batchSize = 10;
      for (let i = 0; i < locations.length; i += batchSize) {
        const batch = locations.slice(i, i + batchSize);
        await apiService.recordBatchGpsLocations(batch);
      }

      // Limpiar ubicaciones offline
      await AsyncStorage.removeItem(STORAGE_KEYS.OFFLINE_LOCATIONS);
      console.log('✅ Ubicaciones offline sincronizadas');

    } catch (error) {
      console.error('❌ Error sincronizando ubicaciones:', error);
    }
  }

  // 📍 Calcular distancia entre dos puntos
  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Radio de la Tierra en metros
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distancia en metros
  }

  // 🌐 Iniciar tracking web periódico
  private startWebTracking() {
    if (Platform.OS === 'web') {
      // Actualizar ubicación cada 60 segundos
      this.webTrackingInterval = setInterval(async () => {
        try {
          const location = await this.getCurrentLocation();
          if (location && !location.isMockLocation) {
            console.log('📍 Ubicación web actualizada:', location);
            // Enviar al servidor si hay conexión
            try {
              await this.processLocation({
                coords: location,
                timestamp: Date.now()
              } as any);
            } catch (error) {
              console.log('📶 Sin conexión, guardando offline');
            }
          }
        } catch (error) {
          console.error('❌ Error en tracking web periódico:', error);
        }
      }, 60000); // 60 segundos
    }
  }

  // 📊 Estado del tracking
  getTrackingStatus(): boolean {
    return this.isTracking;
  }
}

export const gpsTrackingService = new GpsTrackingService();
export default gpsTrackingService;