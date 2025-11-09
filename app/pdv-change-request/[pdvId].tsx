import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../../constants/Config';
import { apiService } from '../../services/ApiService';
import * as Location from 'expo-location';

export default function PdvChangeRequestScreen() {
  const { pdvId, pdvName, currentAddress, currentReference, currentLatitude, currentLongitude } = useLocalSearchParams();
  const router = useRouter();

  const [submitting, setSubmitting] = useState(false);

  // Campos del formulario (inicializados con valores actuales si vienen de params)
  const [address, setAddress] = useState('');
  const [reference, setReference] = useState('');
  const [latitude, setLatitude] = useState(currentLatitude ? currentLatitude.toString() : '');
  const [longitude, setLongitude] = useState(currentLongitude ? currentLongitude.toString() : '');
  const [reason, setReason] = useState('');

  const handleUseCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permisos', 'Se necesitan permisos de ubicación para usar tu ubicación actual');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLatitude(location.coords.latitude.toString());
      setLongitude(location.coords.longitude.toString());

      // Opcional: Geocodificar para obtener dirección
      try {
        const geocode = await Location.reverseGeocodeAsync({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });

        if (geocode && geocode.length > 0) {
          const addr = geocode[0];
          const fullAddress = [
            addr.street,
            addr.streetNumber,
            addr.district,
            addr.city,
            addr.region,
          ]
            .filter(Boolean)
            .join(', ');
          if (fullAddress && !address) {
            setAddress(fullAddress.toUpperCase());
          }
        }
      } catch (geocodeError) {
        console.log('Error en geocodificación:', geocodeError);
      }
    } catch (error) {
      console.error('Error obteniendo ubicación:', error);
      Alert.alert('Error', 'No se pudo obtener tu ubicación actual');
    }
  };

  const validateForm = (): boolean => {
    // Validar que al menos un campo esté lleno
    const hasAddress = address.trim().length > 0;
    const hasReference = reference.trim().length > 0;
    const hasLatitude = latitude.trim().length > 0;
    const hasLongitude = longitude.trim().length > 0;

    if (!hasAddress && !hasReference && !hasLatitude && !hasLongitude) {
      Alert.alert('Validación', 'Debes proporcionar al menos un campo para cambiar (dirección, referencia o coordenadas)');
      return false;
    }

    // Validar que si hay latitude, también haya longitude
    if (hasLatitude && !hasLongitude) {
      Alert.alert('Validación', 'Si proporcionas la coordenada X (latitude), también debes proporcionar la coordenada Y (longitude)');
      return false;
    }

    if (hasLongitude && !hasLatitude) {
      Alert.alert('Validación', 'Si proporcionas la coordenada Y (longitude), también debes proporcionar la coordenada X (latitude)');
      return false;
    }

    // Validar que las coordenadas sean números válidos
    if (hasLatitude) {
      const lat = parseFloat(latitude);
      if (isNaN(lat) || lat < -90 || lat > 90) {
        Alert.alert('Validación', 'La coordenada X (latitude) debe ser un número entre -90 y 90');
        return false;
      }
    }

    if (hasLongitude) {
      const lon = parseFloat(longitude);
      if (isNaN(lon) || lon < -180 || lon > 180) {
        Alert.alert('Validación', 'La coordenada Y (longitude) debe ser un número entre -180 y 180');
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    Alert.alert(
      'Confirmar Solicitud',
      '¿Estás seguro de enviar esta solicitud de cambio? El supervisor revisará y aprobará los cambios.',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Enviar',
          onPress: async () => {
            try {
              setSubmitting(true);

              const requestData: any = {
                pdv_id: Number(pdvId),
              };

              if (address.trim()) {
                requestData.address = address.trim().toUpperCase();
              }

              if (reference.trim()) {
                requestData.reference = reference.trim().toUpperCase();
              }

              if (latitude.trim() && longitude.trim()) {
                requestData.latitude = parseFloat(latitude);
                requestData.longitude = parseFloat(longitude);
              }

              if (reason.trim()) {
                requestData.reason = reason.trim();
              }

              const response = await apiService.createPdvChangeRequest(requestData);

              if (response.success) {
                Alert.alert(
                  'Solicitud Enviada',
                  'Tu solicitud de cambio ha sido enviada exitosamente. El supervisor la revisará y te notificará cuando sea aprobada o rechazada.',
                  [
                    {
                      text: 'OK',
                      onPress: () => router.back(),
                    },
                  ]
                );
              }
            } catch (error: any) {
              console.error('Error enviando solicitud:', error);
              const errorMessage =
                error.response?.data?.message ||
                error.message ||
                'Error al enviar la solicitud. Por favor, intenta nuevamente.';
              Alert.alert('Error', errorMessage);
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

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
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Solicitar Cambio PDV</Text>
            <Text style={styles.subtitle}>Completa los campos que deseas cambiar</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Información del PDV */}
        <BlurView intensity={15} tint="light" style={styles.infoCard}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(16, 185, 129, 0.05)']}
            style={styles.infoCardGradient}
          >
            <View style={styles.infoRow}>
              <Ionicons name="location" size={20} color="#3b82f6" />
              <Text style={styles.infoText}>
                {pdvName || `PDV ID: ${pdvId}`}
              </Text>
            </View>
            <Text style={styles.infoSubtext}>
              Solo completa los campos que deseas cambiar. Los demás se mantendrán igual.
            </Text>
            {currentAddress && (
              <View style={styles.currentDataRow}>
                <Text style={styles.currentDataLabel}>Dirección actual:</Text>
                <Text style={styles.currentDataValue}>{currentAddress}</Text>
              </View>
            )}
            {currentReference && (
              <View style={styles.currentDataRow}>
                <Text style={styles.currentDataLabel}>Referencia actual:</Text>
                <Text style={styles.currentDataValue}>{currentReference}</Text>
              </View>
            )}
            {currentLatitude && currentLongitude && (
              <View style={styles.currentDataRow}>
                <Text style={styles.currentDataLabel}>Coordenadas actuales:</Text>
                <Text style={styles.currentDataValue}>
                  {parseFloat(currentLatitude.toString()).toFixed(6)}, {parseFloat(currentLongitude.toString()).toFixed(6)}
                </Text>
              </View>
            )}
          </LinearGradient>
        </BlurView>

        {/* Formulario */}
        <BlurView intensity={15} tint="light" style={styles.formCard}>
          <LinearGradient
            colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
            style={styles.formCardGradient}
          >
            {/* Dirección */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Dirección (opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ingresa la nueva dirección"
                placeholderTextColor="#94a3b8"
                value={address}
                onChangeText={(text) => setAddress(text.toUpperCase())}
                multiline
                numberOfLines={3}
              />
            </View>

            {/* Referencia */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Referencia (opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Ingresa la nueva referencia"
                placeholderTextColor="#94a3b8"
                value={reference}
                onChangeText={(text) => setReference(text.toUpperCase())}
                multiline
                numberOfLines={2}
              />
            </View>

            {/* Coordenadas */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Coordenadas (opcional)</Text>
              <Text style={styles.helperText}>
                Si proporcionas X, también debes proporcionar Y (y viceversa)
              </Text>

              <View style={styles.coordinatesRow}>
                <View style={styles.coordinateInput}>
                  <Text style={styles.coordinateLabel}>X (Latitude)</Text>
                  <TextInput
                    style={styles.coordinateTextInput}
                    placeholder="-12.0464"
                    placeholderTextColor="#94a3b8"
                    value={latitude}
                    onChangeText={setLatitude}
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.coordinateInput}>
                  <Text style={styles.coordinateLabel}>Y (Longitude)</Text>
                  <TextInput
                    style={styles.coordinateTextInput}
                    placeholder="-77.0428"
                    placeholderTextColor="#94a3b8"
                    value={longitude}
                    onChangeText={setLongitude}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.locationButton}
                onPress={handleUseCurrentLocation}
              >
                <Ionicons name="locate" size={18} color="#3b82f6" />
                <Text style={styles.locationButtonText}>Usar mi ubicación actual</Text>
              </TouchableOpacity>
            </View>

            {/* Motivo */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Motivo del cambio (opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Explica por qué necesitas cambiar estos datos..."
                placeholderTextColor="#94a3b8"
                value={reason}
                onChangeText={setReason}
                multiline
                numberOfLines={4}
              />
            </View>

            {/* Botón de envío */}
            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <ActivityIndicator size="small" color="white" style={{ marginRight: 8 }} />
                  <Text style={styles.submitButtonText}>Enviando...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="send" size={18} color="white" />
                  <Text style={styles.submitButtonText}>Enviar Solicitud</Text>
                </>
              )}
            </TouchableOpacity>
          </LinearGradient>
        </BlurView>
      </ScrollView>
    </View>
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
  infoCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  infoCardGradient: {
    padding: 20,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 16,
    color: 'white',
    fontWeight: '600',
  },
  infoSubtext: {
    fontSize: 13,
    color: '#cbd5e1',
    marginTop: 8,
    marginBottom: 12,
  },
  currentDataRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  currentDataLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
    marginBottom: 4,
  },
  currentDataValue: {
    fontSize: 13,
    color: '#cbd5e1',
    fontStyle: 'italic',
  },
  formCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  formCardGradient: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginBottom: 8,
  },
  helperText: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 10,
    fontStyle: 'italic',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    padding: 15,
    color: 'white',
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    textAlignVertical: 'top',
  },
  coordinatesRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  coordinateInput: {
    flex: 1,
  },
  coordinateLabel: {
    fontSize: 13,
    color: '#cbd5e1',
    marginBottom: 6,
    fontWeight: '500',
  },
  coordinateTextInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    padding: 12,
    color: 'white',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  locationButton: {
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
  locationButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3b82f6',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: COLORS.secondary,
    gap: 8,
    marginTop: 10,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
});
