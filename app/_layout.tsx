import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import ErrorBoundary from '../components/ErrorBoundary';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { GpsTrackingProvider } from '../hooks/useGpsTracking';
import { OfflineProvider } from '../hooks/useOffline';

// Prevent auto-hide splash screen
SplashScreen.preventAutoHideAsync();

// Componente interno que usa useAuth
function RootLayoutNav() {
  const { isAuthenticated, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      SplashScreen.hideAsync();
    }
  }, [loading]);

  useEffect(() => {
    if (loading) return; // Esperar a que cargue el estado

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      // Usuario no autenticado → Redirect a login
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      // Usuario autenticado en login → Redirect a tabs
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, loading, segments]);

  if (loading) {
    return null; // Mostrar splash mientras carga
  }

  return (
    <>
      <StatusBar style="light" backgroundColor="transparent" translucent />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

// Componente principal que provee el AuthProvider
export default function RootLayout() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OfflineProvider autoSync={true} syncInterval={30000}>
          <GpsTrackingProvider>
            <RootLayoutNav />
          </GpsTrackingProvider>
        </OfflineProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}