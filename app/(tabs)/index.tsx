import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ErrorDebugModal from '../../components/ErrorDebugModal';
import OfflineIndicator from '../../components/OfflineIndicator';
import SyncProgress from '../../components/SyncProgress';
import { useAuth } from '../../hooks/useAuth';
import { useGpsTracking } from '../../hooks/useGpsTracking';
import { useOffline } from '../../hooks/useOffline';
import { apiService } from '../../services/ApiService';
import { offlineApiService } from '../../services/OfflineApiService';
import { formatDateTime } from '../../utils/dateUtils';

const { width, height } = Dimensions.get('window');

// Helper function para manejar valores de forma segura en APKs
const safeValue = (value: any, defaultValue: any = 0) => {
  if (value === null || value === undefined) return defaultValue;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toString();
  return defaultValue.toString();
};

// Helper function para cálculos seguros
const safeCalculation = (numerator: any, denominator: any, defaultValue: any = 0) => {
  const num = parseFloat(safeValue(numerator, 0));
  const den = parseFloat(safeValue(denominator, 1));
  if (den === 0) return defaultValue;
  return Math.round((num / den) * 100);
};

export default function DashboardScreen() {
  console.log('🚀 DashboardScreen - Componente iniciado');
  
  const { user, logout, isAuthenticated } = useAuth();
  const { isTracking, startTracking, stopTracking, currentLocation, getCurrentLocation } = useGpsTracking();
  const {
    isOnline,
    isOffline,
    connectionType,
    pendingActions,
    isSyncing,
    syncNow,
    addOfflineAction
  } = useOffline();
  
  // Debug: verificar que las funciones GPS estén disponibles
  useEffect(() => {
    console.log('🔍 GPS Hooks disponibles:', {
      isTracking,
      hasStartTracking: typeof startTracking === 'function',
      hasStopTracking: typeof stopTracking === 'function',
      hasGetCurrentLocation: typeof getCurrentLocation === 'function',
      currentLocation: currentLocation ? 'Sí' : 'No'
    });
  }, [isTracking, startTracking, stopTracking, getCurrentLocation, currentLocation]);
  const [refreshing, setRefreshing] = useState(false);
  const [userStats, setUserStats] = useState<any>(null);
  const [todayVisits, setTodayVisits] = useState<any[]>([]);
  const [currentSession, setCurrentSession] = useState<any>(null);
  const [todayPdvs, setTodayPdvs] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showEndSessionModal, setShowEndSessionModal] = useState(false);
  const [showSyncProgress, setShowSyncProgress] = useState(false);
  const [dataSource, setDataSource] = useState<'online' | 'cache' | 'fallback'>('online');
  const [debugError, setDebugError] = useState<any>(null);
  const [showErrorDebug, setShowErrorDebug] = useState(false);
  const [startingSession, setStartingSession] = useState(false); // Estado de carga para iniciar jornada
  const [endingSession, setEndingSession] = useState(false); // Estado de carga para finalizar jornada

  console.log('📊 DashboardScreen - Estados inicializados:', {
    user: user?.id,
    isOnline,
    pendingActions,
    isTracking
  });

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  // Efecto para configurar el modo online/offline del API service
  useEffect(() => {
    try {
      if (offlineApiService && typeof offlineApiService.setOnlineMode === 'function') {
        offlineApiService.setOnlineMode(isOnline);
        console.log('✅ OfflineApiService configurado:', { isOnline });
      } else {
        console.warn('⚠️ OfflineApiService no disponible');
      }
    } catch (error) {
      console.warn('⚠️ Error configurando OfflineApiService:', error);
    }
  }, [isOnline]);

  const loadData = async (forceRefresh = false) => {
    try {
      setLoading(true);
      console.log('🚀 Cargando datos del dashboard...');
      console.log(`📡 Estado de conectividad: ${isOnline ? 'ONLINE' : 'OFFLINE'} (${connectionType})`);
      console.log(`🔄 Force refresh: ${forceRefresh}`);
      
      const userId = user?.id;

      let statsPromise: Promise<any>;
      let pdvsPromise: Promise<any>;
      let sessionPromise: Promise<any>;
      let visitsPromise: Promise<any>;
      
      if (forceRefresh || isOnline) {
        console.log('📡 Usando API directo (sin cache) para datos frescos...');
        statsPromise = apiService.getUserStats('today');
        pdvsPromise = apiService.getTodayPdvs();
        sessionPromise = apiService.getCurrentWorkingSession();
        visitsPromise = apiService.getMyVisitsToday();
      } else {
        console.log('📦 Usando OfflineApiService (con cache)...');
        statsPromise = offlineApiService.getUserStats(userId);
        pdvsPromise = offlineApiService.getTodayPdvs(userId);
        sessionPromise = offlineApiService.getCurrentWorkingSession(userId);
        visitsPromise = Promise.resolve({
          success: true,
          data: [],
          offline: true,
          message: 'Visitas no disponibles offline'
        });
      }
      
      let statsResponse, pdvsResponse, sessionResponse, visitsResponse;
      
      try {
        statsResponse = await statsPromise;
      } catch (error) {
        console.error('❌ Error cargando stats:', error);
        statsResponse = { success: false, data: null };
      }
      
      try {
        pdvsResponse = await pdvsPromise;
      } catch (error) {
        console.error('❌ Error cargando PDVs:', error);
        pdvsResponse = { success: false, data: null };
      }
      
      try {
        sessionResponse = await sessionPromise;
      } catch (error) {
        console.error('❌ Error cargando sesión:', error);
        sessionResponse = { success: false, data: null };
      }
      
      try {
        visitsResponse = await visitsPromise;
      } catch (error) {
        console.error('❌ Error cargando visitas:', error);
        visitsResponse = { success: false, data: [] };
      }

      console.log('📋 Visitas de hoy:', visitsResponse);
      if (visitsResponse.success && Array.isArray(visitsResponse.data)) {
        setTodayVisits(visitsResponse.data);
      } else {
        console.log('⚠️ Visitas no es un array, usando array vacío');
        setTodayVisits([]);
      }
      
      // Determinar fuente de datos
      const sources = [statsResponse, pdvsResponse, sessionResponse].map(r => {
        if (r.fallback) return 'fallback';
        if (r.fromCache) return 'cache';
        return 'online';
      });
      
      const primarySource = sources.includes('online') ? 'online' : 
                           sources.includes('cache') ? 'cache' : 'fallback';
      setDataSource(primarySource);

      console.log('📊 Dashboard - Stats:', statsResponse);
      console.log('📋 Stats detallados:', JSON.stringify(statsResponse.data, null, 2));
      console.log('📍 Dashboard - PDVs:', pdvsResponse);
      console.log('⏰ Dashboard - Session:', sessionResponse);

      if (statsResponse.success) {
        setUserStats(statsResponse.data);
      }

      if (pdvsResponse.success) {
        setTodayPdvs(pdvsResponse.data);
      }

      if (sessionResponse.success) {
        console.log('📊 Session response desde servidor:', sessionResponse);
        console.log('🔍 Session data específico:', sessionResponse.data);
        console.log('🔍 Tipo de session data:', typeof sessionResponse.data);
        console.log('🔍 Es null?:', sessionResponse.data === null);
        console.log('🔍 Es undefined?:', sessionResponse.data === undefined);
        
        setCurrentSession(sessionResponse.data);
        console.log('✅ setCurrentSession ejecutado con:', sessionResponse.data);
        
        // 🚀 Si hay jornada activa, iniciar GPS tracking automáticamente (solo si no hay error)
        if (sessionResponse.data && sessionResponse.data.status === 'active' && !isTracking) {
          console.log('🚀 Jornada activa detectada - iniciando GPS tracking...');
          try {
          await startTracking();
          } catch (gpsError) {
            console.warn('⚠️ No se pudo iniciar GPS automáticamente:', gpsError);
            // No bloquear la app si falla el GPS
          }
        }
      }

    } catch (error) {
      console.error('❌ Error loading dashboard data:', error);
      
      // Fallback a datos de ejemplo en caso de error
      setUserStats({
        visits: {
          completed: 8,
          scheduled: 12,
        },
        working_sessions: {
          total_distance_km: 45,
          total_hours: 6.5
        }
      });
      
      setTodayPdvs({
        pdvs: [{
          id: 1,
          point_name: 'PDV Centro',
          client_name: 'Bodega Central',
          status: 'pending'
        }]
      });

    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData(true); // 🔧 SIEMPRE forzar refresh en pull-to-refresh
    setRefreshing(false);
  };

  const handleLogout = async () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro de que quieres cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Cerrar Sesión', 
          style: 'destructive',
          onPress: logout 
        },
      ]
    );
  };

  // 🚀 Iniciar jornada laboral
  const handleStartWorkingSession = async () => {
    // Prevenir múltiples clics
    if (startingSession) {
      console.log('⚠️ Jornada ya se está iniciando, ignorando clic...');
      return;
    }

    try {
      setStartingSession(true); // Activar estado de carga
      console.log('🚀 Iniciando jornada laboral...');

      // Primero iniciar GPS tracking para obtener ubicación
      const trackingStarted = await startTracking();
      if (!trackingStarted) {
        Alert.alert('Error', 'No se pudo iniciar el GPS tracking. Revisa los permisos de ubicación.');
        setStartingSession(false);
        return;
      }

      // Obtener ubicación actual
      const location = await getCurrentLocation();
      if (!location) {
        Alert.alert('Error', 'No se pudo obtener la ubicación actual');
        setStartingSession(false);
        return;
      }

      // Iniciar jornada con fallback para mayor robustez
      let response;
      
      try {
        // Intentar con OfflineApiService primero
        response = await offlineApiService.startWorkingSession(
          location.latitude, 
          location.longitude, 
          10, 
          user?.id
        );
        console.log('✅ Respuesta OfflineApiService:', response);
      } catch (offlineError) {
        console.warn('⚠️ Error con OfflineApiService, usando API directo:', offlineError);
        // Fallback: usar API directo
        response = await apiService.startWorkingSession(location.latitude, location.longitude, 10);
        console.log('✅ Respuesta API directo:', response);
      }
      
      if (response.success) {
        setCurrentSession(response.data);
        
        const message = response.offline 
          ? 'Jornada iniciada offline - se sincronizará automáticamente'
          : 'Jornada laboral iniciada correctamente';
        
        Alert.alert('¡Éxito!', message);
        await loadData(); // Recargar datos
      } else {
        Alert.alert('Error', response.message || 'No se pudo iniciar la jornada laboral');
      }
    } catch (error) {
      console.error('❌ Error iniciando jornada:', error);
      Alert.alert('Error', 'No se pudo iniciar la jornada laboral. Por favor intenta nuevamente.');
    } finally {
      setStartingSession(false); // Desactivar estado de carga
    }
  };

  // ⏹️ Finalizar jornada laboral
  const handleEndWorkingSession = async () => {
    console.log('🔘 Botón "Finalizar Jornada" presionado');
    console.log('📊 Estado currentSession:', currentSession);
    
    console.log('📱 Mostrando diálogo de confirmación...');
    
    Alert.alert(
      'Finalizar Jornada',
      '¿Estás seguro de que quieres finalizar tu jornada laboral?',
      [
        { 
          text: 'Cancelar', 
          style: 'cancel',
          onPress: () => console.log('❌ Usuario canceló finalizar jornada')
        },
        { 
          text: 'Finalizar', 
          style: 'destructive',
          onPress: () => {
            console.log('✅ Usuario confirmó finalizar jornada');
            performEndWorkingSession();
          }
        },
      ]
    );
  };

  // ✅ Función para finalizar jornada - VERSIÓN FINAL Y LIMPIA
  const performEndWorkingSession = async () => {
    // Prevenir múltiples clics
    if (endingSession) {
      console.log('⚠️ Jornada ya se está finalizando, ignorando clic...');
      return;
    }

    try {
      setEndingSession(true); // Activar estado de carga
      console.log('🏁 Iniciando finalizar jornada...');

      // 📍 Obtener ubicación actual
      const location = await getCurrentLocation();
      console.log('📍 Ubicación obtenida:', location);

      if (!location) {
        Alert.alert('Error', 'No se pudo obtener la ubicación actual');
        setEndingSession(false);
        return;
      }

      // 🌐 Llamar API/Offline service para finalizar jornada
      const response = await offlineApiService.endWorkingSession(
        location.latitude,
        location.longitude,
        location.accuracy || 10,
        user?.id
      );

      console.log('✅ Jornada finalizada exitosamente:', response.data);

      // 🔄 Actualizar estado local
      setCurrentSession(null);

      // 📡 Recargar datos del servidor para reflejar el cambio
      await loadData(true);

      // ✅ Mostrar mensaje de éxito
      const successMessage = response.offline
        ? 'Jornada finalizada offline - se sincronizará automáticamente'
        : 'Jornada finalizada correctamente';
      Alert.alert('¡Éxito!', successMessage);
      
    } catch (error: any) {
      console.error('❌ Error al finalizar jornada:', error);
      
      Alert.alert(
        'Error',
        `No se pudo finalizar la jornada: ${error.response?.data?.message || error.message || 'Error desconocido'}`,
        [{ text: 'OK' }]
      );
    } finally {
      setEndingSession(false); // Desactivar estado de carga
    }
  };

  // Manejar sincronización manual
  const handleManualSync = async () => {
    try {
      setShowSyncProgress(true);
      console.log('🔄 Iniciando sincronización manual...');
      
      const result = await syncNow();
      
      if (result.success) {
        Alert.alert(
          'Sincronización Completa',
          `✅ ${result.processed} acciones sincronizadas correctamente`
        );
        await loadData(); // Recargar datos después de sincronizar
      } else {
        Alert.alert(
          'Error en Sincronización',
          `❌ ${result.failed} acciones fallaron\n${result.errors.join('\n')}`
        );
      }
    } catch (error) {
      console.error('❌ Error en sincronización manual:', error);
      Alert.alert('Error', 'No se pudo sincronizar los datos');
    } finally {
      setShowSyncProgress(false);
    }
  };

  // Manejar indicador offline
  const handleOfflineIndicatorPress = () => {
    if (pendingActions > 0 && isOnline) {
      handleManualSync();
    } else if (isOffline) {
      Alert.alert(
        'Sin Conexión',
        `Tienes ${pendingActions} acciones pendientes que se sincronizarán automáticamente cuando regrese la conexión.`,
        [
          { text: 'OK' },
          ...(pendingActions > 0 ? [{ text: 'Ver Detalles', onPress: () => setShowSyncProgress(true) }] : [])
        ]
      );
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Indicador Offline */}
      <OfflineIndicator 
        position="top"
        showDetails={true}
        onPress={handleOfflineIndicatorPress}
      />

      {/* Modal de Progreso de Sincronización */}
      <SyncProgress 
        visible={showSyncProgress}
        onClose={() => setShowSyncProgress(false)}
        showDetails={true}
      />

      {/* Modal de Debug de Errores */}
      <ErrorDebugModal
        visible={showErrorDebug}
        error={debugError}
        title="Error al Finalizar Jornada - Debug"
        onClose={() => {
          setShowErrorDebug(false);
          setDebugError(null);
        }}
      />

    <ScrollView 
        style={styles.scrollContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header con saludo */}
      <LinearGradient
        colors={['#1e3a8a', '#3b82f6']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.greetingContainer}>
            <Text style={styles.greeting}>¡Buen día!</Text>
            <Text style={styles.dashboardTitle}>Dashboard</Text>
            <Text style={styles.username}>{user?.name || 'Vendedor Prueba'}</Text>
          </View>
          
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Estado de jornada - Mejorado */}
      {currentSession ? (
        <View style={styles.sessionCard}>
          <View style={styles.sessionHeader}>
            <View style={styles.sessionIndicator}>
              <View style={styles.sessionDot} />
              <Text style={styles.sessionStatus}>Jornada Activa</Text>
            </View>
            {isTracking && (
              <View style={styles.trackingIndicator}>
                <Ionicons name="radio" size={16} color="#10b981" />
                <Text style={styles.trackingText}>GPS Activo</Text>
              </View>
            )}
          </View>
          
          <Text style={styles.sessionTime}>
            Iniciada: {formatDateTime(currentSession.started_at)}
          </Text>
          
          <TouchableOpacity 
            style={[styles.endSessionButton, endingSession && styles.buttonDisabled]}
            onPress={handleEndWorkingSession}
            disabled={endingSession}
            testID="finalizar-jornada"
          >
            {endingSession ? (
              <>
                <ActivityIndicator size="small" color="white" style={{ marginRight: 8 }} />
                <Text style={styles.endSessionText}>Finalizando...</Text>
              </>
            ) : (
              <>
                <Ionicons name="stop-circle" size={20} color="white" />
                <Text style={styles.endSessionText}>Finalizar Jornada</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.sessionCard}>
          <View style={styles.sessionHeader}>
            <View style={styles.sessionIndicator}>
              <View style={[styles.sessionDot, { backgroundColor: '#6b7280' }]} />
              <Text style={[styles.sessionStatus, { color: '#6b7280' }]}>Sin Jornada</Text>
            </View>
          </View>
          
          <Text style={styles.sessionTime}>
            No hay jornada activa
          </Text>
          
          <TouchableOpacity 
            style={[
              styles.endSessionButton, 
              { backgroundColor: '#10b981' },
              startingSession && styles.buttonDisabled
            ]}
            onPress={handleStartWorkingSession}
            disabled={startingSession}
            testID="iniciar-jornada"
          >
            {startingSession ? (
              <>
                <ActivityIndicator size="small" color="white" style={{ marginRight: 8 }} />
                <Text style={styles.endSessionText}>Iniciando...</Text>
              </>
            ) : (
              <>
                <Ionicons name="play-circle" size={20} color="white" />
                <Text style={styles.endSessionText}>Iniciar Jornada</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Resumen de Hoy en 2x2 - TEMPORALMENTE COMENTADO PARA DEBUG */}
      {/* 
      <View style={styles.summaryContainer}>
        <Text style={styles.sectionTitle}>Resumen de Hoy</Text>
        
        <View style={styles.statsGrid}>
          <StatsCard
            title="Visitas"
            value={safeValue(userStats?.visits?.completed, 0)}
            total={safeValue(userStats?.visits?.scheduled, 0)}
            icon="location"
            color="#10b981"
            loading={loading}
          />
          <StatsCard
            title="Distancia"
            value={safeValue(userStats?.working_sessions?.total_distance_km, 0)}
            suffix="km"
            icon="map"
            color="#3b82f6"
            loading={loading}
          />
        </View>
        
        <View style={styles.statsGrid}>
          <StatsCard
            title="Tiempo"
            value={safeValue(userStats?.working_sessions?.total_hours, 0)}
            suffix="h"
            icon="time"
            color="#f59e0b"
            loading={loading}
          />
          <StatsCard
            title="Progreso"
            value={safeCalculation(userStats?.visits?.completed, userStats?.visits?.scheduled, 0)}
            suffix="%"
            icon="trending-up"
            color="#8b5cf6"
            loading={loading}
          />
        </View>
      </View>
      */}
      
      {/* Resumen de Hoy - Versión Simple */}
      <View style={styles.summaryContainer}>
        <Text style={styles.sectionTitle}>Resumen de Hoy</Text>
        
        <View style={styles.statsGrid}>
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <Ionicons name="location" size={20} color="#10b981" />
              <Text style={styles.simpleCardTitle}>Visitas</Text>
            </View>
            <Text style={[styles.simpleCardValue, { color: '#10b981' }]}>
              {Array.isArray(todayVisits) ? todayVisits.filter(v => v.status === 'completed').length : 0}
            </Text>
            <Text style={styles.simpleCardSubtitle}>
              de {Array.isArray(todayVisits) ? todayVisits.length : 0} programadas
            </Text>
          </View>
          
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <Ionicons name="map" size={20} color="#3b82f6" />
              <Text style={styles.simpleCardTitle}>Distancia</Text>
            </View>
            <Text style={[styles.simpleCardValue, { color: '#3b82f6' }]}>
              {safeValue(userStats?.working_sessions?.total_distance_km, 0)} km
            </Text>
            <Text style={styles.simpleCardSubtitle}>
              recorrida hoy
            </Text>
          </View>
        </View>
        
        <View style={styles.statsGrid}>
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <Ionicons name="time" size={20} color="#f59e0b" />
              <Text style={styles.simpleCardTitle}>Tiempo</Text>
            </View>
            <Text style={[styles.simpleCardValue, { color: '#f59e0b' }]}>
              {safeValue(userStats?.working_sessions?.total_hours, 0)}h
            </Text>
            <Text style={styles.simpleCardSubtitle}>
              trabajadas
            </Text>
          </View>
          
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <Ionicons name="trending-up" size={20} color="#8b5cf6" />
              <Text style={styles.simpleCardTitle}>Progreso</Text>
            </View>
            <Text style={[styles.simpleCardValue, { color: '#8b5cf6' }]}>
              {Array.isArray(todayVisits) && todayVisits.length > 0 
                ? Math.round((todayVisits.filter(v => v.status === 'completed').length / todayVisits.length) * 100)
                : 0}%
            </Text>
            <Text style={styles.simpleCardSubtitle}>
              completado
            </Text>
          </View>
        </View>
        
        <View style={styles.statsGrid}>
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <Ionicons name="speedometer" size={20} color="#ec4899" />
              <Text style={styles.simpleCardTitle}>Promedio</Text>
            </View>
            <Text style={[styles.simpleCardValue, { color: '#ec4899' }]}>
              {safeValue(userStats?.performance?.average_minutes_per_visit, 0)}m
            </Text>
            <Text style={styles.simpleCardSubtitle}>
              por visita
            </Text>
          </View>
          
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <Ionicons name="checkmark-circle" size={20} color="#059669" />
              <Text style={styles.simpleCardTitle}>Eficiencia</Text>
            </View>
            <Text style={[styles.simpleCardValue, { color: '#059669' }]}>
              {safeValue(userStats?.performance?.efficiency_percentage, 0)}%
            </Text>
            <Text style={styles.simpleCardSubtitle}>
              completadas
            </Text>
          </View>
        </View>
      </View>

      {/* Sección de Acciones Rápidas eliminada */}
    </ScrollView>
    </View>
  );
}

// Componente de estadística individual
function StatsCard({ title, value, total, suffix, icon, color, loading }: any) {
  const safeValueStr = safeValue(value, 0);
  const safeTotalStr = safeValue(total, 0);
  const progressPercentage = total ? safeCalculation(value, total, 0) : 0;
  
  return (
    <BlurView intensity={20} tint="light" style={styles.statsCard}>
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          <View style={styles.statsHeader}>
            <Ionicons name={icon} size={20} color={color} />
            <Text style={styles.statsTitle}>{title}</Text>
          </View>
          
          <View style={styles.statsValueContainer}>
            <Text style={[styles.statsValue, { color }]}>{safeValueStr}</Text>
            {suffix && <Text style={[styles.statsSuffix, { color }]}>{suffix}</Text>}
          </View>
          
          {total && (
            <Text style={styles.statsTotal}>de {safeTotalStr}</Text>
          )}
          
          {total && (
            <View style={styles.progressBar}>
              <View 
                style={[
                  styles.progressFill, 
                  { 
                    backgroundColor: color,
                    width: progressPercentage + '%'
                  }
                ]} 
              />
            </View>
          )}
        </>
      )}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContainer: {
    flex: 1,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  greetingContainer: {
    flex: 1,
  },
  greeting: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
  },
  dashboardTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  username: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  logoutButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  sessionCard: {
    margin: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: 'white',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
      elevation: 5,
    }),
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sessionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sessionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 8,
  },
  sessionStatus: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10b981',
  },
  trackingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  trackingText: {
    marginLeft: 4,
    fontSize: 12,
    color: '#10b981',
    fontWeight: '600',
  },
  sessionTime: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 12,
  },
  endSessionButton: {
    backgroundColor: '#ef4444',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  endSessionText: {
    color: 'white',
    fontWeight: '600',
  },
  startSessionButton: {
    backgroundColor: '#10b981',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  startSessionText: {
    color: 'white',
    fontWeight: '600',
    marginLeft: 8,
  },
  summaryContainer: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  simpleCard: {
    flex: 1,
    backgroundColor: 'white',
    padding: 16,
    marginHorizontal: 6,
    borderRadius: 12,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 5,
      elevation: 3,
    }),
  },
  simpleCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  simpleCardTitle: {
    marginLeft: 8,
    fontSize: 14,
    color: '#374151',
    fontWeight: '600',
  },
  simpleCardValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  simpleCardSubtitle: {
    fontSize: 12,
    color: '#6b7280',
  },
  statsCard: {
    flex: 1,
    padding: 16,
    marginHorizontal: 6,
    borderRadius: 12,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 5,
      elevation: 3,
    }),
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statsTitle: {
    marginLeft: 6,
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  statsValueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 4,
  },
  statsValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statsSuffix: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 2,
  },
  statsTotal: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 8,
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  // Estilos de acciones rápidas eliminados
});