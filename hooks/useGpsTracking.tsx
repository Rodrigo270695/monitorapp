import React, { createContext, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { gpsTrackingService } from '../services/GpsTrackingService';
import { useAuth } from './useAuth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/Config';

interface GpsTrackingContextType {
  isTracking: boolean;
  currentLocation: any | null;
  startTracking: () => Promise<boolean>;
  stopTracking: () => Promise<void>;
  getCurrentLocation: () => Promise<any | null>;
  locationError: string | null;
}

const GpsTrackingContext = createContext<GpsTrackingContextType | undefined>(undefined);

export function GpsTrackingProvider({ children }: { children: React.ReactNode }) {
  const [isTracking, setIsTracking] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<any | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const { isAuthenticated } = useAuth();

  // 🚀 Inicializar tracking si estaba activo
  useEffect(() => {
    if (isAuthenticated) {
      initializeTracking();
      syncOfflineLocations();
    } else {
      // Si no está autenticado, detener tracking
      if (isTracking) {
        stopTracking();
      }
    }
  }, [isAuthenticated]);

  // 📍 Inicializar tracking si estaba activo previamente
  const initializeTracking = async () => {
    try {
      const wasTracking = await AsyncStorage.getItem(STORAGE_KEYS.GPS_TRACKING_ACTIVE);
      if (wasTracking === 'true') {
        console.log('🔄 Restaurando GPS tracking...');
        await startTracking();
      }

      // Cargar última ubicación conocida
      const lastLocation = await AsyncStorage.getItem(STORAGE_KEYS.LAST_LOCATION);
      if (lastLocation) {
        setCurrentLocation(JSON.parse(lastLocation));
      }
    } catch (error) {
      console.error('❌ Error inicializando GPS tracking:', error);
    }
  };

  // 🔄 Sincronizar ubicaciones offline
  const syncOfflineLocations = async () => {
    try {
      await gpsTrackingService.syncOfflineLocations();
    } catch (error) {
      console.error('❌ Error sincronizando ubicaciones offline:', error);
    }
  };

  // 🚀 Iniciar tracking GPS
  const startTracking = async (): Promise<boolean> => {
    try {
      setLocationError(null);
      
      const success = await gpsTrackingService.startTracking();
      if (success) {
        setIsTracking(true);
        console.log('✅ GPS Tracking iniciado exitosamente');
        
        // Obtener ubicación inicial
        const location = await gpsTrackingService.getCurrentLocation();
        if (location) {
          setCurrentLocation(location);
        }
        
        return true;
      } else {
        setLocationError('No se pudieron obtener los permisos de ubicación');
        Alert.alert(
          'Permisos Requeridos',
          'Esta aplicación necesita acceso a tu ubicación para funcionar correctamente.',
          [{ text: 'OK' }]
        );
        return false;
      }
    } catch (error: any) {
      console.error('❌ Error iniciando GPS tracking:', error);
      setLocationError(error.message || 'Error iniciando tracking GPS');
      Alert.alert(
        'Error GPS',
        'No se pudo iniciar el tracking GPS. Verifica tus permisos de ubicación.',
        [{ text: 'OK' }]
      );
      return false;
    }
  };

  // ⏹️ Detener tracking GPS
  const stopTracking = async (): Promise<void> => {
    try {
      await gpsTrackingService.stopTracking();
      setIsTracking(false);
      console.log('✅ GPS Tracking detenido');
    } catch (error) {
      console.error('❌ Error deteniendo GPS tracking:', error);
    }
  };

  // 📍 Obtener ubicación actual
  const getCurrentLocation = async (): Promise<any | null> => {
    try {
      setLocationError(null);
      const location = await gpsTrackingService.getCurrentLocation();
      if (location) {
        setCurrentLocation(location);
      }
      return location;
    } catch (error: any) {
      console.error('❌ Error obteniendo ubicación actual:', error);
      setLocationError(error.message || 'Error obteniendo ubicación');
      return null;
    }
  };

  const value: GpsTrackingContextType = {
    isTracking,
    currentLocation,
    startTracking,
    stopTracking,
    getCurrentLocation,
    locationError
  };

  return (
    <GpsTrackingContext.Provider value={value}>
      {children}
    </GpsTrackingContext.Provider>
  );
}

export function useGpsTracking() {
  const context = useContext(GpsTrackingContext);
  if (context === undefined) {
    throw new Error('useGpsTracking debe usarse dentro de GpsTrackingProvider');
  }
  return context;
}

export default useGpsTracking;