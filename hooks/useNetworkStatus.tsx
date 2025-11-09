import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export interface NetworkStatus {
  isConnected: boolean;
  isInternetReachable: boolean;
  type: string;
  isExpensive: boolean;
  strength: number | null;
}

export function useNetworkStatus() {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({
    isConnected: true, // Asumimos conectado por defecto
    isInternetReachable: true,
    type: 'unknown',
    isExpensive: false,
    strength: null,
  });

  const [connectionHistory, setConnectionHistory] = useState<string[]>([]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    const initializeNetworkMonitoring = async () => {
      if (Platform.OS === 'web') {
        // Para web, usar APIs nativas del navegador
        const updateOnlineStatus = () => {
          const isOnline = navigator.onLine;
          console.log('🌐 Estado de conectividad web:', isOnline ? 'Conectado' : 'Desconectado');
          
          setNetworkStatus({
            isConnected: isOnline,
            isInternetReachable: isOnline,
            type: 'web',
            isExpensive: false,
            strength: null,
          });

          // Agregar al historial
          const timestamp = new Date().toLocaleTimeString();
          setConnectionHistory(prev => [
            `${timestamp}: ${isOnline ? 'Conectado' : 'Desconectado'}`,
            ...prev.slice(0, 9) // Mantener solo 10 entradas
          ]);
        };

        // Evento inicial
        updateOnlineStatus();

        // Escuchar cambios
        window.addEventListener('online', updateOnlineStatus);
        window.addEventListener('offline', updateOnlineStatus);

        return () => {
          window.removeEventListener('online', updateOnlineStatus);
          window.removeEventListener('offline', updateOnlineStatus);
        };
      } else {
        // Para móvil, usar NetInfo
        try {
          // Estado inicial
          const initialState = await NetInfo.fetch();
          handleNetworkChange(initialState);

          // Escuchar cambios
          unsubscribe = NetInfo.addEventListener(handleNetworkChange);
        } catch (error) {
          console.error('❌ Error inicializando NetInfo:', error);
          // Fallback - asumir conectado
          setNetworkStatus({
            isConnected: true,
            isInternetReachable: true,
            type: 'unknown',
            isExpensive: false,
            strength: null,
          });
        }
      }
    };

    const handleNetworkChange = (state: NetInfoState) => {
      console.log('📡 Cambio de conectividad:', {
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable,
        type: state.type,
        details: state.details
      });

      const newStatus: NetworkStatus = {
        isConnected: !!state.isConnected,
        isInternetReachable: !!state.isInternetReachable,
        type: state.type || 'unknown',
        isExpensive: false,
        strength: null,
      };

      // Verificar si es conexión costosa (datos móviles)
      if (state.type === 'cellular' && state.details) {
        newStatus.isExpensive = true;
        // @ts-ignore - strength puede existir en algunos casos
        newStatus.strength = state.details.strength || null;
      }

      setNetworkStatus(newStatus);

      // Agregar al historial
      const timestamp = new Date().toLocaleTimeString();
      const statusText = state.isConnected 
        ? `Conectado (${state.type})` 
        : 'Desconectado';
      
      setConnectionHistory(prev => [
        `${timestamp}: ${statusText}`,
        ...prev.slice(0, 9) // Mantener solo 10 entradas
      ]);
    };

    initializeNetworkMonitoring();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  // Función para verificar conectividad manualmente
  const checkConnectivity = async (): Promise<boolean> => {
    try {
      if (Platform.OS === 'web') {
        return navigator.onLine;
      } else {
        const state = await NetInfo.fetch();
        return !!state.isConnected && !!state.isInternetReachable;
      }
    } catch (error) {
      console.error('❌ Error verificando conectividad:', error);
      return false;
    }
  };

  // Función para test de conectividad real (ping al servidor)
  const testServerConnectivity = async (serverUrl: string = 'https://movilmacga.grupomaclabi.com'): Promise<boolean> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 segundos timeout

      const response = await fetch(`${serverUrl}/api/ping`, {
        method: 'HEAD',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      return response.ok;
    } catch (error) {
      console.log('📶 No hay conectividad con el servidor:', error);
      return false;
    }
  };

  return {
    ...networkStatus,
    connectionHistory,
    checkConnectivity,
    testServerConnectivity,
    // Helpers útiles
    isOnline: networkStatus.isConnected && networkStatus.isInternetReachable,
    isOffline: !networkStatus.isConnected || !networkStatus.isInternetReachable,
    isMobileData: networkStatus.type === 'cellular',
    isWifi: networkStatus.type === 'wifi',
  };
}

export default useNetworkStatus;
