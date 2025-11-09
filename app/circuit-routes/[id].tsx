import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { COLORS } from '../../constants/Config';
import { apiService } from '../../services/ApiService';

export default function CircuitRoutesScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [circuit, setCircuit] = useState<any>(null);
  const [routes, setRoutes] = useState<any[]>([]);
  const [showAllRoutes, setShowAllRoutes] = useState(false);

  useEffect(() => {
    loadCircuitRoutes();
  }, [id, showAllRoutes]);

  const loadCircuitRoutes = async () => {
    try {
      setLoading(true);
      
      // Usar el nuevo endpoint con filtro de fecha
      const response = await apiService.getCircuitRoutesAll(Number(id), !showAllRoutes);
      
      console.log('🔍 Datos del circuito con rutas:', response);
      
      if (response.success) {
        setCircuit(response.data.circuit);
        setRoutes(response.data.routes);
        
        console.log('📊 Rutas cargadas:', response.data.routes);
        console.log('🔍 Filtro aplicado:', response.data.filter_today_only ? 'Solo hoy' : 'Todas las rutas');
      }
    } catch (error) {
      console.error('❌ Error loading circuit routes:', error);
      // Fallback en caso de error
      setRoutes([]);
    } finally {
      setLoading(false);
    }
  };

  const handleViewRoutePdvs = (route: any) => {
    console.log('📍 Ver PDVs de la ruta:', route.name, 'Total PDVs:', route.pdvs_count);
    // Navegar a pantalla de PDVs de la ruta, pasando el circuitId también
    router.push(`/route-pdvs/${route.id}?circuitId=${id}`);
  };

  const handleGoBack = () => {
    router.back();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
        <Text style={styles.loadingText}>Cargando rutas...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header */}
      <LinearGradient
        colors={['#0f172a', '#1e3a8a', '#3b82f6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Rutas del Circuito</Text>
            <Text style={styles.subtitle}>
              {circuit?.name} ({circuit?.code})
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Información del circuito */}
        <BlurView intensity={15} tint="light" style={styles.circuitInfoCard}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(16, 185, 129, 0.05)']}
            style={styles.circuitInfoGradient}
          >
            <View style={styles.circuitInfo}>
              <View style={styles.infoRow}>
                <Ionicons name="business" size={20} color="#3b82f6" />
                <Text style={styles.infoText}>Circuito: {circuit?.name}</Text>
              </View>
                          <View style={styles.infoRow}>
              <Ionicons name="trail-sign" size={20} color="#10b981" />
              <Text style={styles.infoText}>Total de rutas: {routes.length}</Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="location" size={20} color="#f59e0b" />
              <Text style={styles.infoText}>
                Total PDVs: {routes.reduce((sum, route) => sum + (route.pdvs_count || 0), 0)}
              </Text>
            </View>
            </View>
          </LinearGradient>
        </BlurView>

        {/* Lista de rutas */}
        <View style={styles.routesList}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {showAllRoutes ? 'Todas las Rutas' : 'Rutas de Hoy'}
            </Text>
            <TouchableOpacity 
              style={styles.toggleButton}
              onPress={() => setShowAllRoutes(!showAllRoutes)}
            >
              <Text style={styles.toggleButtonText}>
                {showAllRoutes ? 'Ver Solo Hoy' : 'Ver Todas'}
              </Text>
            </TouchableOpacity>
          </View>
          
          {routes.map((route, index) => (
            <RouteCard 
              key={route.id} 
              route={route} 
              onViewPdvs={handleViewRoutePdvs}
            />
          ))}
        </View>

        {/* Estado vacío */}
        {routes.length === 0 && (
          <BlurView intensity={10} tint="light" style={styles.emptyState}>
            <Ionicons name="trail-sign-outline" size={64} color="#94a3b8" />
            <Text style={styles.emptyTitle}>No hay rutas asignadas</Text>
            <Text style={styles.emptyText}>
              Este circuito aún no tiene rutas configuradas
            </Text>
          </BlurView>
        )}
      </ScrollView>
    </View>
  );
}

// Componente para cada tarjeta de ruta
function RouteCard({ route, onViewPdvs }: { route: any; onViewPdvs: (route: any) => void }) {
  return (
    <BlurView intensity={15} tint="light" style={styles.routeCard}>
      <LinearGradient
        colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
        style={styles.routeCardGradient}
      >
        <View style={styles.routeHeader}>
          <View style={styles.routeInfo}>
            <View style={styles.routeNameRow}>
              <Text style={styles.routeName}>{route.name}</Text>
              {route.telegestion && (
                <View style={styles.telegestionBadge}>
                  <Ionicons name="radio" size={12} color="#3b82f6" />
                  <Text style={styles.telegestionText}>Telegestión</Text>
                </View>
              )}
            </View>
            <Text style={styles.routeCode}>{route.code}</Text>
            {route.has_visit_today && (
              <View style={styles.todayBadge}>
                <Ionicons name="calendar" size={12} color="#10b981" />
                <Text style={styles.todayText}>Visita Hoy</Text>
              </View>
            )}
          </View>
          
          <View style={styles.pdvsBadge}>
            <Text style={styles.pdvsCount}>{route.pdvs_count || 0}</Text>
            <Text style={styles.pdvsLabel}>PDVs</Text>
          </View>
        </View>
        
        {/* Mostrar fechas de visita si existen */}
        {route.all_visit_dates && route.all_visit_dates.length > 0 && (
          <View style={styles.visitDatesContainer}>
            <Text style={styles.visitDatesTitle}>Fechas de Visita:</Text>
            <View style={styles.visitDatesList}>
              {route.all_visit_dates.slice(0, 3).map((visitDate: any, index: number) => (
                <View key={index} style={styles.visitDateItem}>
                  <Text style={styles.visitDateText}>{visitDate.formatted_date}</Text>
                  {visitDate.date === route.today_visit_date && (
                    <View style={styles.todayIndicator}>
                      <Text style={styles.todayIndicatorText}>HOY</Text>
                    </View>
                  )}
                </View>
              ))}
              {route.all_visit_dates.length > 3 && (
                <Text style={styles.moreDatesText}>+{route.all_visit_dates.length - 3} más</Text>
              )}
            </View>
          </View>
        )}
        
        <TouchableOpacity 
          style={styles.viewPdvsButton}
          onPress={() => onViewPdvs(route)}
        >
          <Text style={styles.viewPdvsText}>Ver PDVs de esta Ruta</Text>
          <Ionicons name="chevron-forward" size={16} color="#3b82f6" />
        </TouchableOpacity>
      </LinearGradient>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f172a',
  },
  loadingText: {
    color: 'white',
    marginTop: 10,
    fontSize: 16,
  },
  header: {
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 20 : 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 15,
    padding: 5,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: 'white',
  },
  subtitle: {
    fontSize: 14,
    color: '#cbd5e1',
    marginTop: 2,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  circuitInfoCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  circuitInfoGradient: {
    padding: 20,
  },
  circuitInfo: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoText: {
    fontSize: 16,
    color: 'white',
    fontWeight: '500',
  },
  routesList: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
  },
  toggleButton: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  toggleButtonText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '600',
  },
  routeCard: {
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 15,
  },
  routeCardGradient: {
    padding: 20,
  },
  routeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  routeInfo: {
    flex: 1,
  },
  routeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  routeName: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
  },
  telegestionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  telegestionText: {
    fontSize: 11,
    color: '#3b82f6',
    fontWeight: '600',
  },
  routeCode: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },
  pdvsBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  pdvsCount: {
    fontSize: 20,
    fontWeight: '800',
    color: '#3b82f6',
  },
  pdvsLabel: {
    fontSize: 11,
    color: '#3b82f6',
    fontWeight: '600',
  },
  viewPdvsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    gap: 8,
  },
  viewPdvsText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#3b82f6',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 30,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
    marginTop: 15,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 5,
    textAlign: 'center',
  },
  todayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
    gap: 4,
  },
  todayText: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '600',
  },
  visitDatesContainer: {
    marginBottom: 15,
  },
  visitDatesTitle: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600',
    marginBottom: 8,
  },
  visitDatesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  visitDateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  visitDateText: {
    fontSize: 11,
    color: '#3b82f6',
    fontWeight: '500',
  },
  todayIndicator: {
    backgroundColor: '#10b981',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  todayIndicatorText: {
    fontSize: 9,
    color: 'white',
    fontWeight: 'bold',
  },
  moreDatesText: {
    fontSize: 11,
    color: '#94a3b8',
    fontStyle: 'italic',
  },
});