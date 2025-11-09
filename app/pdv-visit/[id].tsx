import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../../constants/Config';
import { useGpsTracking } from '../../hooks/useGpsTracking';
import { apiService } from '../../services/ApiService';
import { formatDateTime, isTodayInPeru } from '../../utils/dateUtils';
// Importaciones condicionales para evitar errores en web
let ImagePicker: any;
let DocumentPicker: any;

if (Platform.OS !== 'web') {
  ImagePicker = require('expo-image-picker');
  DocumentPicker = require('expo-document-picker');
}

// Importaciones condicionales para evitar errores en web
let Camera: any;
let CameraType: any;
let MediaLibrary: any;

if (Platform.OS !== 'web') {
  Camera = require('expo-camera').Camera;
  CameraType = require('expo-camera').CameraType;
  MediaLibrary = require('expo-media-library');
}

const { width, height } = Dimensions.get('window');
const MAX_DISTANCE_METERS = 20;

interface PdvData {
  id: number;
  point_name: string;
  client_name: string;
  address: string;
  latitude: number;
  longitude: number;
  route: {
    id?: number;
    name: string;
    code?: string;
    telegestion?: boolean;
  };
}

export default function PdvVisitScreen() {
  const { id, routeId, visitId } = useLocalSearchParams();
  const router = useRouter();
  const { getCurrentLocation } = useGpsTracking();
  
  // Estados
  const [pdv, setPdv] = useState<PdvData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingVisit, setStartingVisit] = useState(false); // Loading para iniciar visita
  const [endingVisit, setEndingVisit] = useState(false); // Loading para finalizar visita
  const [visitInProgress, setVisitInProgress] = useState(false);
  const [currentVisit, setCurrentVisit] = useState<any>(null);
  const [activeVisitError, setActiveVisitError] = useState<any>(null); // Error de visita activa
  const [showCamera, setShowCamera] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [visitData, setVisitData] = useState<any>({});
  const [distanceToPdv, setDistanceToPdv] = useState<number | null>(null);
  const [distanceLocked, setDistanceLocked] = useState(false);
  const [lockedDistance, setLockedDistance] = useState<number | null>(null);

  // Formulario dinámico
  const [formData, setFormData] = useState<any>(null);
  const [formResponses, setFormResponses] = useState<any>({});
  const [loadingForm, setLoadingForm] = useState(false);

  // Cámara
  const [cameraRef, setCameraRef] = useState<any>(null);
  
  // Estados para archivos y firmas
  const [signatureModalVisible, setSignatureModalVisible] = useState(false);
  const [currentSignatureField, setCurrentSignatureField] = useState<string | null>(null);
  const [signatureCanvas, setSignatureCanvas] = useState<any>(null);
  const getMissingRequiredFormFields = () => {
    if (!formData) return [];

    const missing: string[] = [];

    formData.sections?.forEach((section: any) => {
      section.fields?.forEach((field: any) => {
        if (!field.is_required) {
          return;
        }

        const value = formResponses[field.id];
        let isFilled = false;

        if (value === 0 || value === false) {
          isFilled = true;
        } else if (typeof value === 'string') {
          isFilled = value.trim().length > 0;
        } else if (typeof value === 'number') {
          isFilled = true;
        } else if (typeof value === 'object' && value !== null) {
          const fileData =
            value.file_data ||
            value.file_uri ||
            value.uri ||
            value.base64 ||
            value.value ||
            value.path;

          if (typeof fileData === 'string') {
            isFilled = fileData.trim().length > 0;
          } else if (Array.isArray(fileData)) {
            isFilled = fileData.length > 0;
          } else {
            isFilled = Boolean(fileData);
          }
        } else if (value !== undefined && value !== null) {
          isFilled = true;
        }

        if (!isFilled) {
          missing.push(field.label || `Campo ${field.id}`);
        }
      });
    });

    return missing;
  };


  const routeTelegestionValue = pdv?.route?.telegestion;
  const isTelegestionRoute = Boolean(
    routeTelegestionValue === true ||
    routeTelegestionValue === 1 ||
    routeTelegestionValue === '1' ||
    routeTelegestionValue === 'true'
  );
  const effectiveDistance = lockedDistance !== null ? lockedDistance : distanceToPdv;
  const isDistanceTooFar = !isTelegestionRoute && effectiveDistance !== null && effectiveDistance > MAX_DISTANCE_METERS;
  const isDistanceReady = !isTelegestionRoute && effectiveDistance !== null && effectiveDistance <= MAX_DISTANCE_METERS;
  const distanceStatusColor = isTelegestionRoute ? COLORS.info : (isDistanceReady ? COLORS.success : COLORS.warning);

  function getActiveVisitId(activeVisitData: any): number | null {
    if (!activeVisitData) return null;
    const rawId =
      activeVisitData.active_visit_id ??
      activeVisitData.visit_id ??
      activeVisitData.id ??
      activeVisitData.activeVisitId ??
      null;
    return rawId !== null && rawId !== undefined ? Number(rawId) : null;
  }

  function getActiveVisitDate(activeVisitData: any): string | null {
    if (!activeVisitData) return null;
    return (
      activeVisitData.check_in_at ||
      activeVisitData.active_visit_check_in_at ||
      activeVisitData.active_visit_started_at ||
      activeVisitData.start_at ||
      activeVisitData.started_at ||
      activeVisitData.visit_check_in_at ||
      activeVisitData.created_at ||
      null
    );
  }

  function getActiveVisitPdvName(activeVisitData: any): string {
    return (
      activeVisitData?.active_pdv_name ||
      activeVisitData?.pdv_name ||
      activeVisitData?.pdv?.name ||
      'PDV desconocido'
    );
  }

  function getActiveVisitPdvId(activeVisitData: any): number | null {
    if (!activeVisitData) return null;
    const rawId =
      activeVisitData.active_pdv_id ??
      activeVisitData.pdv_id ??
      activeVisitData.pdv?.id ??
      activeVisitData.active_pdv?.id ??
      activeVisitData.active_visit_pdv_id ??
      null;
    return rawId !== null && rawId !== undefined ? Number(rawId) : null;
  }

  function handleStaleActiveVisit(activeVisitData: any) {
    const visitId = getActiveVisitId(activeVisitData);
    const visitDateStr = getActiveVisitDate(activeVisitData);
    const pdvName = getActiveVisitPdvName(activeVisitData);
    const formattedDate = visitDateStr ? formatDateTime(visitDateStr) : 'fecha desconocida';

    console.log('ℹ️ Visita pendiente de días anteriores detectada:', {
      visitId,
      visitDateStr,
      formattedDate,
      pdvName
    });

    Alert.alert(
      'Visita anterior sin cerrar',
      `Detectamos una visita sin finalizar del ${formattedDate} en ${pdvName}.\n¿Deseas cerrarla para continuar?`,
      [
        {
          text: 'Cerrar visita',
          onPress: async () => {
            if (!visitId) {
              Alert.alert('Error', 'No se pudo identificar la visita pendiente. Finalízala manualmente.');
              return;
            }

            try {
              setStartingVisit(true);
              await apiService.deleteVisit(visitId);
              setStartingVisit(false);

              Alert.alert(
                'Visita cerrada',
                'La visita anterior fue cerrada correctamente. Ahora puedes iniciar una nueva visita.',
                [{ text: 'Continuar', onPress: () => handleStartVisit() }]
              );
            } catch (resolveError: any) {
              console.error('❌ Error cerrando visita anterior:', resolveError);
              setStartingVisit(false);
              Alert.alert(
                'Error',
                resolveError.response?.data?.message ||
                  'No se pudo cerrar la visita pendiente. Finalízala manualmente desde el historial.'
              );
            }
          }
        },
        { text: 'Cancelar', style: 'cancel' }
      ]
    );
  }

  useEffect(() => {
    loadPdvData();
    requestPermissions();
    // Si hay visitId, cargar visita existente
    if (visitId) {
      loadExistingVisit();
    }
  }, []);
  
  // Cargar visita existente si hay visitId
  const loadExistingVisit = async () => {
    try {
      console.log('🔄 Cargando visita existente:', visitId);
      const response = await apiService.getVisitDetails(Number(visitId));
      
      if (response.success && response.data) {
        const visitData = response.data;
        
        // Configurar visita en progreso
        setCurrentVisit({
          id: visitData.visit_id,
          pdv_id: visitData.pdv.id,
          check_in_at: visitData.check_in_at,
          visit_status: visitData.visit_status,
          distance_to_pdv: visitData.distance_to_pdv_meters,
          is_valid: visitData.is_valid
        });
        setVisitInProgress(true);
        
        // Cargar foto si existe
        if (visitData.photo_url) {
          setPhotoUri(visitData.photo_url);
        }
        
        // Cargar notas si existen
        if (visitData.notes) {
          setNotes(visitData.notes);
        }
        
        // Cargar datos adicionales del visit_data si existen
        if (visitData.visit_data) {
          setVisitData(visitData.visit_data);
        }
        
        // Cargar formulario y luego restaurar respuestas
        await loadPdvForm();
        
        // Restaurar respuestas del formulario si existen
        if (visitData.form_responses && visitData.form_responses.length > 0) {
          const restoredResponses: any = {};
          visitData.form_responses.forEach((response: any) => {
            if (response.field_id) {
              restoredResponses[response.field_id] = response.response_value || 
                                                     response.response_file || 
                                                     response.response_location || 
                                                     response.response_signature || '';
            }
          });
          setFormResponses(restoredResponses);
          console.log('✅ Respuestas del formulario restauradas:', restoredResponses);
        }
        
        console.log('✅ Visita existente cargada correctamente');
      }
    } catch (error) {
      console.error('❌ Error cargando visita existente:', error);
      // Si falla, continuar con flujo normal
    }
  };
  
  // Guardar datos automáticamente cuando cambian (debounce)
  useEffect(() => {
    if (!currentVisit || !visitInProgress) return;
    
    const saveTimer = setTimeout(async () => {
      try {
        const dataToSave: any = {
          form_responses: formResponses,
          notes: notes,
          photo_uri: photoUri,
          last_saved_at: new Date().toISOString()
        };
        
        await apiService.updateVisitData(currentVisit.id, dataToSave);
        console.log('💾 Datos guardados automáticamente');
      } catch (error) {
        console.error('❌ Error guardando datos automáticamente:', error);
      }
    }, 2000); // Guardar después de 2 segundos de inactividad
    
    return () => clearTimeout(saveTimer);
  }, [formResponses, notes, photoUri, currentVisit, visitInProgress]);

  // Resetear distancia cuando cambia el PDV
  useEffect(() => {
    setDistanceToPdv(null);
    setDistanceLocked(false);
    setLockedDistance(null);
  }, [pdv?.id]);

  // Actualizar distancia en tiempo real
  useEffect(() => {
    const updateDistance = async () => {
      if (pdv && !distanceLocked) {
        const distance = await calculateDistanceToPdv();
        if (distance !== null) {
          setDistanceToPdv(distance);
          if (distance <= MAX_DISTANCE_METERS) {
            setDistanceLocked(true);
            setLockedDistance(distance);
          }
        } else {
          setDistanceToPdv(null);
        }
      }
    };

    // Actualizar distancia inmediatamente
    updateDistance();

    if (distanceLocked) {
      return;
    }

    // Actualizar cada 5 segundos hasta que se bloquee
    const interval = setInterval(updateDistance, 5000);

    return () => clearInterval(interval);
  }, [pdv, distanceLocked]);

  // 📍 Cargar datos del PDV
  const loadPdvData = async () => {
    try {
      setLoading(true);
      
      // Obtener el routeId de los parámetros de navegación
      if (!routeId) {
        throw new Error('routeId requerido para cargar el PDV');
      }

      console.log('🔍 Cargando PDV real:', { pdvId: id, routeId });
      
      // Usar el nuevo método para obtener PDVs de la ruta específica
      const routeResponse = await apiService.getRoutePdvs(Number(routeId), false); // false = todos los PDVs
      
      console.log('🔍 Respuesta completa del API:', JSON.stringify(routeResponse, null, 2));
      
      if (routeResponse.success) {
        // Buscar el PDV específico en la respuesta
        const targetPdv = routeResponse.data.pdvs.find((pdv: any) => pdv.id === Number(id));
        
        console.log('🔍 Buscando PDV con ID:', Number(id));
        console.log('🔍 PDVs disponibles:', routeResponse.data.pdvs.map((p: any) => ({ id: p.id, name: p.name })));
        console.log('🔍 Route data completa:', JSON.stringify(routeResponse.data.route, null, 2));
        console.log('🔍 Target PDV route_info:', JSON.stringify(targetPdv?.route_info, null, 2));
        
        if (targetPdv) {
          console.log('✅ PDV real encontrado:', targetPdv);
          
          // Determinar telegestion de manera más robusta
          const routeTelegestion = routeResponse.data.route?.telegestion ?? false;
          const pdvRouteInfoTelegestion = targetPdv.route_info?.telegestion ?? false;
          const finalTelegestion = pdvRouteInfoTelegestion || routeTelegestion;
          
          console.log('🔍 Valores de telegestión:', {
            routeTelegestion,
            pdvRouteInfoTelegestion,
            finalTelegestion
          });
          
          setPdv({
            id: targetPdv.id,
            point_name: targetPdv.name, // El API devuelve 'name' que es point_name
            client_name: targetPdv.client_name || 'Cliente no especificado',
            address: targetPdv.address,
            latitude: targetPdv.latitude,
            longitude: targetPdv.longitude,
            route: {
              ...routeResponse.data.route,
              // Asegurar que telegestion se asigne correctamente
              telegestion: finalTelegestion,
            },
            // Campos adicionales del PDV real
            document_type: targetPdv.document_type,
            document_number: targetPdv.document_number,
            phone: targetPdv.phone,
            classification: targetPdv.classification,
            status: targetPdv.status,
            email: targetPdv.email,
            sells_recharge: targetPdv.sells_recharge,
            reference: targetPdv.reference
          });
        } else {
          throw new Error(`PDV con ID ${id} no encontrado en la ruta ${routeId}`);
        }
      } else {
        throw new Error('No se pudieron cargar los PDVs de la ruta');
      }
      
    } catch (error) {
      console.error('❌ Error cargando PDV real:', error);
      Alert.alert(
        'Error', 
        'No se pudo cargar la información del PDV. Verifique la conexión.'
      );
      
      // Fallback solo en caso de error
      setPdv({
        id: Number(id),
        point_name: `PDV-${id}`,
        client_name: 'PDV No Disponible',
        address: 'Dirección no disponible',
        latitude: -6.7715,
        longitude: -79.8435,
        route: { name: 'Ruta No Disponible' }
      });
    } finally {
      setLoading(false);
    }
  };

  // 🎯 Solicitar permisos
  const requestPermissions = async () => {
    if (Platform.OS === 'web') {
      // En web, simular permisos concedidos
      setHasCameraPermission(true);
      return;
    }

    const cameraPermission = await Camera.requestCameraPermissionsAsync();
    const mediaLibraryPermission = await MediaLibrary.requestPermissionsAsync();
    
    setHasCameraPermission(cameraPermission.status === 'granted');
    
    if (cameraPermission.status !== 'granted' || mediaLibraryPermission.status !== 'granted') {
      Alert.alert(
        'Permisos Requeridos',
        'Esta aplicación necesita acceso a la cámara y galería para funcionar.',
        [{ text: 'OK' }]
      );
    }
  };

  // 📋 Cargar formulario del PDV
  const loadPdvForm = async () => {
    try {
      setLoadingForm(true);
      console.log('📋 loadPdvForm - INICIANDO');
      console.log('📋 loadPdvForm - PDV ID:', id);
      console.log('📋 loadPdvForm - PDV ID (Number):', Number(id));
      
      const response = await apiService.getPdvForm(Number(id));
      
      console.log('📋 loadPdvForm - Respuesta recibida:', response);
      console.log('📋 loadPdvForm - response.success:', response.success);
      console.log('📋 loadPdvForm - response.data:', response.data);
      
      if (response.success) {
        console.log('✅ Formulario cargado exitosamente');
        console.log('✅ response.data.form:', response.data.form);
        setFormData(response.data.form);
        
        // Inicializar respuestas vacías
        const initialResponses: any = {};
        if (response.data.form && response.data.form.sections) {
          console.log('✅ Inicializando respuestas para secciones:', response.data.form.sections.length);
          response.data.form.sections.forEach((section: any) => {
            console.log('✅ Sección:', section.name, 'con', section.fields?.length || 0, 'campos');
            section.fields?.forEach((field: any) => {
              initialResponses[field.id] = '';
            });
          });
        }
        setFormResponses(initialResponses);
        console.log('✅ Respuestas inicializadas:', initialResponses);
      } else {
        console.log('ℹ️ PDV sin formulario asignado - response.success es false');
        setFormData(null);
      }
    } catch (error) {
      console.error('❌ Error cargando formulario:', error);
      console.error('❌ Error details:', {
        message: error.message,
        stack: error.stack
      });
      setFormData(null);
    } finally {
      setLoadingForm(false);
      console.log('📋 loadPdvForm - FINALIZADO');
    }
  };

  // 📍 Calcular distancia al PDV
  const calculateDistanceToPdv = async (): Promise<number | null> => {
    try {
      const currentLocation = await getCurrentLocation();
      if (!currentLocation || !pdv) return null;

      console.log('🧭 DEBUGGING DISTANCIA:');
      console.log('📱 Tu ubicación:', currentLocation.latitude, currentLocation.longitude);
      console.log('🏪 PDV ubicación:', pdv.latitude, pdv.longitude);

      // Fórmula de Haversine para calcular distancia
      const R = 6371e3; // Radio de la Tierra en metros
      const φ1 = currentLocation.latitude * Math.PI/180;
      const φ2 = pdv.latitude * Math.PI/180;
      const Δφ = (pdv.latitude - currentLocation.latitude) * Math.PI/180;
      const Δλ = (pdv.longitude - currentLocation.longitude) * Math.PI/180;

      const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                Math.cos(φ1) * Math.cos(φ2) *
                Math.sin(Δλ/2) * Math.sin(Δλ/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

      const distance = R * c; // Distancia en metros
      console.log('📏 Distancia calculada:', Math.round(distance), 'metros');
      
      return Math.round(distance);
    } catch (error) {
      console.error('❌ Error calculando distancia:', error);
      return null;
    }
  };

  // 🚀 Iniciar visita (Check-in) - CON VALIDACIÓN DE DISTANCIA
  const handleStartVisit = async () => {
    if (startingVisit) return; // Evitar clicks múltiples
    
    console.log('🚀 handleStartVisit INICIADO - CON VALIDACIÓN DE DISTANCIA');
    setStartingVisit(true);
    setActiveVisitError(null);
    
    try {
      console.log('📍 Calculando distancia al PDV...');
      let distance = lockedDistance;
      if (distance === null) {
        distance = await calculateDistanceToPdv();
      }
      console.log('📏 Distancia calculada:', distance);
      
      // Actualizar distancia en el estado
      setDistanceToPdv(distance || 0);
      if (distance !== null && distance <= MAX_DISTANCE_METERS) {
        setDistanceLocked(true);
        setLockedDistance(distance);
      }

      // ✅ VALIDACIÓN DE DISTANCIA - MÁXIMO 20 METROS (solo si NO es telegestión)
      // Verificar telegestion de manera más robusta (puede venir como true, 1, "1", etc.)
      const isTelegestion = isTelegestionRoute;
      
      console.log('🔍 Validación de distancia:', {
        distance,
        routeTelegestionRaw: routeTelegestionValue,
        routeTelegestionType: typeof routeTelegestionValue,
        isTelegestion,
        routeName: pdv?.route?.name,
        routeData: JSON.stringify(pdv?.route, null, 2)
      });
      
      if (distance === null) {
        console.log('❌ No se pudo calcular la distancia');
        Alert.alert(
          'Error de Ubicación',
          'No se pudo calcular tu distancia al PDV. Verifica que el GPS esté activo.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      // Solo validar distancia si NO es telegestión
      if (!isTelegestion && distance > MAX_DISTANCE_METERS) {
        console.log(`❌ Distancia insuficiente: ${distance}m > ${MAX_DISTANCE_METERS}m`);
        Alert.alert(
          'Distancia Insuficiente',
          `No puedes iniciar la visita. Te encuentras a ${distance} metros del PDV.\n\nDebes estar a máximo ${MAX_DISTANCE_METERS} metros para iniciar la visita.`,
          [
            { text: 'Reintentar', onPress: () => handleStartVisit() },
            { text: 'Cancelar', style: 'cancel' }
          ]
        );
        return;
      }
      
      // Si es telegestión, mostrar mensaje informativo
      if (isTelegestion) {
        console.log('✅ Ruta con telegestión - saltando validación de distancia');
      }

      console.log('✅ Distancia válida, obteniendo ubicación actual...');
      const currentLocation = await getCurrentLocation();
      console.log('📱 Ubicación actual:', currentLocation);
      
      if (!currentLocation) {
        console.log('❌ No se pudo obtener ubicación actual');
        Alert.alert('Error', 'No se pudo obtener tu ubicación actual');
        return;
      }

      console.log('🌐 Llamando API startPdvVisit...');
      const isMockLocation = Boolean(currentLocation.isMockLocation ?? currentLocation.mocked);
      console.log('📊 Parámetros:', {
        pdvId: Number(id),
        lat: currentLocation.latitude,
        lng: currentLocation.longitude,
        distance,
        isMockLocation
      });
      
      // Iniciar visita en el servidor
      const response = await apiService.startPdvVisit(
        Number(id),
        currentLocation.latitude,
        currentLocation.longitude,
        distance || 0,
        isMockLocation
      );

      console.log('🔄 Respuesta API:', response);

      // Verificar respuesta exitosa del formato Laravel
      if (response.success === true) {
        console.log('✅ Visita iniciada exitosamente');
        
        // Crear objeto de visita con los datos recibidos
        const visitData = {
          id: response.data.visit_id,
          pdv_id: Number(id),
          check_in_at: response.data.check_in_at,
          visit_status: 'in_progress',
          distance_to_pdv: response.data.distance_to_pdv_meters,
          is_valid: response.data.is_valid
        };
        
        console.log('📊 Datos de visita creados:', visitData);
        setCurrentVisit(visitData);
        setVisitInProgress(true);
        setActiveVisitError(null);
        
        // Cargar formulario después de iniciar visita
        await loadPdvForm();
        
        Alert.alert('¡Éxito!', response.message || 'Visita iniciada correctamente');
      } else {
        console.log('❌ API respondió sin éxito:', response);
        Alert.alert('Error', response.message || 'El servidor no pudo iniciar la visita');
      }

    } catch (error: any) {
      console.error('❌ Error iniciando visita:', error);
      
      // Manejar error de visita activa específicamente
      const errorMessage = error.response?.data?.message || '';
      if (error.response?.status === 400 && errorMessage.toLowerCase().includes('visita activa')) {
        const activeVisitData = error.response?.data?.data;
        const activeVisitDate = getActiveVisitDate(activeVisitData);
        const isActiveVisitToday = activeVisitDate ? isTodayInPeru(activeVisitDate) : true;

        if (activeVisitData && !isActiveVisitToday) {
          handleStaleActiveVisit(activeVisitData);
          return;
        }

        setActiveVisitError(error.response.data);
        const pdvName = getActiveVisitPdvName(activeVisitData);
        const formattedDate = activeVisitDate ? `\n\nIniciada el: ${formatDateTime(activeVisitDate)}` : '';

        Alert.alert(
          'Visita Activa Detectada',
          `${error.response.data.message}\n\nPDV activo: ${pdvName}${formattedDate}`,
          [
            { text: 'Eliminar Visita Activa', style: 'destructive', onPress: () => handleDeleteActiveVisit(activeVisitData) },
            { text: 'Cancelar', style: 'cancel' }
          ]
        );
      } else {
        Alert.alert('Error', `No se pudo iniciar la visita: ${error.response?.data?.message || error.message}`);
      }
    } finally {
      setStartingVisit(false);
    }
  };

  // 🔄 Ir a visita activa
  const handleDeleteActiveVisit = async (activeVisitData: any) => {
    const activeVisitId = getActiveVisitId(activeVisitData);
    const activePdvId = getActiveVisitPdvId(activeVisitData);

    if (!activeVisitId) {
      Alert.alert('Error', 'No pudimos identificar la visita activa. Finalízala desde el dashboard.');
      return;
    }

    Alert.alert(
      'Eliminar Visita Activa',
      'Si eliminas la visita activa se perderán los datos registrados. ¿Deseas continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              setStartingVisit(true);
              await apiService.deleteVisit(activeVisitId);
              setStartingVisit(false);
              Alert.alert('Éxito', 'La visita activa se eliminó correctamente. Ahora puedes iniciar una nueva visita.');
            } catch (deleteError: any) {
              console.error('❌ Error eliminando visita activa:', deleteError);
              setStartingVisit(false);
              Alert.alert(
                'Error',
                deleteError.response?.data?.message ||
                  'No se pudo eliminar la visita activa. Intenta nuevamente desde el dashboard.'
              );
            }
          },
        },
      ]
    );
  };

  // 📸 Validar proximidad para tomar foto
  const validateProximityForPhoto = async (): Promise<boolean> => {
    try {
      console.log('📏 Validando proximidad para tomar foto...');
      let distance = lockedDistance;
      if (distance === null) {
        distance = await calculateDistanceToPdv();
      }
      
      if (distance === null) {
        Alert.alert('Error', 'No se pudo obtener tu ubicación actual');
        return false;
      }

      console.log(`📍 Distancia actual: ${distance}m`);

      // Validar proximidad (máximo 20 metros para foto) - solo si NO es telegestión
      const isTelegestion = isTelegestionRoute;
      
      console.log('🔍 Validación de foto - Telegestión:', {
        routeTelegestion: pdv?.route?.telegestion,
        isTelegestion,
        distance
      });
      
      if (!isTelegestion && distance > MAX_DISTANCE_METERS) {
        Alert.alert(
          'Muy Lejos del PDV',
          `Estás a ${distance}m del PDV. Debes estar a máximo ${MAX_DISTANCE_METERS}m para tomar la foto de evidencia.`,
          [{ text: 'OK' }]
        );
        return false;
      }
      
      // Si es telegestión, permitir foto sin validación de distancia
      if (isTelegestion) {
        console.log('✅ Ruta con telegestión - saltando validación de distancia para foto');
      }

      console.log('✅ Proximidad OK para foto');
      return true;
    } catch (error) {
      console.error('❌ Error validando proximidad:', error);
      Alert.alert('Error', 'No se pudo validar la proximidad');
      return false;
    }
  };

  // 📸 Tomar foto
  const takePicture = async () => {
    // Primero validar proximidad
    const isCloseEnough = await validateProximityForPhoto();
    if (!isCloseEnough) {
      return; // No continuar si está muy lejos
    }

    if (Platform.OS === 'web') {
      // En web, simular foto tomada
      const mockPhotoUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=';
      setPhotoUri(mockPhotoUri);
      setShowCamera(false);
      
      Alert.alert('Éxito', 'Foto simulada capturada (Web Mode)');
      return;
    }

    if (cameraRef) {
      try {
        const photo = await cameraRef.takePictureAsync({
          quality: 0.8,
          base64: false,
        });
        
        setPhotoUri(photo.uri);
        setShowCamera(false);
        
        // Subir foto al servidor
        if (currentVisit) {
          await apiService.uploadVisitPhoto(currentVisit.id, photo.uri);
        }
        
        Alert.alert('Éxito', 'Foto capturada y guardada');
      } catch (error) {
        console.error('❌ Error tomando foto:', error);
        Alert.alert('Error', 'No se pudo tomar la foto');
      }
    }
  };

  // 📷 Capturar imagen para campo del formulario
  const captureImageForField = async (fieldId: string, fieldLabel: string) => {
    try {
      if (Platform.OS === 'web') {
        // En web, simular captura de imagen
        const mockImageData = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=';
        
        setFormResponses(prev => ({
          ...prev,
          [fieldId]: {
            file_data: mockImageData,
            file_name: `${fieldLabel}_${Date.now()}.jpg`,
            file_type: 'image/jpeg'
          }
        }));
        
        Alert.alert('Éxito', `Imagen simulada capturada para ${fieldLabel} (Web Mode)`);
        return;
      }

      // En móvil, usar ImagePicker
      if (ImagePicker) {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.8,
          base64: true,
        });

        if (!result.canceled && result.assets[0]) {
          const asset = result.assets[0];
          const imageData = `data:image/jpeg;base64,${asset.base64}`;
          
          setFormResponses(prev => ({
            ...prev,
            [fieldId]: {
              file_data: imageData,
              file_name: `${fieldLabel}_${Date.now()}.jpg`,
              file_type: 'image/jpeg'
            }
          }));
          
          Alert.alert('Éxito', `Imagen capturada para ${fieldLabel}`);
        }
      }
    } catch (error) {
      console.error('❌ Error capturando imagen:', error);
      Alert.alert('Error', 'No se pudo capturar la imagen');
    }
  };

  // 📄 Seleccionar PDF para campo del formulario
  const selectPdfForField = async (fieldId: string, fieldLabel: string) => {
    try {
      if (Platform.OS === 'web') {
        // En web, simular selección de PDF
        const mockPdfData = 'data:application/pdf;base64,JVBERi0xLjQKJcOkw7zDtsO8DQoxIDAgb2JqDQo8PA0KL1R5cGUgL0NhdGFsb2cNCi9QYWdlcyAyIDAgUg0KPj4NCmVuZG9iag0KMiAwIG9iag0KPDwNCi9UeXBlIC9QYWdlcw0KL0NvdW50IDENCi9LaWRzIFszIDAgUl0NCj4+DQplbmRvYmoNCjMgMCBvYmoNCjw8DQovVHlwZSAvUGFnZQ0KL1BhcmVudCAyIDAgUg0KL01lZGlhQm94IFswIDAgNTk1IDg0Ml0NCi9SZXNvdXJjZXMgPDwNCi9Gb250IDw8DQovRjEgNCAwIFINCj4+DQovWE9iamVjdCA8PA0KL0ltMSA1IDAgUg0KPj4NCj4+DQovQ29udGVudHMgNiAwIFINCj4+DQplbmRvYmoNCjQgMCBvYmoNCjw8DQovVHlwZSAvRm9udA0KL1N1YnR5cGUgL1R5cGUxDQovQmFzZUZvbnQgL0hlbHZldGljYS1Cb2xkDQovRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZw0KPj4NCmVuZG9iag0KNSAwIG9iag0KPDwNCi9UeXBlIC9YT2JqZWN0DQovU3VidHlwZSAvSW1hZ2UNCi9XaWR0aCAxMDAwDQovSGVpZ2h0IDEwMDANCi9Db2xvclNwYWNlIC9EZXZpY2VSR0INCj4+DQplbmRvYmoNCjYgMCBvYmoNCjw8DQovVHlwZSAvQ29udGVudA0KL0xlbmd0aCAxDQo+Pg0Kc3RyZWFtDQoNCmVuZHN0cmVhbQ0KZW5kb2JqDQp4cmVmDQowIDcNCjAwMDAwMDAwMDAgNjU1MzUgZiANCjAwMDAwMDAwMDEgMDAwMDAgbiANCjAwMDAwMDAwMTAgMDAwMDAgbiANCjAwMDAwMDAwNzkgMDAwMDAgbiANCjAwMDAwMDAxNzMgMDAwMDAgbiANCjAwMDAwMDAzMDEgMDAwMDAgbiANCjAwMDAwMDAzODAgMDAwMDAgbiANCnRyYWlsZXINCjw8DQovU2l6ZSA3DQovUm9vdCAxIDAgUg0KPj4NCnN0YXJ0eHJlZg0KNDkyDQolJUVPRg==';
        
        setFormResponses(prev => ({
          ...prev,
          [fieldId]: {
            file_data: mockPdfData,
            file_name: `${fieldLabel}_${Date.now()}.pdf`,
            file_type: 'application/pdf'
          }
        }));
        
        Alert.alert('Éxito', `PDF simulado seleccionado para ${fieldLabel} (Web Mode)`);
        return;
      }

      // En móvil, usar DocumentPicker
      if (DocumentPicker) {
        const result = await DocumentPicker.getDocumentAsync({
          type: 'application/pdf',
          copyToCacheDirectory: true,
        });

        if (!result.canceled && result.assets[0]) {
          const asset = result.assets[0];
          
          // Leer el archivo como Base64
          const response = await fetch(asset.uri);
          const blob = await response.blob();
          const reader = new FileReader();
          
          reader.onload = () => {
            const base64Data = reader.result as string;
            
            setFormResponses(prev => ({
              ...prev,
              [fieldId]: {
                file_data: base64Data,
                file_name: asset.name || `${fieldLabel}_${Date.now()}.pdf`,
                file_type: 'application/pdf'
              }
            }));
          };
          
          reader.readAsDataURL(blob);
          Alert.alert('Éxito', `PDF seleccionado para ${fieldLabel}`);
        }
      }
    } catch (error) {
      console.error('❌ Error seleccionando PDF:', error);
      Alert.alert('Error', 'No se pudo seleccionar el PDF');
    }
  };

  // ✍️ Abrir modal de firma
  const openSignatureModal = (fieldId: string, fieldLabel: string) => {
    setCurrentSignatureField(fieldId);
    setSignatureModalVisible(true);
  };

  // ✍️ Guardar firma
  const saveSignature = (signatureData: string) => {
    if (currentSignatureField) {
      setFormResponses(prev => ({
        ...prev,
        [currentSignatureField]: {
          file_data: signatureData,
          file_name: `firma_${Date.now()}.png`,
          file_type: 'signature'
        }
      }));
      
      setSignatureModalVisible(false);
      setCurrentSignatureField(null);
      Alert.alert('Éxito', 'Firma guardada correctamente');
    }
  };

  // ✅ Finalizar visita (Check-out)
  const handleEndVisit = async () => {
    if (endingVisit) {
      console.log('⚠️ Ya se está finalizando la visita, ignorando click');
      return; // Evitar doble click
    }

    try {
      if (!currentVisit) {
        console.log('❌ No hay currentVisit para finalizar');
        return;
      }

      if (formData) {
        const missingRequiredFields = getMissingRequiredFormFields();
        if (missingRequiredFields.length > 0) {
          Alert.alert(
            'Campos obligatorios',
            [
              'Debes completar los siguientes campos antes de finalizar la visita:',
              '',
              ...missingRequiredFields.map((label) => `• ${label}`),
            ].join('\n')
          );
          return;
        }
      }

      console.log('🏁 Finalizando visita...');
      console.log('📊 currentVisit:', currentVisit);
      console.log('📊 visit_id a enviar:', currentVisit.id);
      
      setEndingVisit(true); // Activar loading

      // Si hay formulario, guardar las respuestas primero
      if (formData && Object.keys(formResponses).length > 0) {
        console.log('📋 Guardando respuestas del formulario...');
        
        // Preparar respuestas para el API
        const responses = Object.entries(formResponses).map(([fieldId, response]) => {
          if (typeof response === 'object' && response.file_data) {
            // Es un archivo (imagen, PDF, firma)
            return {
              field_id: parseInt(fieldId),
              value: null,
              file_data: response.file_data,
              file_name: response.file_name,
              file_type: response.file_type
            };
          } else {
            // Es un valor de texto
            return {
              field_id: parseInt(fieldId),
              value: response as string,
              file_data: null,
              file_name: null,
              file_type: null
            };
          }
        });

        console.log('📋 Respuestas preparadas:', responses);

        // Guardar respuestas del formulario
        const formResponse = await apiService.saveFormResponses(
          Number(id),
          currentVisit.id,
          responses
        );

        if (formResponse.success) {
          console.log('✅ Formulario guardado exitosamente');
        } else {
          console.log('❌ Error guardando formulario:', formResponse);
          Alert.alert('Error', 'No se pudo guardar el formulario');
          setEndingVisit(false);
          return;
        }
      }

      console.log('✅ Visita finalizada exitosamente');
      setVisitInProgress(false);
      setCurrentVisit(null);
      
      console.log('🔄 Preparando redirección...');
      console.log('📊 routeId:', routeId);
      console.log('📊 pdv?.point_name:', pdv?.point_name);
      
      // Redirección inmediata sin Alert (más directa)
      console.log('🔄 Redirigiendo inmediatamente a vista de PDVs...');
      console.log('🔄 Ruta destino:', `/route-pdvs/${routeId}`);
      
      try {
        // Navegar directamente sin Alert
        router.push(`/route-pdvs/${routeId}`);
        console.log('✅ Redirección inmediata exitosa');
      } catch (navError) {
        console.error('❌ Error en redirección inmediata:', navError);
        
        // Fallback: mostrar Alert y navegar hacia atrás
        Alert.alert(
          '✅ Visita Finalizada',
          `La visita al PDV "${pdv?.point_name}" se ha completado exitosamente.`,
          [
            {
              text: 'Volver',
              onPress: () => router.back()
            }
          ]
        );
      }

    } catch (error: any) {
      console.error('❌ Error finalizando visita:', error);
      console.error('🔍 Error details:', error.response?.data);
      Alert.alert('Error', `No se pudo finalizar la visita: ${error.response?.data?.message || error.message}`);
    } finally {
      setEndingVisit(false); // Desactivar loading
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
        <Text style={styles.loadingText}>Cargando PDV...</Text>
      </View>
    );
  }

  if (!pdv) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={64} color={COLORS.error} />
        <Text style={styles.errorText}>PDV no encontrado</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Vista de cámara
  if (showCamera) {
    if (Platform.OS === 'web') {
      // Versión web simplificada - simular cámara
      return (
        <View style={styles.cameraContainer}>
          <View style={styles.webCameraSimulator}>
            <Ionicons name="camera-outline" size={64} color="#64748b" />
            <Text style={styles.webCameraText}>Modo Web - Cámara Simulada</Text>
            
            <TouchableOpacity
              style={styles.cameraCloseButton}
              onPress={() => setShowCamera(false)}
            >
              <Ionicons name="close" size={32} color="white" />
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.cameraButton}
              onPress={takePicture}
            >
              <Ionicons name="camera" size={32} color="white" />
              <Text style={styles.cameraButtonText}>Simular Foto</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <Camera
          style={styles.camera}
          type={CameraType.back}
          ref={setCameraRef}
        >
          <View style={styles.cameraOverlay}>
            <TouchableOpacity
              style={styles.cameraCloseButton}
              onPress={() => setShowCamera(false)}
            >
              <Ionicons name="close" size={32} color="white" />
            </TouchableOpacity>
            
            <View style={styles.cameraControls}>
              <TouchableOpacity
                style={styles.cameraButton}
                onPress={takePicture}
              >
                <Ionicons name="camera" size={32} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </Camera>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <LinearGradient
        colors={['#1e3a8a', '#3b82f6']}
        style={styles.header}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Visita PDV</Text>
        <View style={styles.headerSpacer} />
      </LinearGradient>

      {/* PDV Info */}
      <BlurView intensity={20} tint="light" style={styles.pdvInfoCard}>
        <Text style={styles.pdvName}>{pdv.point_name}</Text>
        <Text style={styles.clientName}>{pdv.client_name}</Text>
        <Text style={styles.address}>{pdv.address}</Text>
        <View style={styles.routeContainer}>
          <Text style={styles.route}>Ruta: {pdv.route.name}</Text>
          {isTelegestionRoute && (
            <View style={styles.telegestionBadge}>
              <Ionicons name="radio" size={14} color="#3b82f6" />
              <Text style={styles.telegestionText}>Telegestión</Text>
            </View>
          )}
        </View>
        
        {effectiveDistance !== null && (
          <View style={styles.distanceContainer}>
            <View style={styles.distanceRow}>
              <Ionicons 
                name="location" 
                size={16} 
                color={distanceStatusColor} 
              />
              <Text 
                style={[
                  styles.distanceText,
                  { color: distanceStatusColor }
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                Distancia: {effectiveDistance}m
                {isTelegestionRoute
                  ? ' (Telegestión)'
                  : (distanceLocked
                      ? ' ✓ (fijada)'
                      : isDistanceReady
                        ? ' ✓'
                        : ' ⚠️')}
              </Text>
            </View>
            {!isTelegestionRoute && effectiveDistance > MAX_DISTANCE_METERS && (
              <Text style={styles.distanceWarning}>
                Debes estar a máximo {MAX_DISTANCE_METERS}m para iniciar la visita
              </Text>
            )}
            {!isTelegestionRoute && distanceLocked && effectiveDistance <= MAX_DISTANCE_METERS && (
              <Text style={styles.distanceLockInfo}>
                Distancia fijada en {effectiveDistance}m; se mantendrá estable durante la visita.
              </Text>
            )}
            {isTelegestionRoute && (
              <Text style={styles.telegestionInfo} numberOfLines={2}>
                Visita por llamada - sin restricción de distancia
              </Text>
            )}
          </View>
        )}
      </BlurView>

      {/* Botones de acción */}
      <View style={styles.actionsContainer}>
        {!visitInProgress ? (
          <TouchableOpacity
            style={[
              styles.startVisitButton, 
              (startingVisit || isDistanceTooFar) && styles.startVisitButtonDisabled
            ]}
            onPress={handleStartVisit}
            disabled={startingVisit || isDistanceTooFar}
          >
            {startingVisit ? (
              <ActivityIndicator size={24} color="white" />
            ) : (
              <Ionicons 
                name={isDistanceTooFar ? "alert-circle" : "play-circle"} 
                size={24} 
                color="white" 
              />
            )}
            <Text style={styles.startVisitText}>
              {startingVisit ? 'Iniciando...' : (isDistanceTooFar ? 'Muy Lejos del PDV' : 'Iniciar Visita')}
            </Text>
          </TouchableOpacity>
        ) : (
          <>
            {/* Formulario Dinámico */}
            {loadingForm ? (
              <View style={styles.formLoadingContainer}>
                <ActivityIndicator size={24} color={COLORS.primary} />
                <Text style={styles.formLoadingText}>Cargando formulario...</Text>
              </View>
            ) : formData ? (
              <View style={styles.formContainer}>
                <Text style={styles.formTitle}>{formData.name}</Text>
                <Text style={styles.formDescription}>{formData.description}</Text>
                
                {formData.sections?.map((section: any) => (
                  <View key={section.id} style={styles.sectionContainer}>
                    <Text style={styles.sectionTitle}>{section.name}</Text>
                    {section.description && (
                      <Text style={styles.sectionDescription}>{section.description}</Text>
                    )}
                    
                    {section.fields?.map((field: any) => (
                      <View key={field.id} style={styles.fieldContainer}>
                        <Text style={styles.fieldLabel}>
                          {field.label}
                          {field.is_required && <Text style={styles.required}> *</Text>}
                        </Text>
                        
                        {/* Renderizar campo según su tipo */}
                        {field.field_type === 'text' && (
                          <TextInput
                            style={styles.textInput}
                            placeholder={field.placeholder || `Ingrese ${field.label.toLowerCase()}`}
                            value={formResponses[field.id] || ''}
                            onChangeText={(text) => setFormResponses(prev => ({
                              ...prev,
                              [field.id]: text
                            }))}
                          />
                        )}
                        
                        {field.field_type === 'number' && (
                          <TextInput
                            style={styles.textInput}
                            placeholder={field.placeholder || `Ingrese ${field.label.toLowerCase()}`}
                            value={formResponses[field.id] || ''}
                            onChangeText={(text) => setFormResponses(prev => ({
                              ...prev,
                              [field.id]: text
                            }))}
                            keyboardType="numeric"
                          />
                        )}
                        
                        {field.field_type === 'select' && (
                          <View style={styles.selectContainer}>
                            {field.options?.map((option: string) => (
                              <TouchableOpacity
                                key={option}
                                style={[
                                  styles.selectOption,
                                  formResponses[field.id] === option && styles.selectOptionSelected
                                ]}
                                onPress={() => setFormResponses(prev => ({
                                  ...prev,
                                  [field.id]: option
                                }))}
                              >
                                <Text style={[
                                  styles.selectOptionText,
                                  formResponses[field.id] === option && styles.selectOptionTextSelected
                                ]}>
                                  {option}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                        
                        {field.field_type === 'image' && (
                          <TouchableOpacity
                            style={styles.imageButton}
                            onPress={() => captureImageForField(field.id.toString(), field.label)}
                          >
                            <Ionicons name="camera" size={24} color={COLORS.primary} />
                            <Text style={styles.imageButtonText}>
                              {formResponses[field.id] ? '✅ Imagen Capturada' : `Capturar ${field.label}`}
                            </Text>
                          </TouchableOpacity>
                        )}
                        
                        {field.field_type === 'file' && (
                          <TouchableOpacity
                            style={styles.fileButton}
                            onPress={() => selectPdfForField(field.id.toString(), field.label)}
                          >
                            <Ionicons name="document" size={24} color={COLORS.primary} />
                            <Text style={styles.fileButtonText}>
                              {formResponses[field.id] ? '✅ PDF Seleccionado' : `Seleccionar ${field.label}`}
                            </Text>
                          </TouchableOpacity>
                        )}
                        
                        {field.field_type === 'signature' && (
                          <TouchableOpacity
                            style={styles.signatureButton}
                            onPress={() => openSignatureModal(field.id.toString(), field.label)}
                          >
                            <Ionicons name="create" size={24} color={COLORS.primary} />
                            <Text style={styles.signatureButtonText}>
                              {formResponses[field.id] ? '✅ Firma Capturada' : `Firmar ${field.label}`}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.noFormContainer}>
                <Ionicons name="document-text" size={48} color={COLORS.gray} />
                <Text style={styles.noFormText}>No hay formulario asignado</Text>
                <Text style={styles.noFormSubtext}>Este PDV no tiene un formulario de visita configurado</Text>
              </View>
            )}

            {/* Finalizar visita */}
            <TouchableOpacity
              style={[
                styles.endVisitButton, 
                (!formData || endingVisit) && styles.endVisitButtonDisabled
              ]}
              onPress={handleEndVisit}
              disabled={!formData || endingVisit}
            >
              {endingVisit ? (
                <ActivityIndicator size={24} color="white" />
              ) : (
                <Ionicons name="checkmark-circle" size={24} color="white" />
              )}
              <Text style={styles.endVisitText}>
                {endingVisit ? 'Finalizando...' : 'Finalizar Visita'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Modal de Firma */}
      <Modal
        visible={signatureModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSignatureModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.signatureModal}>
            <View style={styles.signatureModalHeader}>
              <Text style={styles.signatureModalTitle}>Capturar Firma</Text>
              <TouchableOpacity
                onPress={() => setSignatureModalVisible(false)}
                style={styles.signatureModalCloseButton}
              >
                <Ionicons name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.signatureCanvas}>
              <Text style={styles.signaturePlaceholder}>
                {Platform.OS === 'web' 
                  ? 'En modo web, simular firma' 
                  : 'Dibuja tu firma aquí'
                }
              </Text>
            </View>
            
            <View style={styles.signatureModalActions}>
              <TouchableOpacity
                style={styles.signatureModalButton}
                onPress={() => {
                  // Simular firma en web
                  if (Platform.OS === 'web') {
                    const mockSignature = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
                    saveSignature(mockSignature);
                  }
                }}
              >
                <Text style={styles.signatureModalButtonText}>
                  {Platform.OS === 'web' ? 'Simular Firma' : 'Guardar Firma'}
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.signatureModalButton, styles.signatureModalButtonSecondary]}
                onPress={() => setSignatureModalVisible(false)}
              >
                <Text style={styles.signatureModalButtonTextSecondary}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.gray,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 32,
  },
  errorText: {
    marginTop: 16,
    fontSize: 18,
    color: COLORS.error,
    textAlign: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  backButtonText: {
    color: COLORS.primaryLight,
    fontSize: 16,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  headerSpacer: {
    width: 40,
  },
  pdvInfoCard: {
    margin: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    }),
  },
  pdvName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
  },
  clientName: {
    fontSize: 18,
    color: COLORS.gray,
    marginBottom: 8,
  },
  address: {
    fontSize: 16,
    color: COLORS.gray,
    marginBottom: 8,
  },
  routeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  route: {
    fontSize: 14,
    color: COLORS.info,
  },
  telegestionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  telegestionText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '600',
  },
  distanceContainer: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    width: '100%',
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    width: '100%',
  },
  distanceText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    flexShrink: 1,
  },
  distanceWarning: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.warning,
    fontStyle: 'italic',
  },
  distanceLockInfo: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.success,
    fontStyle: 'italic',
  },
  telegestionInfo: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.info,
    fontStyle: 'italic',
  },
  actionsContainer: {
    padding: 16,
  },
  startVisitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  startVisitButtonDisabled: {
    backgroundColor: COLORS.gray,
    opacity: 0.7,
  },
  startVisitText: {
    marginLeft: 8,
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  actionButtonCompleted: {
    backgroundColor: COLORS.secondary,
  },
  actionButtonText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  endVisitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderRadius: 12,
  },
  endVisitButtonDisabled: {
    backgroundColor: COLORS.gray,
  },
  endVisitText: {
    marginLeft: 8,
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  cameraContainer: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  webCameraSimulator: {
    flex: 1,
    backgroundColor: '#1f2937',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  webCameraText: {
    color: '#9ca3af',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 32,
  },
  cameraOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'space-between',
  },
  cameraCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
    padding: 8,
  },
  cameraControls: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  cameraButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 40,
    padding: 20,
    alignItems: 'center',
  },
  cameraButtonText: {
    color: 'white',
    marginTop: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  // Estilos del formulario dinámico
  formLoadingContainer: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 16,
  },
  formLoadingText: {
    marginTop: 8,
    fontSize: 16,
    color: COLORS.gray,
  },
  formContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
  },
  formDescription: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 20,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 16,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.gray,
    marginBottom: 8,
  },
  required: {
    color: COLORS.error,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#f9fafb',
  },
  selectContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  selectOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  selectOptionText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  selectOptionTextSelected: {
    color: 'white',
    fontWeight: '600',
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    borderRadius: 8,
    backgroundColor: '#f0f9ff',
  },
  imageButtonText: {
    marginLeft: 8,
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '500',
  },
  signatureButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    borderRadius: 8,
    backgroundColor: '#f0f9ff',
  },
  signatureButtonText: {
    marginLeft: 8,
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '500',
  },
  noFormContainer: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 16,
  },
  noFormText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.gray,
    marginTop: 16,
    marginBottom: 8,
  },
  noFormSubtext: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
  },
  fileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    marginTop: 8,
  },
  fileButtonText: {
    marginLeft: 8,
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '600',
  },
  // Estilos del modal de firma
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signatureModal: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  signatureModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  signatureModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  signatureModalCloseButton: {
    padding: 4,
  },
  signatureCanvas: {
    height: 200,
    borderWidth: 2,
    borderColor: COLORS.gray,
    borderStyle: 'dashed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    marginBottom: 20,
  },
  signaturePlaceholder: {
    fontSize: 16,
    color: COLORS.gray,
    textAlign: 'center',
  },
  signatureModalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  signatureModalButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  signatureModalButtonSecondary: {
    backgroundColor: COLORS.gray,
  },
  signatureModalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  signatureModalButtonTextSecondary: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});