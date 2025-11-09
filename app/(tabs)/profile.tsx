import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { apiService } from '../../services/ApiService';

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  // Estados para estadísticas y funcionalidades
  const [userStats, setUserStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Estados para cambiar contraseña
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Estados para editar perfil
  const [showEditModal, setShowEditModal] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const handleLogout = async () => {
    console.log('🚪 HandleLogout clicked!'); // Debug log

    // Test directo sin Alert primero
    try {
      console.log('🎯 Ejecutando logout directo...'); // Debug log
      console.log('logout function exists?', typeof logout); // Debug

      if (logout && typeof logout === 'function') {
        await logout();
        console.log('✅ Logout completado'); // Debug log
      } else {
        console.error('❌ Función logout no encontrada');
        Alert.alert('Error', 'Función logout no disponible');
      }
    } catch (error) {
      console.error('❌ Error during logout:', error);
      Alert.alert('Error', `Hubo un problema al cerrar sesión: ${error.message}`);
    }
  };

  const openEditProfileModal = () => {
    console.log('🔍 openEditProfileModal - Datos del usuario:', user);

    // Cargar datos actuales del usuario
    const firstName = user?.first_name || '';
    const lastName = user?.last_name || '';
    const email = user?.email || '';
    const phone = user?.phone_number || '';

    console.log('📝 Datos a cargar en el modal:', {
      firstName,
      lastName,
      email,
      phone
    });

    setEditFirstName(firstName);
    setEditLastName(lastName);
    setEditEmail(email);
    setEditPhone(phone);
    setShowEditModal(true);
  };

  // Función temporal para limpiar storage y recargar datos del usuario
  const clearStorageAndReload = async () => {
    try {
      console.log('🧹 Limpiando storage para recargar datos del usuario...');
      await AsyncStorage.multiRemove(['auth_token', 'user_data']);
      console.log('✅ Storage limpiado, recargando aplicación...');
      Alert.alert('Info', 'Storage limpiado. Por favor, cierra y vuelve a abrir la aplicación para recargar los datos del usuario.');
    } catch (error) {
      console.error('❌ Error limpiando storage:', error);
    }
  };

  const openChangePasswordModal = () => {
    setShowPasswordModal(true);
  };

  const handleNotifications = () => {
    Alert.alert('Próximamente', 'Esta funcionalidad estará disponible en la próxima actualización.');
  };

  // Función para cargar estadísticas del usuario
  const loadUserStats = async () => {
    try {
      setLoading(true);
      const response = await apiService.getProfileStats();

      if (response.success) {
        setUserStats(response.data);
        console.log('✅ Estadísticas cargadas:', response.data);
      }
    } catch (error) {
      console.error('❌ Error cargando estadísticas:', error);
      Alert.alert('Error', 'No se pudieron cargar las estadísticas');
    } finally {
      setLoading(false);
    }
  };

  // Función para actualizar perfil
  const handleUpdateProfile = async () => {
    console.log('🔍 handleUpdateProfile - Iniciando actualización');
    console.log('📝 Datos a enviar:', {
      first_name: editFirstName,
      last_name: editLastName,
      email: editEmail,
      phone_number: editPhone
    });

    // Validaciones
    if (!editFirstName || !editLastName) {
      console.log('❌ Validación fallida: campos requeridos');
      console.log('📋 Estado de los campos:', {
        firstName: editFirstName,
        lastName: editLastName,
        email: editEmail
      });

      let missingFields = [];
      if (!editFirstName) missingFields.push('Nombre');
      if (!editLastName) missingFields.push('Apellido');

      Alert.alert('Error', `Los siguientes campos son requeridos: ${missingFields.join(', ')}`);
      return;
    }

    // Validar email si está presente
    if (editEmail && !editEmail.includes('@')) {
      Alert.alert('Error', 'El correo electrónico debe tener un formato válido');
      return;
    }

    if (editFirstName.length > 25 || editLastName.length > 25) {
      console.log('❌ Validación fallida: longitud de campos');
      Alert.alert('Error', 'Nombre y apellido no pueden tener más de 25 caracteres');
      return;
    }

    try {
      console.log('🔄 Iniciando llamada a API...');
      setEditLoading(true);

      const response = await apiService.updateProfile({
        first_name: editFirstName,
        last_name: editLastName,
        email: editEmail,
        phone_number: editPhone || undefined
      });

      console.log('✅ Respuesta de API:', response);

      if (response.success) {
        console.log('✅ Actualización exitosa, cerrando modal');
        // Cerrar modal y mostrar mensaje de éxito
        setShowEditModal(false);
        Alert.alert('✅ Éxito', 'Perfil actualizado exitosamente');

        // Recargar estadísticas para actualizar la información
        loadUserStats();
      } else {
        console.log('❌ Respuesta no exitosa:', response);
        Alert.alert('Error', response.message || 'Error al actualizar el perfil');
      }
    } catch (error: any) {
      console.error('❌ Error actualizando perfil:', error);
      console.error('📋 Detalles del error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });

      let errorMessage = 'Error al actualizar el perfil';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        const errors = error.response.data.errors;
        errorMessage = Object.values(errors).flat().join('\n');
      }

      Alert.alert('Error', errorMessage);
    } finally {
      console.log('🏁 Finalizando handleUpdateProfile');
      setEditLoading(false);
    }
  };

  // Función para cambiar contraseña
  const handleChangePassword = async () => {
    // Validaciones
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Error', 'Todos los campos son requeridos');
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert('Error', 'La nueva contraseña debe tener al menos 8 caracteres');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Las contraseñas no coinciden');
      return;
    }

    try {
      setPasswordLoading(true);

      const response = await apiService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirmation: confirmPassword
      });

      if (response.success) {
        // Cerrar modal y limpiar campos inmediatamente
        setShowPasswordModal(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');

        Alert.alert(
          '✅ Éxito',
          'Contraseña actualizada exitosamente'
        );
      }
    } catch (error: any) {
      console.error('❌ Error cambiando contraseña:', error);

      let errorMessage = 'Error al cambiar la contraseña';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        const errors = error.response.data.errors;
        errorMessage = Object.values(errors).flat().join('\n');
      }

      Alert.alert('Error', errorMessage);
    } finally {
      setPasswordLoading(false);
    }
  };

  // Cargar estadísticas al montar el componente
  useEffect(() => {
    loadUserStats();
  }, []);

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
          <Text style={styles.headerTitle}>Mi Perfil</Text>

          <TouchableOpacity onPress={openEditProfileModal} style={styles.editButton}>
            <BlurView intensity={20} tint="light" style={styles.editBlur}>
              <Ionicons name="create-outline" size={24} color="white" />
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
      >
        {/* Tarjeta de información del usuario */}
        <BlurView intensity={15} tint="light" style={styles.userCard}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(16, 185, 129, 0.05)']}
            style={styles.userGradient}
          >
            <View style={styles.avatarContainer}>
              <LinearGradient
                colors={['#3b82f6', '#1d4ed8']}
                style={styles.avatar}
              >
                <Ionicons name="person" size={48} color="white" />
              </LinearGradient>
            </View>

            <Text style={styles.userName}>
              {user?.first_name && user?.last_name
                ? user.first_name + ' ' + user.last_name
                : user?.name || 'Usuario'
              }
            </Text>

            <Text style={styles.userRole}>@{user?.username || 'admin'}</Text>

            {user?.dni && (
              <View style={styles.userDetail}>
                <Ionicons name="card-outline" size={16} color="#64748b" />
                <Text style={styles.userDetailText}>DNI: {user.dni}</Text>
              </View>
            )}

            {user?.phone_number && (
              <View style={styles.userDetail}>
                <Ionicons name="call-outline" size={16} color="#64748b" />
                <Text style={styles.userDetailText}>{user.phone_number}</Text>
              </View>
            )}
          </LinearGradient>
        </BlurView>

        {/* Estadísticas del usuario */}
        <BlurView intensity={15} tint="light" style={styles.statsCard}>
          <LinearGradient
            colors={['rgba(16, 185, 129, 0.1)', 'rgba(5, 150, 105, 0.05)']}
            style={styles.statsGradient}
          >
            <Text style={styles.sectionTitle}>Estadísticas Generales</Text>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <View style={styles.statIcon}>
                  <Ionicons name="checkmark-circle" size={24} color="#10b981" />
                </View>
                <Text style={styles.statNumber}>
                  {loading ? '...' : (userStats?.total_visits || 0)}
                </Text>
                <Text style={styles.statLabel}>Visitas Totales</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statItem}>
                <View style={styles.statIcon}>
                  <Ionicons name="map" size={24} color="#3b82f6" />
                </View>
                <Text style={styles.statNumber}>
                  {loading ? '...' : (userStats?.unique_circuits || 0)}
                </Text>
                <Text style={styles.statLabel}>Circuitos</Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statItem}>
                <View style={styles.statIcon}>
                  <Ionicons name="time" size={24} color="#f59e0b" />
                </View>
                <Text style={styles.statNumber}>
                  {loading ? '...' : Math.round(userStats?.active_days || 0)}
                </Text>
                <Text style={styles.statLabel}>Días Activo</Text>
              </View>
            </View>
          </LinearGradient>
        </BlurView>

        {/* Configuraciones */}
        <View style={styles.settingsSection}>
          <Text style={styles.sectionTitle}>Configuración</Text>

          <SettingItem
            icon="create-outline"
            title="Editar Perfil"
            subtitle="Actualizar información personal"
            color="#3b82f6"
            onPress={openEditProfileModal}
          />

          <SettingItem
            icon="lock-closed-outline"
            title="Cambiar Contraseña"
            subtitle="Actualizar credenciales de acceso"
            color="#f59e0b"
            onPress={openChangePasswordModal}
          />

          <SettingItem
            icon="notifications-outline"
            title="Notificaciones"
            subtitle="Configurar alertas y avisos"
            color="#8b5cf6"
            onPress={handleNotifications}
          />

          <SettingItem
            icon="help-circle-outline"
            title="Ayuda y Soporte"
            subtitle="Obtener asistencia técnica"
            color="#06b6d4"
            onPress={() => Alert.alert('Soporte', 'Contacte al administrador del sistema')}
          />

          <SettingItem
            icon="information-circle-outline"
            title="Acerca de la App"
            subtitle="Versión 1.0.0 - MonitorApp"
            color="#64748b"
            onPress={() => Alert.alert('MonitorApp', 'Sistema de Control de Vendedores\nVersión 1.0.0')}
          />

          {/* Botón temporal para limpiar storage */}
          <SettingItem
            icon="refresh-outline"
            title="Limpiar Storage (Temporal)"
            subtitle="Recargar datos del usuario"
            color="#ef4444"
            onPress={clearStorageAndReload}
          />
        </View>

        {/* Botón de cerrar sesión */}
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <LinearGradient
            colors={['#ef4444', '#dc2626']}
            style={styles.logoutGradient}
          >
            <Ionicons name="log-out-outline" size={24} color="white" />
            <Text style={styles.logoutText}>Cerrar Sesión</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Espaciado para el tab bar */}
        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Modal para cambiar contraseña */}
      <Modal
        visible={showPasswordModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.passwordModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cambiar Contraseña</Text>
              <TouchableOpacity
                onPress={() => setShowPasswordModal(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              <Text style={styles.modalSubtitle}>
                Ingresa tu contraseña actual y la nueva contraseña
              </Text>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Contraseña Actual</Text>
                <TextInput
                  style={styles.textInput}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Ingresa tu contraseña actual"
                  secureTextEntry={true}
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Nueva Contraseña</Text>
                <TextInput
                  style={styles.textInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Ingresa la nueva contraseña"
                  secureTextEntry={true}
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Confirmar Nueva Contraseña</Text>
                <TextInput
                  style={styles.textInput}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Confirma la nueva contraseña"
                  secureTextEntry={true}
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <TouchableOpacity
                style={[styles.changePasswordButton, passwordLoading && styles.changePasswordButtonDisabled]}
                onPress={handleChangePassword}
                disabled={passwordLoading}
              >
                {passwordLoading ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <Ionicons name="lock-closed" size={20} color="white" />
                    <Text style={styles.changePasswordButtonText}>Cambiar Contraseña</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal para editar perfil */}
      <Modal
        visible={showEditModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.passwordModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Perfil</Text>
              <TouchableOpacity
                onPress={() => setShowEditModal(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalContent}>
              <Text style={styles.modalSubtitle}>
                Actualiza tu información personal
              </Text>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Nombre</Text>
                <TextInput
                  style={styles.textInput}
                  value={editFirstName}
                  onChangeText={setEditFirstName}
                  placeholder="Ingresa tu nombre"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Apellido</Text>
                <TextInput
                  style={styles.textInput}
                  value={editLastName}
                  onChangeText={setEditLastName}
                  placeholder="Ingresa tu apellido"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Correo Electrónico</Text>
                <TextInput
                  style={styles.textInput}
                  value={editEmail}
                  onChangeText={setEditEmail}
                  placeholder="Ingresa tu correo electrónico"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Número de Teléfono (Opcional)</Text>
                <TextInput
                  style={styles.textInput}
                  value={editPhone}
                  onChangeText={setEditPhone}
                  placeholder="Ingresa tu número de teléfono"
                  keyboardType="phone-pad"
                  placeholderTextColor="#94a3b8"
                />
              </View>

              <TouchableOpacity
                style={[styles.changePasswordButton, editLoading && styles.changePasswordButtonDisabled]}
                onPress={handleUpdateProfile}
                disabled={editLoading}
              >
                {editLoading ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <Ionicons name="save" size={20} color="white" />
                    <Text style={styles.changePasswordButtonText}>Guardar Cambios</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Componente para cada item de configuración
function SettingItem({ icon, title, subtitle, color, onPress }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.settingItem}>
      <BlurView intensity={10} tint="light" style={styles.settingBlur}>
        <View style={styles.settingContent}>
          <View style={[styles.settingIcon, { backgroundColor: color + '20' }]}>
            <Ionicons name={icon} size={24} color={color} />
          </View>

          <View style={styles.settingInfo}>
            <Text style={styles.settingTitle}>{title}</Text>
            <Text style={styles.settingSubtitle}>{subtitle}</Text>
          </View>

          <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
        </View>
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
    alignItems: 'center',
    zIndex: 2,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
  },
  editButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  editBlur: {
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
  userCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  userGradient: {
    padding: 32,
    alignItems: 'center',
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
    textAlign: 'center',
  },
  userRole: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: '600',
    marginBottom: 16,
  },
  userDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  userDetailText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  statsCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  statsGradient: {
    padding: 24,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIcon: {
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 50,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 16,
  },
  settingsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  settingItem: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  settingBlur: {
    flex: 1,
  },
  settingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
  },
  settingIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  settingSubtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  logoutButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 24,
  },
  logoutGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  logoutText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  bottomSpacer: {
    height: 100,
  },
  // Estilos para modal de cambiar contraseña
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  passwordModal: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalContent: {
    alignItems: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 20,
  },
  inputContainer: {
    width: '100%',
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  changePasswordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
    gap: 8,
  },
  changePasswordButtonDisabled: {
    backgroundColor: '#94a3b8',
  },
  changePasswordButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});