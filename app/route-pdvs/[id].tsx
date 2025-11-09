import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import React, { useEffect, useState, useCallback } from 'react';
import {
    ActivityIndicator,
    Linking,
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

export default function RoutePdvsScreen() {
  const { id, circuitId } = useLocalSearchParams();
  const router = useRouter();

  // 🚀 Navegar a pantalla de visita
  const handleStartVisit = (pdv: any) => {
    console.log('🏪 Iniciando/Continuando visita al PDV:', pdv.name);
    // Si hay una visita en progreso, pasar el visit_id
    const params = new URLSearchParams();
    params.append('routeId', id.toString());
    if (pdv.visit_id) {
      params.append('visitId', pdv.visit_id.toString());
    }
    router.push(`/pdv-visit/${pdv.id}?${params.toString()}`);
  };

  // 📝 Navegar a pantalla de solicitud de cambio
  const handleRequestChange = (pdv: any) => {
    console.log('📝 Solicitando cambio para PDV:', pdv.name);
    // Pasar los datos del PDV como parámetros
    const params = new URLSearchParams();
    params.append('pdvId', pdv.id.toString());
    params.append('pdvName', pdv.name || '');
    params.append('currentAddress', pdv.address || '');
    params.append('currentReference', pdv.reference || '');
    if (pdv.latitude) params.append('currentLatitude', pdv.latitude.toString());
    if (pdv.longitude) params.append('currentLongitude', pdv.longitude.toString());
    router.push(`/pdv-change-request/${pdv.id}?${params.toString()}`);
  };

  // 🔄 Recargar PDVs después de una visita
  const refreshPdvs = () => {
    loadRoutePdvs();
  };
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [route, setRoute] = useState<any>(null);
  const [pdvs, setPdvs] = useState<any[]>([]);

  useEffect(() => {
    loadRoutePdvs();
  }, [id]);

  // 🔄 Actualizar automáticamente cuando la pantalla vuelve a estar en foco
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 Pantalla de PDVs en foco - Actualizando datos...');
      loadRoutePdvs(false); // false = no mostrar loading para actualizaciones automáticas
    }, [id])
  );

  const loadRoutePdvs = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      
      console.log('🔍 Cargando PDVs de la ruta:', id);
      
      // Usar el nuevo endpoint específico para PDVs de ruta
      // false = mostrar todos los PDVs (permite extrarutas)
      const response = await apiService.getRoutePdvs(Number(id), false);
      
      if (response.success) {
        setRoute(response.data.route);
        setPdvs(response.data.pdvs);
        
        console.log('📍 PDVs de la ruta cargados:', response.data.pdvs.length);
        console.log('🔍 PDVs visitados hoy:', response.data.pdvs.filter((p: any) => p.visited_today).length);
        console.log('🔍 Filtro aplicado:', response.data.filter_today_only ? 'Solo si tiene visita hoy' : 'Todos los PDVs');
      }
      
    } catch (error) {
      console.error('❌ Error loading route PDVs:', error);
      // Fallback en caso de error
      setRoute({
        id: id,
        name: `Ruta ${id}`,
        code: `R-${id}`
      });
      setPdvs([]);
    } finally {
      if (showLoading) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  };

  const handleOpenMaps = (pdv: any) => {
    const url = `https://maps.google.com/?q=${pdv.latitude},${pdv.longitude}`;
    Linking.openURL(url);
  };

  const handleGoBack = () => {
    router.back();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
        <Text style={styles.loadingText}>Cargando PDVs...</Text>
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
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerTitle}>PDVs de la Ruta</Text>
              {refreshing && (
                <ActivityIndicator size="small" color="white" style={styles.refreshIndicator} />
              )}
            </View>
            <Text style={styles.subtitle}>
              {route?.name} - {pdvs.length} puntos de venta
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Información de la ruta */}
        <BlurView intensity={15} tint="light" style={styles.routeInfoCard}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(16, 185, 129, 0.05)']}
            style={styles.routeInfoGradient}
          >
            <View style={styles.routeInfo}>
              <View style={styles.infoRow}>
                <Ionicons name="trail-sign" size={20} color="#3b82f6" />
                <View style={styles.routeNameContainer}>
                  <Text style={styles.infoText}>Ruta: {route?.name}</Text>
                  {(() => {
                    const routeTelegestionValue = route?.telegestion;
                    const isTelegestion = Boolean(
                      routeTelegestionValue === true || 
                      routeTelegestionValue === 1 || 
                      routeTelegestionValue === '1' ||
                      routeTelegestionValue === 'true'
                    );
                    return isTelegestion ? (
                      <View style={styles.telegestionBadge}>
                        <Ionicons name="radio" size={12} color="#3b82f6" />
                        <Text style={styles.telegestionText}>Telegestión</Text>
                      </View>
                    ) : null;
                  })()}
                </View>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="location" size={20} color="#10b981" />
                <Text style={styles.infoText}>Total PDVs: {pdvs.length}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="checkmark-circle" size={20} color="#f59e0b" />
                <Text style={styles.infoText}>
                  Visitados: {pdvs.filter(p => p.recent_visits_count > 0).length}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </BlurView>

        {/* Lista de PDVs */}
        <View style={styles.pdvsList}>
          <Text style={styles.sectionTitle}>Puntos de Venta</Text>
          
          {pdvs.map((pdv, index) => (
            <PdvCard
              key={pdv.id}
              pdv={pdv}
              onOpenMaps={handleOpenMaps}
              onStartVisit={handleStartVisit}
              onRequestChange={handleRequestChange}
            />
          ))}
        </View>

        {/* Estado vacío */}
        {pdvs.length === 0 && (
          <BlurView intensity={10} tint="light" style={styles.emptyState}>
            <Ionicons name="location-outline" size={64} color="#94a3b8" />
            <Text style={styles.emptyTitle}>No hay PDVs asignados</Text>
            <Text style={styles.emptyText}>
              Esta ruta aún no tiene puntos de venta configurados
            </Text>
          </BlurView>
        )}
      </ScrollView>
    </View>
  );
}

// Componente para cada tarjeta de PDV
function PdvCard({ pdv, onOpenMaps, onStartVisit, onRequestChange }: { pdv: any; onOpenMaps: (pdv: any) => void; onStartVisit: (pdv: any) => void; onRequestChange: (pdv: any) => void }) {
  const getClassificationColor = (classification: string) => {
    switch (classification) {
      case 'A': return '#10b981';
      case 'B': return '#f59e0b';
      case 'C': return '#ef4444';
      default: return '#64748b';
    }
  };

  return (
    <BlurView intensity={15} tint="light" style={styles.pdvCard}>
      <LinearGradient
        colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
        style={styles.pdvCardGradient}
      >
        <View style={styles.pdvHeader}>
          <View style={styles.pdvInfo}>
            <Text style={styles.pdvName}>{pdv.name}</Text>
            <Text style={styles.pdvCode}>ID: {pdv.pos_id}</Text>
          </View>
          
          <View style={styles.pdvBadges}>
            {pdv.visit_in_progress && (
              <View style={[styles.inProgressBadge, { backgroundColor: 'rgba(245, 158, 11, 0.2)' }]}>
                <Ionicons name="time" size={12} color="#f59e0b" />
                <Text style={[styles.inProgressText, { color: '#f59e0b' }]}>
                  Falta Finalizar
                </Text>
              </View>
            )}
            {!pdv.visit_in_progress && pdv.visited_today && (
              <View style={[styles.visitedBadge, { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
                <Ionicons name="checkmark-circle" size={12} color="#10b981" />
                <Text style={[styles.visitedText, { color: '#10b981' }]}>
                  Visitado Hoy
                </Text>
              </View>
            )}
          </View>
        </View>
        
        <View style={styles.pdvDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="location" size={16} color="#3b82f6" />
            <Text style={styles.detailText}>
              {pdv.address}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Ionicons name="business" size={16} color="#f59e0b" />
            <Text style={styles.detailText}>
              Estado: {pdv.status}
            </Text>
          </View>
        </View>
        
        <View style={styles.pdvActions}>
          <TouchableOpacity 
            style={styles.mapsButton}
            onPress={() => onOpenMaps(pdv)}
          >
            <Ionicons name="map" size={16} color="#3b82f6" />
            <Text style={styles.mapsButtonText}>Ver en Mapa</Text>
          </TouchableOpacity>
          
          {pdv.visit_in_progress ? (
            <TouchableOpacity 
              style={styles.continueVisitButton}
              onPress={() => onStartVisit(pdv)}
            >
              <Ionicons name="play-circle" size={16} color="#f59e0b" />
              <Text style={styles.continueVisitButtonText}>Continuar Visita</Text>
            </TouchableOpacity>
          ) : !pdv.visited_today ? (
            <TouchableOpacity 
              style={styles.visitButton}
              onPress={() => onStartVisit(pdv)}
            >
              <Ionicons name="location" size={16} color="#10b981" />
              <Text style={styles.visitButtonText}>Iniciar Visita</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.visitedButton}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={styles.visitedButtonText}>Ya Visitado</Text>
            </View>
          )}
        </View>

        {/* Botón para solicitar cambio */}
        <TouchableOpacity 
          style={styles.changeRequestButton}
          onPress={() => onRequestChange(pdv)}
        >
          <Ionicons name="create-outline" size={16} color="#f59e0b" />
          <Text style={styles.changeRequestButtonText}>Solicitar Cambio</Text>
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
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: 'white',
  },
  refreshIndicator: {
    marginLeft: 8,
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
  routeInfoCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  routeInfoGradient: {
    padding: 20,
  },
  routeInfo: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  routeNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  infoText: {
    fontSize: 16,
    color: 'white',
    fontWeight: '500',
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
  pdvsList: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
    marginBottom: 15,
  },
  pdvCard: {
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 15,
  },
  pdvCardGradient: {
    padding: 20,
  },
  pdvHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  pdvInfo: {
    flex: 1,
  },
  pdvName: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
  },
  pdvCode: {
    fontSize: 14,
    color: '#3b82f6',
    marginTop: 2,
    fontWeight: '600',
  },
  pdvAddress: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
  },
  pdvBadges: {
    alignItems: 'flex-end',
  },
  visitedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 4,
  },
  visitedText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inProgressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 4,
  },
  inProgressText: {
    fontSize: 12,
    fontWeight: '600',
  },
  continueVisitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    gap: 6,
  },
  continueVisitButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f59e0b',
  },
  pdvDetails: {
    gap: 8,
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: 'white',
    opacity: 0.8,
  },
  pdvActions: {
    flexDirection: 'row',
    gap: 10,
  },
  mapsButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    gap: 6,
  },
  mapsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
  visitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    gap: 6,
  },
  visitButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  visitedButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    gap: 6,
  },
  visitedButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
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
  changeRequestButton: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    gap: 6,
  },
  changeRequestButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f59e0b',
  },
});