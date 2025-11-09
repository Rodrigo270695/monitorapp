import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { API_CONFIG, API_ENDPOINTS, logEnvironmentConfig } from '../constants/Config';

export interface User {
  id: number;
  name: string;
  first_name: string;
  last_name: string;
  username: string;
  email: string;
  dni: string;
  phone_number: string;
  roles: string[];
}

interface AuthContextType {
  isAuthenticated: boolean | null;
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  checkAuthStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authToken, setAuthToken] = useState<string | null>(null);
  
  // Configurar axios defaults una sola vez al inicializar
  React.useEffect(() => {
    // Mostrar configuración del entorno
    logEnvironmentConfig();
    
    axios.defaults.baseURL = API_CONFIG.API_URL;
    axios.defaults.timeout = 30000;
    axios.defaults.headers.common['Content-Type'] = 'application/json';
    axios.defaults.headers.common['Accept'] = 'application/json';
    console.log('⚙️  Axios configurado globalmente:', API_CONFIG.API_URL);
  }, []);

  // Configurar axios con interceptor
  useEffect(() => {
    const requestInterceptor = axios.interceptors.request.use(
      (config) => {
        if (authToken && config.headers) {
          config.headers.Authorization = `Bearer ${authToken}`;
          console.log(`🔐 Token agregado a petición: ${config.method?.toUpperCase()} ${config.url}`);
        } else if (!authToken) {
          console.log(`⚠️  Sin token para petición: ${config.method?.toUpperCase()} ${config.url}`);
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    const responseInterceptor = axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401) {
          // Token expirado, limpiar auth
          await clearAuth();
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.request.eject(requestInterceptor);
      axios.interceptors.response.eject(responseInterceptor);
    };
  }, [authToken]);

  // Inicializar y verificar estado de autenticación al cargar el hook
  useEffect(() => {
    checkAuthStatus();
  }, []);

  const clearAuth = async () => {
    try {
      console.log('🧹 Limpiando autenticación...');
      
      // Limpiar storage persistente
      await AsyncStorage.multiRemove(['auth_token', 'user_data']);
      
      // Limpiar estado local
      setIsAuthenticated(false);
      setUser(null);
      setAuthToken(null);
      
      console.log('✅ Autenticación limpiada completamente');
    } catch (error) {
      console.error('❌ Error clearing auth:', error);
    }
  };

  const login = async (username: string, password: string) => {
    try {
      setLoading(true);
      
      console.log('🔐 Intentando login con:', {
        username,
        endpoint: API_ENDPOINTS.LOGIN,
        baseURL: axios.defaults.baseURL,
        timeout: axios.defaults.timeout
      });
      
      const response = await axios.post(API_ENDPOINTS.LOGIN, {
        username,
        password,
        device_name: 'MonitorApp Mobile',
      });

      if (response.data.success && response.data.data.token) {
        const { token, user: userData } = response.data.data;
        
        // Guardar en storage persistente
        await AsyncStorage.setItem('auth_token', token);
        await AsyncStorage.setItem('user_data', JSON.stringify(userData));
        
        // Guardar en estado local
        setAuthToken(token);
        setUser(userData);
        setIsAuthenticated(true);
        
        console.log('✅ Login exitoso - Token guardado persistentemente');
        return { success: true };
      } else {
        return { success: false, error: response.data.message || 'Error al iniciar sesión' };
      }
    } catch (error: any) {
      console.error('❌ Login error detallado:', {
        message: error.message,
        code: error.code,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          timeout: error.config?.timeout,
          headers: error.config?.headers
        }
      });
      
      let errorMessage = 'Error al conectar con el servidor';
      
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.status === 401) {
        errorMessage = 'Credenciales incorrectas';
      } else if (error.response?.status === 422) {
        errorMessage = 'Usuario o contraseña incorrectos';
      } else if (error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error')) {
        errorMessage = 'Sin conexión al servidor Laravel';
      } else if (error.code === 'ECONNABORTED') {
        errorMessage = 'Timeout: El servidor no responde (verificar conectividad)';
      }
      
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      console.log('🚪 Iniciando logout...');
      setLoading(true);
      
      // Intentar logout en el servidor si tenemos token
      if (authToken) {
        try {
          await axios.post(API_ENDPOINTS.LOGOUT);
          console.log('✅ Logout del servidor exitoso');
        } catch (serverError) {
          console.error('⚠️  Error en logout del servidor (continuando):', serverError);
        }
      }
    } catch (error) {
      console.error('❌ Logout error:', error);
    } finally {
      // Limpiar auth local siempre
      await clearAuth();
      setLoading(false);
      console.log('🎯 Logout completado - Redirigiendo a login');
    }
  };

  const checkAuthStatus = async () => {
    try {
      console.log('🔍 Verificando estado de autenticación...');
      setLoading(true);
      
      // Intentar cargar token del storage
      const [storedToken, storedUserData] = await AsyncStorage.multiGet(['auth_token', 'user_data']);
      
      const token = storedToken[1];
      const userData = storedUserData[1];
      
      if (token && userData) {
        try {
          // Configurar token en axios ANTES de hacer la petición
          setAuthToken(token);
          
          // Pequeño delay para asegurar que el interceptor de axios esté configurado
          await new Promise(resolve => setTimeout(resolve, 100));
          
          // Verificar si el token sigue siendo válido
          const response = await axios.get(API_ENDPOINTS.PROFILE);
          
          if (response.data.success) {
            // Token válido - restaurar sesión completa
            const parsedUser = JSON.parse(userData);
            setUser(parsedUser);
            setIsAuthenticated(true);
            console.log('✅ Sesión restaurada automáticamente desde AsyncStorage');
          } else {
            // Token inválido - limpiar
            await clearAuth();
            console.log('⚠️  Token inválido - sesión limpiada');
          }
        } catch (error: any) {
          console.log('🔍 Error al verificar token:', {
            status: error.response?.status,
            statusText: error.response?.statusText,
            message: error.response?.data?.message || error.message,
            code: error.code,
            url: error.config?.url
          });

          // Si es error 401 (no autorizado) o 403 (prohibido), limpiar sesión
          if (error.response?.status === 401) {
            console.log('⚠️  Token expirado o inválido (401) - limpiando sesión');
            await clearAuth();
          } else if (error.response?.status === 403) {
            console.log('⚠️  Acceso prohibido (403) - limpiando sesión');
            await clearAuth();
          } else if (error.code === 'NETWORK_ERROR' || error.message?.includes('Network Error') || error.code === 'ECONNABORTED') {
            // Error de red o timeout - mantener sesión local
            // Esto permite que la app funcione offline y restaure cuando vuelva la conexión
            console.log('⚠️  Error de red/timeout al verificar token - manteniendo sesión local');
            const parsedUser = JSON.parse(userData);
            setUser(parsedUser);
            setIsAuthenticated(true);
            setAuthToken(token);
          } else {
            // Otros errores (500, etc.) - mantener sesión por ahora pero loggear
            console.log('⚠️  Error verificando token (no crítico) - manteniendo sesión local:', {
              status: error.response?.status,
              message: error.message
            });
            const parsedUser = JSON.parse(userData);
            setUser(parsedUser);
            setIsAuthenticated(true);
            setAuthToken(token);
          }
        }
      } else {
        console.log('ℹ️  No hay sesión guardada en AsyncStorage');
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('❌ Error checking auth status:', error);
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        loading,
        login,
        logout,
        checkAuthStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}