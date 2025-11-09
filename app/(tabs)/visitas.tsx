import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { apiService } from '../../services/ApiService';
import {
  debugDate,
  formatRelativeDate,
  getPeruDateString,
  getPeruNow,
  getPeruTimeString,
  getPeruYesterdayString
} from '../../utils/dateUtils';

const collectRawTextNodes = (node: React.ReactNode, parentIsText: boolean = false): string[] => {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return [];
  }

  if (typeof node === 'string' || typeof node === 'number') {
    const value = String(node);
    return parentIsText || value.trim().length === 0 ? [] : [value];
  }

  if (Array.isArray(node)) {
    return node.flatMap((child) => collectRawTextNodes(child, parentIsText));
  }

  if (React.isValidElement(node)) {
    const element = node as React.ReactElement<any>;
    const childType: any = element.type;
    const typeName =
      typeof childType === 'string'
        ? childType
        : childType?.displayName || childType?.name || '';

    const isTextLike =
      childType === Text ||
      (typeof childType === 'string' && typeName.toLowerCase().includes('text'));

    return collectRawTextNodes(element.props?.children, parentIsText || isTextLike);
  }

  return [];
};

const { width, height } = Dimensions.get('window');

// Paleta de colores premium con psicología del color aplicada
const COLORS = {
  primary: '#6366f1',      // Indigo - Confianza y profesionalismo
  primaryLight: '#818cf8',
  primaryDark: '#4f46e5',
  secondary: '#06d6a0',    // Emerald - Éxito y progreso
  accent: '#f59e0b',       // Amber - Atención y energía
  background: '#fafbfc',   // Casi blanco con calidez
  surface: '#ffffff',      // Blanco puro para contraste
  text: '#0f172a',         // Slate-900 para legibilidad óptima
  textSecondary: '#475569', // Slate-600 para jerarquía
  textMuted: '#94a3b8',    // Slate-400 para información secundaria
  success: '#10b981',      // Green-500
  successBg: '#d1fae5',    // Green-100
  warning: '#f59e0b',      // Amber-500
  warningBg: '#fef3c7',    // Amber-100
  error: '#ef4444',        // Red-500
  errorBg: '#fee2e2',      // Red-100
  border: '#e2e8f0',       // Slate-200
  shadow: 'rgba(15, 23, 42, 0.04)',
};

interface Visit {
  visit_id: number;
  pdv: {
    id: number;
    name: string;
    address: string;
    classification: string;
    status: string;
  };
  route: {
    id: number;
    name: string;
  };
  circuit: {
    id: number;
    name: string;
  };
  check_in_at: string;
  check_out_at: string | null;
  duration_minutes: number | null;
  distance_to_pdv_meters: number;
  visit_status: 'completed' | 'in_progress' | 'cancelled';
  is_valid: boolean;
  has_photo: boolean;
  photo_url: string | null;
  notes: string | null;
  date: string;
  time: string;
}

interface VisitsData {
  visits: Visit[];
  pagination: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
  };
  summary: {
    total_visits: number;
    completed_visits: number;
    in_progress_visits: number;
    cancelled_visits: number;
  };
}

export default function VisitasScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [visitsData, setVisitsData] = useState<VisitsData | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'completed' | 'in_progress' | 'cancelled'>('all');
  const [textIssue, setTextIssue] = useState<{
    visitId: number;
    rawTexts: string[];
    itemSnapshot: {
      visit_id: number;
      pdv: Visit['pdv'];
      route: Visit['route'];
      circuit: Visit['circuit'];
      visit_status: Visit['visit_status'];
      date: string;
      time: string;
    };
  } | null>(null);
  const reportedTextIssuesRef = useRef<Set<string>>(new Set());
  
  // Estados para filtro de fechas
  const [selectedDate, setSelectedDate] = useState<string>('today'); // 'today', 'yesterday', 'custom', 'all'
  const [customDate, setCustomDate] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showNativeDatePicker, setShowNativeDatePicker] = useState(false);
  const [selectedDateValue, setSelectedDateValue] = useState<Date>(() => {
    const peruNow = getPeruNow();
    return peruNow;
  });

  const loadVisits = async (refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      
      // Preparar parámetros de filtro
      const params: any = {};
      
      // Filtro de estado
      if (selectedFilter !== 'all') {
        params.status = selectedFilter;
      }
      
      // Filtro de fecha - Usar zona horaria de Perú
      const today = getPeruDateString();
      const yesterday = getPeruYesterdayString();
      
      console.log('🕐 Fechas de filtro (Perú):', {
        today,
        yesterday
      });
      
      // Debug adicional
      debugDateFilter();
      
      switch (selectedDate) {
        case 'today':
          params.date_from = today;
          params.date_to = today;
          break;
        case 'yesterday':
          params.date_from = yesterday;
          params.date_to = yesterday;
          break;
        case 'custom':
          if (customDate) {
            params.date_from = customDate;
            params.date_to = customDate;
          }
          break;
        case 'all':
        default:
          // No agregar filtro de fecha - mostrar todas
          break;
      }
      
      console.log('🔍 Cargando visitas con filtros:', params);
      const response = await apiService.getAllMyVisits(params);
      
      if (response.success) {
        const rawData = response.data || {};
        const rawVisits = rawData.visits ?? [];

        let visitsArray: any[] = [];
        if (Array.isArray(rawVisits)) {
          visitsArray = rawVisits;
        } else if (rawVisits?.data && Array.isArray(rawVisits.data)) {
          visitsArray = rawVisits.data;
        } else if (rawVisits && typeof rawVisits === 'object') {
          visitsArray = Object.values(rawVisits);
        }

        const normalizedVisits: Visit[] = visitsArray
          .filter((visit) => visit && typeof visit === 'object' && !Array.isArray(visit))
          .map((visit: any) => ({
            visit_id: visit.visit_id,
            pdv: {
              id: visit.pdv?.id ?? 0,
              name: visit.pdv?.name ?? 'PDV sin nombre',
              address: visit.pdv?.address ?? 'Dirección no disponible',
              classification: visit.pdv?.classification ?? 'Sin clasificación',
              status: visit.pdv?.status ?? 'desconocido',
            },
            route: {
              id: visit.route?.id ?? 0,
              name: visit.route?.name ?? 'Sin ruta',
            },
            circuit: {
              id: visit.circuit?.id ?? 0,
              name: visit.circuit?.name ?? 'Sin circuito',
            },
            check_in_at: visit.check_in_at,
            check_out_at: visit.check_out_at ?? null,
            duration_minutes: visit.duration_minutes ?? null,
            distance_to_pdv_meters: visit.distance_to_pdv_meters ?? 0,
            visit_status: visit.visit_status ?? 'completed',
            is_valid: Boolean(visit.is_valid),
            has_photo: Boolean(visit.has_photo),
            photo_url: visit.photo_url ?? null,
            notes: visit.notes ?? null,
            date: visit.date ?? (visit.check_in_at ? getPeruDateString(visit.check_in_at) : ''),
            time:
              visit.time ??
              (visit.check_in_at
                ? getPeruTimeString(visit.check_in_at)
                : ''),
          }));

        const filteredByStatus =
          selectedFilter === 'all'
            ? normalizedVisits
            : normalizedVisits.filter((visit) => visit.visit_status === selectedFilter);

        const summaryFromApi = rawData.summary || {};
        const computedSummary = {
          total_visits: summaryFromApi.total_visits ?? normalizedVisits.length,
          completed_visits:
            summaryFromApi.completed_visits ??
            normalizedVisits.filter((visit) => visit.visit_status === 'completed').length,
          in_progress_visits:
            summaryFromApi.in_progress_visits ??
            normalizedVisits.filter((visit) => visit.visit_status === 'in_progress').length,
          cancelled_visits:
            summaryFromApi.cancelled_visits ??
            normalizedVisits.filter((visit) => visit.visit_status === 'cancelled').length,
        };

        const paginationFromApi = rawData.pagination || {};
        const perPageFromApi =
          paginationFromApi.per_page !== undefined && paginationFromApi.per_page !== null
            ? paginationFromApi.per_page
            : undefined;
        const resolvedPerPage = perPageFromApi !== undefined ? perPageFromApi : filteredByStatus.length || 1;
        const normalizedPagination = {
          current_page: paginationFromApi.current_page ?? 1,
          last_page: paginationFromApi.last_page ?? 1,
          per_page: resolvedPerPage,
          total: paginationFromApi.total ?? filteredByStatus.length,
          from: paginationFromApi.from ?? (filteredByStatus.length > 0 ? 1 : 0),
          to: paginationFromApi.to ?? filteredByStatus.length,
        };

        setVisitsData({
          visits: filteredByStatus,
          pagination: normalizedPagination,
          summary: computedSummary,
        });

        console.log('✅ Visitas cargadas:', filteredByStatus.length);
        console.log(
          '📋 Detalles de visitas:',
          filteredByStatus.map((v) => ({
            id: v.visit_id,
            date: v.date,
            check_in: v.check_in_at,
            status: v.visit_status,
          }))
        );
      }
    } catch (error) {
      console.error('❌ Error cargando visitas:', error);
      Alert.alert('Error', 'No se pudieron cargar las visitas');
    } finally {
      setLoading(false);
      if (refresh) setRefreshing(false);
    }
  };

  useEffect(() => {
    loadVisits();
  }, [selectedFilter, selectedDate, customDate]);

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'completed': 
        return { 
          color: COLORS.success, 
          bg: COLORS.successBg, 
          text: 'Completada',
          icon: 'checkmark-circle'
        };
      case 'in_progress': 
        return { 
          color: COLORS.warning, 
          bg: COLORS.warningBg, 
          text: 'En Progreso',
          icon: 'time'
        };
      case 'cancelled': 
        return { 
          color: COLORS.error, 
          bg: COLORS.errorBg, 
          text: 'Cancelada',
          icon: 'close-circle'
        };
      default: 
        return { 
          color: COLORS.textMuted, 
          bg: COLORS.border, 
          text: status,
          icon: 'help-circle'
        };
    }
  };

  const formatDate = (dateString: string, originalDate?: string) => {
    if (!dateString && !originalDate) {
      return 'Sin fecha';
    }

    const visitDateStr = dateString.includes('T') ? getPeruDateString(dateString) : dateString;
    const todayStr = getPeruDateString();
    const yesterdayStr = getPeruYesterdayString();

    // Debug para troubleshooting
    debugDate(originalDate ?? dateString, 'Visita');

    if (visitDateStr === todayStr) {
      return 'Hoy';
    }

    if (visitDateStr === yesterdayStr) {
      return 'Ayer';
    }

    return formatRelativeDate(originalDate ?? `${visitDateStr}T00:00:00`);
  };

  // Función para debuggear el filtro de fechas
  const debugDateFilter = () => {
    const today = getPeruDateString();
    const yesterday = getPeruYesterdayString();
    
    console.log('🔍 Debug Filtro de Fechas:', {
      selectedDate,
      today,
      yesterday,
      currentTime: new Date().toISOString()
    });
  };

  const formatDuration = (minutes: number | null) => {
    if (!minutes) return 'N/A';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const handleDeleteVisit = async (visitId: number) => {
    Alert.alert(
      'Eliminar Visita',
      '¿Estás seguro de que quieres eliminar esta visita en progreso? Esta acción no se puede deshacer.',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await apiService.deleteVisit(visitId);
              
              if (response.success) {
                Alert.alert('Éxito', 'Visita eliminada correctamente');
                // Recargar visitas
                await loadVisits(true);
              } else {
                Alert.alert('Error', response.message || 'No se pudo eliminar la visita');
              }
            } catch (error: any) {
              console.error('❌ Error eliminando visita:', error);
              const errorMessage = error.response?.data?.message || error.message || 'Error al eliminar la visita';
              Alert.alert('Error', errorMessage);
            }
          },
        },
      ]
    );
  };

  // Funciones para manejo de fechas
  // Función para formatear fecha a DD/MM/YYYY
  const formatDateToDDMMYYYY = (dateString: string): string => {
    if (!dateString) return '';
    const date = new Date(dateString + 'T00:00:00');
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Función para convertir DD/MM/YYYY a YYYY-MM-DD
  const convertDDMMYYYYToYYYYMMDD = (dateStr: string): string => {
    const [day, month, year] = dateStr.split('/');
    return `${year}-${month}-${day}`;
  };

  const getDateLabel = (dateType: string) => {
    switch (dateType) {
      case 'today':
        return 'Hoy';
      case 'yesterday':
        return 'Ayer';
      case 'custom':
        return customDate ? formatDateToDDMMYYYY(customDate) : 'Fecha';
      case 'all':
        return 'Todas';
      default:
        return 'Hoy';
    }
  };

  const handleDateSelect = (dateType: string) => {
    setSelectedDate(dateType);
    if (dateType === 'custom') {
      setShowDatePicker(true);
    }
  };

  const handleCustomDateSelect = (date: string) => {
    setCustomDate(date);
    setShowDatePicker(false);
    setShowNativeDatePicker(false);
  };

  const handleDatePickerChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowNativeDatePicker(false);
    }
    
    if (selectedDate) {
      // Validar que la fecha no sea futura
      const today = getPeruNow();
      today.setHours(23, 59, 59, 999);
      
      if (selectedDate > today) {
        Alert.alert('Error', 'No puedes seleccionar una fecha futura');
        return;
      }
      
      setSelectedDateValue(selectedDate);
      
      // Convertir a formato YYYY-MM-DD para guardar
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      
      setCustomDate(dateStr);
      
      // Si es Android, cerrar el picker y aplicar la fecha
      if (Platform.OS === 'android') {
        handleCustomDateSelect(dateStr);
      }
    }
  };

  const handleConfirmDate = () => {
    if (selectedDateValue) {
      const year = selectedDateValue.getFullYear();
      const month = String(selectedDateValue.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDateValue.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      handleCustomDateSelect(dateStr);
    }
  };

  useEffect(() => {
    if (textIssue) {
      const { visitId, rawTexts, itemSnapshot } = textIssue;
      console.error('🚨 Texto sin <Text> detectado en VisitasScreen', {
        visitId,
        rawTexts,
        itemSnapshot,
      });
      Alert.alert(
        'Depuración: Texto sin <Text>',
        [
          `Visita ID: ${visitId}`,
          'Textos detectados:',
          ...rawTexts.map((text, index) => `${index + 1}. "${text}"`),
          '',
          'Consulta la consola para ver el objeto completo.',
        ].join('\n'),
        [{ text: 'OK', onPress: () => setTextIssue(null) }]
      );
    }
  }, [textIssue]);

  const renderVisitCard = ({ item, index }: { item: Visit; index: number }) => {
    if (!item || typeof item !== 'object') {
      console.warn('Visita inválida recibida en renderVisitCard:', item);
      return null;
    }

    const statusConfig = getStatusConfig(item.visit_status);
    const cardDelay = index * 50; // Animación escalonada

    const gradientContent = (
      <View style={styles.cardInner}>
        {React.Children.toArray([
          <View style={styles.visitHeader} key="header">
            <View style={styles.visitMainInfo}>
              <Text style={styles.pdvName} numberOfLines={1}>{item.pdv.name}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location" size={14} color={COLORS.textMuted} />
                <Text style={styles.address} numberOfLines={1}>{item.pdv.address}</Text>
              </View>
            </View>
            
            <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg }]}>
              <Ionicons name={statusConfig.icon as any} size={14} color={statusConfig.color} />
              <Text style={[styles.statusText, { color: statusConfig.color }]}>
                {statusConfig.text}
              </Text>
            </View>
          </View>,
          <View style={styles.metaContainer} key="meta">
            {React.Children.toArray([
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Ionicons name="business" size={14} color={COLORS.primary} />
                  <Text style={styles.metaText}>{item.circuit.name}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="git-branch" size={14} color={COLORS.primary} />
                  <Text style={styles.metaText}>{item.route.name}</Text>
                </View>
              </View>,
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Ionicons name="calendar" size={14} color={COLORS.textMuted} />
                  <Text style={styles.metaText}>{formatDate(item.date, item.check_in_at)} • {item.time}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="navigate" size={14} color={COLORS.textMuted} />
                  <Text style={styles.metaText}>{item.distance_to_pdv_meters}m</Text>
                </View>
              </View>,
              item.duration_minutes
                ? (
                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons name="stopwatch" size={14} color={COLORS.secondary} />
                      <Text style={styles.metaText}>Duración: {formatDuration(item.duration_minutes)}</Text>
                    </View>
                  </View>
                )
                : null
            ])}
          </View>,
          <View style={styles.featuresRow} key="features">
            {React.Children.toArray([
              <View style={styles.features}>
                {item.has_photo ? (
                  <View style={[styles.feature, styles.successFeature]}>
                    <Ionicons name="camera" size={12} color={COLORS.success} />
                    <Text style={styles.featureText}>Foto</Text>
                  </View>
                ) : null}
                {item.is_valid ? (
                  <View style={[styles.feature, styles.validFeature]}>
                    <Ionicons name="shield-checkmark" size={12} color={COLORS.success} />
                    <Text style={styles.featureText}>Válida</Text>
                  </View>
                ) : null}
              </View>,
              <View style={styles.progressContainer}>
                <View 
                  style={[
                    styles.progressBar, 
                    { 
                      backgroundColor: statusConfig.color,
                      width: item.visit_status === 'completed' ? '100%' : 
                             item.visit_status === 'in_progress' ? '60%' : '25%'
                    }
                  ]} 
                />
              </View>
            ])}
          </View>,
          item.visit_status === 'in_progress' ? (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteVisit(item.visit_id)}
              activeOpacity={0.7}
              key="delete"
            >
              <Ionicons name="trash-outline" size={16} color={COLORS.error} />
              <Text style={styles.deleteButtonText}>Eliminar Visita</Text>
            </TouchableOpacity>
          ) : null
        ])}
      </View>
    );

    const rawTexts = collectRawTextNodes(gradientContent);
    if (rawTexts.length > 0) {
      const issueKey = `${item.visit_id}-${rawTexts.join('|')}`;
      if (!reportedTextIssuesRef.current.has(issueKey)) {
        reportedTextIssuesRef.current.add(issueKey);
        setTimeout(() => {
          setTextIssue({
            visitId: item.visit_id,
            rawTexts,
            itemSnapshot: {
              visit_id: item.visit_id,
              pdv: item.pdv,
              route: item.route,
              circuit: item.circuit,
              visit_status: item.visit_status,
              date: item.date,
              time: item.time,
            },
          });
        }, 0);
      }
    }

    return (
      <BlurView 
        intensity={20} 
        tint="light" 
        style={[styles.visitCard, { opacity: 1 }]}
      >
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.9)', 'rgba(255, 255, 255, 0.7)']}
          style={styles.cardGradient}
        >
          {gradientContent}
        </LinearGradient>
      </BlurView>
    );
  };

  const renderFilterButton = (filter: typeof selectedFilter, label: string, count?: number) => (
    <TouchableOpacity
      style={[
        styles.filterButton, 
        selectedFilter === filter && styles.filterButtonActive
      ]}
      onPress={() => setSelectedFilter(filter)}
      activeOpacity={0.7}
    >
      {selectedFilter === filter && (
        <LinearGradient
          colors={[COLORS.primary, COLORS.primaryDark]}
          style={styles.filterGradient}
        />
      )}
      <Text style={[
        styles.filterText, 
        selectedFilter === filter && styles.filterTextActive
      ]}>
        {label} {count !== undefined ? `(${count})` : ''}
      </Text>
    </TouchableOpacity>
  );

  const renderSummaryCard = (title: string, value: number, icon: string, color: string, bgColor: string) => (
    <BlurView intensity={30} tint="light" style={styles.summaryCard}>
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.8)']}
        style={styles.summaryCardContent}
      >
        <View style={[styles.summaryIcon, { backgroundColor: bgColor }]}>
          <Ionicons name={icon as any} size={20} color={color} />
        </View>
        <Text style={styles.summaryNumber}>{value}</Text>
        <Text style={styles.summaryLabel}>{title}</Text>
      </LinearGradient>
    </BlurView>
  );

  if (loading) {
    return (
      <LinearGradient
        colors={[COLORS.primary, COLORS.primaryLight]}
        style={styles.loadingContainer}
      >
        <BlurView intensity={20} tint="light" style={styles.loadingCard}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Cargando historial de visitas...</Text>
        </BlurView>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      
      {/* Header con gradiente premium */}
      <LinearGradient
        colors={[COLORS.primary, COLORS.primaryDark]}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.title}>Mis Visitas</Text>
          {visitsData && (
          <Text style={styles.subtitle}>
            {(visitsData.pagination?.total ?? visitsData.summary.total_visits)} visitas registradas
          </Text>
          )}
        </View>
      </LinearGradient>

      {/* Summary Cards con glassmorphism */}
      {visitsData && (
        <View style={styles.summaryContainer}>
          {renderSummaryCard(
            'Completadas',
            visitsData.summary.completed_visits,
            'checkmark-circle',
            COLORS.success,
            COLORS.successBg
          )}
          {renderSummaryCard(
            'En Progreso',
            visitsData.summary.in_progress_visits,
            'time',
            COLORS.warning,
            COLORS.warningBg
          )}
          {renderSummaryCard(
            'Canceladas',
            visitsData.summary.cancelled_visits,
            'close-circle',
            COLORS.error,
            COLORS.errorBg
          )}
        </View>
      )}

      {/* Filters con micro-interacciones */}
      <View style={styles.filtersContainer}>
        {renderFilterButton('all', 'Todas', visitsData?.summary.total_visits)}
        {renderFilterButton('completed', 'Completadas', visitsData?.summary.completed_visits)}
        {renderFilterButton('in_progress', 'Progreso', visitsData?.summary.in_progress_visits)}
      </View>

      {/* Filtro de fechas */}
      <View style={styles.dateFiltersContainer}>
        <Text style={styles.dateFiltersTitle}>Filtrar por fecha:</Text>
        <View style={styles.dateFiltersRow}>
          <TouchableOpacity
            style={[
              styles.dateFilterButton,
              selectedDate === 'today' && styles.dateFilterButtonActive
            ]}
            onPress={() => handleDateSelect('today')}
          >
            <Text style={[
              styles.dateFilterText,
              selectedDate === 'today' && styles.dateFilterTextActive
            ]}>
              Hoy
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[
              styles.dateFilterButton,
              selectedDate === 'yesterday' && styles.dateFilterButtonActive
            ]}
            onPress={() => handleDateSelect('yesterday')}
          >
            <Text style={[
              styles.dateFilterText,
              selectedDate === 'yesterday' && styles.dateFilterTextActive
            ]}>
              Ayer
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[
              styles.dateFilterButton,
              selectedDate === 'custom' && styles.dateFilterButtonActive
            ]}
            onPress={() => handleDateSelect('custom')}
          >
            <Text style={[
              styles.dateFilterText,
              selectedDate === 'custom' && styles.dateFilterTextActive
            ]}>
              {getDateLabel('custom')}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[
              styles.dateFilterButton,
              selectedDate === 'all' && styles.dateFilterButtonActive
            ]}
            onPress={() => handleDateSelect('all')}
          >
            <Text style={[
              styles.dateFilterText,
              selectedDate === 'all' && styles.dateFilterTextActive
            ]}>
              Todas
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Lista optimizada con rendimiento */}
      <FlatList
        data={visitsData?.visits || []}
        renderItem={renderVisitCard}
        keyExtractor={(item) => `visit-${item.visit_id}`}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadVisits(true)}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
            progressBackgroundColor={COLORS.surface}
          />
        }
        initialNumToRender={10}
        maxToRenderPerBatch={5}
        windowSize={10}
        removeClippedSubviews={true}
        ListEmptyComponent={
          <BlurView intensity={20} tint="light" style={styles.emptyContainer}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.9)', 'rgba(255, 255, 255, 0.7)']}
              style={styles.emptyContent}
            >
              <View style={styles.emptyIcon}>
                <Ionicons name="clipboard-outline" size={48} color={COLORS.textMuted} />
              </View>
              <Text style={styles.emptyTitle}>No hay visitas registradas</Text>
              <Text style={styles.emptySubtext}>
                Cuando realices visitas a PDVs, aparecerán aquí con toda la información detallada
              </Text>
            </LinearGradient>
          </BlurView>
        }
      />

      {/* Modal para seleccionar fecha personalizada */}
      <Modal
        visible={showDatePicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.datePickerModal}>
            <View style={styles.datePickerHeader}>
              <Text style={styles.datePickerTitle}>Seleccionar Fecha</Text>
              <TouchableOpacity
                onPress={() => setShowDatePicker(false)}
                style={styles.datePickerCloseButton}
              >
                <Ionicons name="close" size={24} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.datePickerContent}>
              <Text style={styles.datePickerSubtitle}>
                Selecciona una fecha para ver las visitas de ese día
              </Text>
              
              {/* Selector de fecha */}
              <View style={styles.dateInputContainer}>
                <Text style={styles.dateInputLabel}>
                  Selecciona una fecha:
                </Text>
                
                {/* Botón para abrir el calendario */}
                <TouchableOpacity
                  style={styles.datePickerButton}
                  onPress={() => {
                    // Si no hay fecha seleccionada, usar hoy como valor por defecto
                    if (!customDate) {
                      const peruNow = getPeruNow();
                      setSelectedDateValue(peruNow);
                    }
                    setShowNativeDatePicker(true);
                  }}
                >
                  <Ionicons name="calendar" size={20} color={COLORS.primary} />
                  <Text style={styles.datePickerButtonText}>
                    {customDate ? formatDateToDDMMYYYY(customDate) : 'Toca para seleccionar fecha'}
                  </Text>
                </TouchableOpacity>
                
                {/* Mostrar fecha seleccionada en formato DD/MM/YYYY */}
                {customDate && (
                  <View style={styles.selectedDateContainer}>
                    <Text style={styles.selectedDateLabel}>
                      Fecha seleccionada: <Text style={styles.selectedDateValue}>{formatDateToDDMMYYYY(customDate)}</Text>
                    </Text>
                  </View>
                )}
                
                {/* Botón de confirmar */}
                {customDate && (
                  <TouchableOpacity
                    style={styles.dateConfirmButton}
                    onPress={handleConfirmDate}
                  >
                    <Text style={styles.dateConfirmButtonText}>Confirmar Fecha</Text>
                  </TouchableOpacity>
                )}
                
                {/* Botón para seleccionar "Hoy" rápidamente */}
                <TouchableOpacity
                  style={styles.todayButton}
                  onPress={() => {
                    const peruNow = getPeruNow();
                    const year = peruNow.getFullYear();
                    const month = String(peruNow.getMonth() + 1).padStart(2, '0');
                    const day = String(peruNow.getDate()).padStart(2, '0');
                    const todayStr = `${year}-${month}-${day}`;
                    setCustomDate(todayStr);
                    setSelectedDateValue(peruNow);
                    handleCustomDateSelect(todayStr);
                  }}
                >
                  <Ionicons name="today" size={16} color={COLORS.primary} />
                  <Text style={styles.todayButtonText}>Usar fecha de hoy</Text>
                </TouchableOpacity>
              </View>
              
              {/* DateTimePicker nativo */}
              {showNativeDatePicker && (
                Platform.OS === 'ios' ? (
                  <View style={styles.datePickerIOSContainer}>
                    <DateTimePicker
                      value={selectedDateValue}
                      mode="date"
                      display="spinner"
                      onChange={handleDatePickerChange}
                      maximumDate={getPeruNow()}
                      locale="es-ES"
                    />
                    <View style={styles.datePickerIOSButtons}>
                      <TouchableOpacity
                        style={styles.datePickerIOSButton}
                        onPress={() => setShowNativeDatePicker(false)}
                      >
                        <Text style={styles.datePickerIOSButtonText}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.datePickerIOSButton, styles.datePickerIOSButtonConfirm]}
                        onPress={handleConfirmDate}
                      >
                        <Text style={[styles.datePickerIOSButtonText, styles.datePickerIOSButtonTextConfirm]}>
                          Confirmar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <DateTimePicker
                    value={selectedDateValue}
                    mode="date"
                    display="default"
                    onChange={handleDatePickerChange}
                    maximumDate={getPeruNow()}
                  />
                )
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingCard: {
    padding: 32,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  headerContent: {
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    marginTop: -20,
    zIndex: 2,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  summaryCardContent: {
    padding: 16,
    alignItems: 'center',
  },
  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },
  filtersContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 8,
  },
  filterButton: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  filterText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
    zIndex: 1,
  },
  filterTextActive: {
    color: 'white',
  },
  listContainer: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  visitCard: {
    marginBottom: 16,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  cardGradient: {
    padding: 20,
  },
  cardInner: {
    flex: 1,
  },
  visitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  visitMainInfo: {
    flex: 1,
    marginRight: 12,
  },
  pdvName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  address: {
    fontSize: 14,
    color: COLORS.textMuted,
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaContainer: {
    gap: 8,
    marginBottom: 16,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
    flex: 1,
  },
  featuresRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  features: {
    flexDirection: 'row',
    gap: 12,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  successFeature: {
    backgroundColor: COLORS.successBg,
  },
  validFeature: {
    backgroundColor: COLORS.successBg,
  },
  featureText: {
    fontSize: 11,
    color: COLORS.success,
    fontWeight: '600',
  },
  progressContainer: {
    width: 60,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  emptyContainer: {
    marginTop: 40,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  emptyContent: {
    padding: 40,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  // Estilos para filtros de fecha
  dateFiltersContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dateFiltersTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  dateFiltersRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dateFilterButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dateFilterButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateFilterText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  dateFilterTextActive: {
    color: 'white',
  },
  // Estilos para modal de fecha
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  datePickerModal: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  datePickerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  datePickerCloseButton: {
    padding: 4,
  },
  datePickerContent: {
    alignItems: 'center',
  },
  datePickerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  dateInputContainer: {
    width: '100%',
    padding: 20,
  },
  dateInputLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 12,
    fontWeight: '500',
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    backgroundColor: COLORS.surface,
    marginBottom: 12,
    gap: 8,
  },
  datePickerButtonText: {
    fontSize: 16,
    color: COLORS.text,
    flex: 1,
  },
  dateInput: {
    width: '100%',
    padding: 12,
    fontSize: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    marginBottom: 16,
  },
  dateConfirmButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  dateConfirmButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  selectedDateContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  selectedDateLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  selectedDateValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  todayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  todayButtonText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  datePickerIOSContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  datePickerIOSButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 12,
  },
  datePickerIOSButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  datePickerIOSButtonConfirm: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  datePickerIOSButtonText: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '600',
  },
  datePickerIOSButtonTextConfirm: {
    color: 'white',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.errorBg,
    borderWidth: 1,
    borderColor: COLORS.error,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.error,
  },
});