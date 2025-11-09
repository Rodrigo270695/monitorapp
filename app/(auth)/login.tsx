import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { useAuth } from '../../hooks/useAuth';

const { width, height } = Dimensions.get('window');

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { login } = useAuth();

  // Animaciones
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    // Iniciar animaciones al cargar (sin useNativeDriver)
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: false,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: false,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: false,
      }),
    ]).start();

    setIsLoaded(true);
  }, []);

  const handleLogin = async () => {
    // Limpiar mensaje de error previo
    setErrorMessage('');
    
    if (!username || !password) {
      setErrorMessage('Por favor ingrese usuario y contraseña');
      return;
    }

    setLoading(true);
    
    try {
      const result = await login(username, password);
      
      if (!result.success) {
        // Asegurar que el mensaje de error se muestre
        const error = result.error || 'Error al iniciar sesión';
        setErrorMessage(error);
        console.log('❌ Error en login:', error);
        // No hacer nada más, mantener el estado de error visible
        return;
      }
      
      // Si el login fue exitoso, el hook useAuth ya maneja la navegación
      console.log('✅ Login exitoso');
    } catch (error: any) {
      console.error('❌ Login error inesperado:', error);
      const errorMsg = error?.message || 'Error inesperado al intentar iniciar sesión';
      setErrorMessage(errorMsg);
      // No hacer reload ni nada que cause problemas
    } finally {
      setLoading(false);
    }
  };

  // Limpiar errores cuando el usuario escribe
  const handleUsernameChange = (text: string) => {
    setUsername(text);
    if (errorMessage) setErrorMessage('');
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (errorMessage) setErrorMessage('');
  };



  return (
    <LinearGradient
      colors={['#0f172a', '#1e3a8a', '#1e40af', '#3730a3']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      {/* Elementos decorativos de fondo */}
      <View style={styles.backgroundElements}>
        {/* Círculos animados */}
        <Animated.View style={[styles.circle1, { opacity: fadeAnim }]} />
        <Animated.View style={[styles.circle2, { opacity: fadeAnim }]} />
        <Animated.View style={[styles.circle3, { opacity: fadeAnim }]} />
        
        {/* Puntos flotantes */}
        <Animated.View style={[styles.dot1, { opacity: fadeAnim }]} />
        <Animated.View style={[styles.dot2, { opacity: fadeAnim }]} />
        <Animated.View style={[styles.dot3, { opacity: fadeAnim }]} />
      </View>

      {/* Contenido principal */}
      <Animated.ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        style={{
          opacity: fadeAnim,
          transform: [
            { translateY: slideAnim },
            { scale: scaleAnim },
          ],
        }}
      >
        {/* Header elegante */}
        <View style={styles.header}>
          <Text style={styles.mainTitle}>
            Monitor<Text style={styles.titleAccent}>App</Text>
          </Text>
          
          <View style={styles.subtitleContainer}>
            <Ionicons name="radio-outline" size={16} color="#60a5fa" />
            <Text style={styles.subtitle}>Sistema de Monitoreo Avanzado</Text>
          </View>
          
          <View style={styles.descriptionContainer}>
            <Ionicons name="location" size={12} color="#34d399" />
            <Text style={styles.description}>Geolocalización en Tiempo Real</Text>
          </View>
        </View>

        {/* Formulario con glass morphism */}
        <BlurView intensity={20} tint="dark" style={styles.formContainer}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(37, 99, 235, 0.05)']}
            style={styles.formGradient}
          >
            {/* Campo Usuario */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelContainer}>
                <Ionicons name="person" size={14} color="#60a5fa" />
                <Text style={styles.inputLabel}>USUARIO</Text>
              </View>
              
              <LinearGradient
                colors={['rgba(59, 130, 246, 0.2)', 'rgba(34, 197, 94, 0.2)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.inputBorder}
              >
                <BlurView intensity={30} tint="dark" style={styles.inputBackground}>
                  <View style={styles.inputContainer}>
                    <Ionicons name="person-outline" size={20} color="#60a5fa" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ingrese su usuario"
                      placeholderTextColor="rgba(255, 255, 255, 0.4)"
                      value={username}
                      onChangeText={handleUsernameChange}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!loading}
                    />
                  </View>
                </BlurView>
              </LinearGradient>
            </View>

            {/* Campo Contraseña */}
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelContainer}>
                <Ionicons name="lock-closed" size={14} color="#60a5fa" />
                <Text style={styles.inputLabel}>CONTRASEÑA</Text>
              </View>
              
              <LinearGradient
                colors={['rgba(59, 130, 246, 0.2)', 'rgba(34, 197, 94, 0.2)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.inputBorder}
              >
                <BlurView intensity={30} tint="dark" style={styles.inputBackground}>
                  <View style={styles.inputContainer}>
                    <Ionicons name="lock-closed-outline" size={20} color="#60a5fa" />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ingrese su contraseña"
                      placeholderTextColor="rgba(255, 255, 255, 0.4)"
                      value={password}
                      onChangeText={handlePasswordChange}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!loading}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color="rgba(255, 255, 255, 0.6)"
                      />
                    </TouchableOpacity>
                  </View>
                </BlurView>
              </LinearGradient>
            </View>

            {/* Mensaje de error - más prominente */}
            {errorMessage ? (
              <View style={styles.errorContainerWrapper}>
                <BlurView intensity={20} tint="dark" style={styles.errorContainer}>
                  <LinearGradient
                    colors={['rgba(239, 68, 68, 0.3)', 'rgba(220, 38, 38, 0.2)']}
                    style={styles.errorGradient}
                  >
                    <View style={styles.errorContent}>
                      <Ionicons name="alert-circle" size={22} color="#ef4444" />
                      <Text style={styles.errorText}>{errorMessage}</Text>
                      <TouchableOpacity
                        onPress={() => setErrorMessage('')}
                        style={styles.errorCloseButton}
                      >
                        <Ionicons name="close-circle" size={20} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </LinearGradient>
                </BlurView>
              </View>
            ) : null}

            {/* Botón Principal */}
            <TouchableOpacity
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={loading || !username || !password}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={loading ? ['#64748b', '#475569'] : (!username || !password ? ['#94a3b8', '#64748b'] : ['#3b82f6', '#06b6d4'])}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.loginButtonGradient}
              >
                <View style={styles.loginButtonContent}>
                  {loading ? (
                    <>
                      <ActivityIndicator size="small" color="white" style={{ marginRight: 8 }} />
                      <Text style={styles.loginButtonText}>Verificando acceso...</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.loginButtonText}>Acceder al Sistema</Text>
                      <Ionicons name="arrow-forward" size={20} color="white" />
                    </>
                  )}
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        </BlurView>



        {/* Footer elegante */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>Plataforma Segura de Monitoreo</Text>
          <Text style={styles.footerCopyright}>
            © {new Date().getFullYear()} Macga • Todos los derechos reservados
          </Text>
        </View>
      </Animated.ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundElements: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  circle1: {
    position: 'absolute',
    top: height * 0.15,
    right: width * 0.1,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.1)',
  },
  circle2: {
    position: 'absolute',
    bottom: height * 0.2,
    left: width * 0.1,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.1)',
    transform: [{ rotate: '45deg' }],
  },
  circle3: {
    position: 'absolute',
    top: height * 0.3,
    left: width * 0.8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
  },
  dot1: {
    position: 'absolute',
    top: height * 0.2,
    left: width * 0.2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#60a5fa',
  },
  dot2: {
    position: 'absolute',
    top: height * 0.4,
    right: width * 0.3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#34d399',
  },
  dot3: {
    position: 'absolute',
    bottom: height * 0.3,
    left: width * 0.4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#a78bfa',
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  mainTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: 'white',
    letterSpacing: -1,
    marginBottom: 12,
  },
  titleAccent: {
    color: '#60a5fa',
  },
  subtitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#93c5fd',
    fontWeight: '500',
    marginLeft: 8,
  },
  descriptionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  description: {
    fontSize: 12,
    color: '#34d399',
    marginLeft: 4,
  },
  formContainer: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  formGradient: {
    padding: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    letterSpacing: 1,
  },
  inputBorder: {
    padding: 1,
    borderRadius: 12,
  },
  inputBackground: {
    borderRadius: 11,
    overflow: 'hidden',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: 'white',
    marginLeft: 12,
    fontWeight: '400',
  },
  eyeButton: {
    padding: 4,
  },
  loginButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)',
    } : {
      shadowColor: '#3b82f6',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    }),
  },
  loginButtonDisabled: {
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 12px rgba(59, 130, 246, 0.1)',
    } : {
      shadowOpacity: 0.1,
    }),
  },
  loginButtonGradient: {
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  loginButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginHorizontal: 8,
  },
  spinningIcon: {
    marginRight: 8,
  },

  footer: {
    alignItems: 'center',
  },
  footerTitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 8,
  },
  footerCopyright: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
  },
  errorContainerWrapper: {
    marginTop: 16,
    marginBottom: 8,
  },
  errorContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  errorGradient: {
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  errorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 15,
    color: '#ef4444',
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
    lineHeight: 20,
  },
  errorCloseButton: {
    padding: 4,
  },
});