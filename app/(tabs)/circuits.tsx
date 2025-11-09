import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../../constants/Config';
import { useAuth } from '../../hooks/useAuth';
import { apiService } from '../../services/ApiService';

export default function CircuitsScreen() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [circuits, setCircuits] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      loadCircuits();
    }
  }, [isAuthenticated]);

  const loadCircuits = async () => {
    try {
      setLoading(true);
      
      // Cargar datos reales del backend Laravel
      const [circuitsResponse, statsResponse] = await Promise.all([
        apiService.getUserCircuits(),
        apiService.getProfileStats(),
      ]);

      console.log('📊 Circuitos cargados:', circuitsResponse);
      console.log('📈 Estadísticas cargadas:', statsResponse);

      if (circuitsResponse.success && circuitsResponse.data) {
        // Mapear estructura del backend a la esperada por el frontend
        const mappedCircuits = await Promise.all(
          circuitsResponse.data.circuits.map(async (assignment: any) => {
            let pdvsCount = 0;
            let progress = 0;
            
            try {
              // Obtener información completa del circuito con rutas (solo las de hoy para progreso)
              const routesResponse = await apiService.getCircuitRoutesAll(assignment.circuit.id, true);
              if (routesResponse.success) {
                // Para la pantalla principal, el progreso es 100% si hay rutas programadas para hoy
                progress = routesResponse.data.stats.total_routes > 0 ? 100 : 0;
              }
              
              // Obtener información completa del circuito con todas las rutas para contar PDVs totales
              const allRoutesResponse = await apiService.getCircuitRoutesAll(assignment.circuit.id, false);
              if (allRoutesResponse.success) {
                // Calcular total real de PDVs de todas las rutas
                pdvsCount = allRoutesResponse.data.stats.total_pdvs || 0;
              }
            } catch (error) {
              console.warn(`No se pudieron cargar rutas para circuito ${assignment.circuit.id}:`, error);
            }

            return {
              id: assignment.circuit.id,
              name: assignment.circuit.name,
              code: assignment.circuit.code,
              zonal_name: assignment.circuit.zonal_name,
              status: assignment.circuit.status,
              routes_count: assignment.routes_count,
              pdvs_count: pdvsCount,
              priority: assignment.priority,
              progress: progress,
            };
          })
        );
        setCircuits(mappedCircuits);
      }

      if (statsResponse.success) {
        setStats(statsResponse.data);
      }

    } catch (error) {
      console.error('❌ Error loading circuits:', error);
      
      // Fallback a datos de ejemplo en caso de error
      setCircuits([
        {
          id: 1,
          name: 'Circuito Centro',
          code: 'CIR-001',
          zonal_name: 'Lima Centro',
          status: 'active',
          routes_count: 8,
          pdvs_count: 45,
          priority: 1,
          progress: 75
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCircuits();
    setRefreshing(false);
  };

  const getStatusColor = (status: any) => {
    return (status === 'active' || status === true || status === 1) ? '#10b981' : '#64748b';
  };

  const getStatusText = (status: any) => {
    return (status === 'active' || status === true || status === 1) ? 'Activo' : 'Inactivo';
  };

  const handleViewDetails = (circuit: any) => {
    console.log('🔍 Navegando a rutas del circuito:', circuit.name, circuit.id);
    // Navegar a la pantalla de rutas del circuito (fuera de tabs)
    router.push(`/circuit-routes/${circuit.id}`);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      {/* Header con gradiente */}
      <LinearGradient
        colors={['#0f172a', '#1e3a8a', '#3b82f6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.headerTitle}>Mis Circuitos</Text>
            <Text style={styles.subtitle}>
              {circuits.filter(c => c.status === 'active' || c.status === true || c.status === 1).length} de {circuits.length} circuitos activos
            </Text>
          </View>
          
          <TouchableOpacity style={styles.filterButton}>
            <BlurView intensity={20} tint="light" style={styles.filterBlur}>
              <Ionicons name="filter" size={24} color="white" />
            </BlurView>
          </TouchableOpacity>
        </View>

        {/* Elementos decorativos */}
        <View style={styles.decorativeElements}>
          <View style={styles.circle1} />
          <View style={styles.dot1} />
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            tintColor="#3b82f6"
            colors={['#3b82f6']}
          />
        }
      >
        {/* Resumen de circuitos */}
        <BlurView intensity={15} tint="light" style={styles.summaryCard}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(16, 185, 129, 0.05)']}
            style={styles.summaryGradient}
          >
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Ionicons name="map" size={32} color="#3b82f6" />
                <Text style={styles.summaryNumber}>{circuits.length}</Text>
                <Text style={styles.summaryLabel}>Total Circuitos</Text>
              </View>
              
              <View style={styles.summaryDivider} />
              
              <View style={styles.summaryItem}>
                <Ionicons name="location" size={32} color="#10b981" />
                <Text style={styles.summaryNumber}>
                  {circuits.reduce((sum, c) => sum + c.pdvs_count, 0)}
                </Text>
                <Text style={styles.summaryLabel}>PDVs Totales</Text>
              </View>
            </View>
          </LinearGradient>
        </BlurView>

        {/* Lista de circuitos */}
        <View style={styles.circuitsList}>
          <Text style={styles.sectionTitle}>Circuitos Asignados</Text>
          
          {loading ? (
            <ActivityIndicator size="large" color={COLORS.primaryLight} style={{ marginTop: 50 }} />
          ) : (
            circuits.map((circuit, index) => (
              <CircuitCard 
                key={circuit.id} 
                circuit={circuit} 
                onViewDetails={handleViewDetails}
              />
            ))
          )}
        </View>

        {/* Estado vacío si no hay circuitos */}
        {circuits.length === 0 && !loading && (
          <BlurView intensity={10} tint="light" style={styles.emptyState}>
            <Ionicons name="map-outline" size={64} color="#94a3b8" />
            <Text style={styles.emptyTitle}>No tienes circuitos asignados</Text>
            <Text style={styles.emptyText}>
              Contacta a tu supervisor para que te asigne circuitos y rutas de trabajo
            </Text>
          </BlurView>
        )}
      </ScrollView>
    </View>
  );
}

// Componente para cada tarjeta de circuito
function CircuitCard({ circuit, onViewDetails }: { circuit: any; onViewDetails: (circuit: any) => void }) {
  const getStatusColor = (status: string) => {
    return status === 'active' ? '#10b981' : '#64748b';
  };

  const getStatusText = (status: string) => {
    return status === 'active' ? 'Activo' : 'Inactivo';
  };

  const getPriorityColor = (priority: number) => {
    switch (priority) {
      case 1: return '#ef4444';
      case 2: return '#f59e0b';
      case 3: return '#3b82f6';
      default: return '#64748b';
    }
  };

  return (
    <TouchableOpacity style={styles.circuitCard}>
      <BlurView intensity={15} tint="light" style={styles.circuitBlur}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
          style={styles.circuitGradient}
        >
          <View style={styles.circuitHeader}>
            <View style={styles.circuitInfo}>
              <Text style={styles.circuitName}>{circuit.name}</Text>
              <Text style={styles.circuitCode}>{circuit.code}</Text>
              {circuit.zonal_name && (
                <Text style={styles.zonalName}>Zonal: {circuit.zonal_name}</Text>
              )}
            </View>
            
            <View style={styles.circuitBadges}>
              <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(circuit.priority) + '20' }]}>
                <Text style={[styles.priorityText, { color: getPriorityColor(circuit.priority) }]}>
                  P{circuit.priority}
                </Text>
              </View>
              
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(circuit.status) + '20' }]}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(circuit.status) }]} />
                <Text style={[styles.statusText, { color: getStatusColor(circuit.status) }]}>
                  {getStatusText(circuit.status)}
                </Text>
              </View>
            </View>
          </View>
          
          <View style={styles.circuitStats}>
            <View style={styles.statRow}>
              <View style={styles.statItem}>
                <Ionicons name="trail-sign-outline" size={20} color="#3b82f6" />
                <Text style={styles.statText}>{circuit.routes_count} rutas</Text>
              </View>
              
              <View style={styles.statItem}>
                <Ionicons name="location-outline" size={20} color="#10b981" />
                <Text style={styles.statText}>{circuit.pdvs_count} PDVs</Text>
              </View>
            </View>
            
            {/* Barra de progreso */}
            <View style={styles.progressContainer}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Progreso del circuito</Text>
                <Text style={styles.progressValue}>{circuit.progress}%</Text>
              </View>
              <View style={styles.progressBar}>
                <LinearGradient
                  colors={['#3b82f6', '#10b981']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progress, { width: `${circuit.progress || 0}%` }]}
                />
              </View>
            </View>
          </View>
          
          <TouchableOpacity 
            style={styles.viewDetailsButton}
            onPress={() => onViewDetails(circuit)}
          >
            <Text style={styles.viewDetailsText}>Ver Detalles</Text>
            <Ionicons name="chevron-forward" size={16} color="#3b82f6" />
          </TouchableOpacity>
        </LinearGradient>
      </BlurView>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 30,
    paddingHorizontal: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#cbd5e1',
    fontWeight: '400',
  },
  filterButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  filterBlur: {
    padding: 12,
  },
  decorativeElements: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    zIndex: 1,
  },
  circle1: {
    position: 'absolute',
    top: 20,
    right: 60,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  dot1: {
    position: 'absolute',
    bottom: 40,
    left: 30,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34d399',
  },
  content: {
    flex: 1,
    padding: 20,
    marginTop: -20,
    zIndex: 3,
  },
  summaryCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  summaryGradient: {
    padding: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 60,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 20,
  },
  summaryNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  circuitsList: {
    marginBottom: 100,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  circuitCard: {
    marginBottom: 16,
    borderRadius: 20,
    overflow: 'hidden',
  },
  circuitBlur: {
    flex: 1,
  },
  circuitGradient: {
    padding: 20,
  },
  circuitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  circuitInfo: {
    flex: 1,
  },
  circuitName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  circuitCode: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '600',
    marginBottom: 4,
  },
  zonalName: {
    fontSize: 13,
    color: '#64748b',
  },
  circuitBadges: {
    alignItems: 'flex-end',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  circuitStats: {
    marginBottom: 16,
  },
  statRow: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 16,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  progressContainer: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  progressValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: 'bold',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#e2e8f0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progress: {
    height: '100%',
    borderRadius: 3,
  },
  viewDetailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 12,
    gap: 6,
  },
  viewDetailsText: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '600',
  },
  emptyState: {
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    marginTop: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
  },
});