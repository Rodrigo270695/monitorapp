import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useOffline } from '../hooks/useOffline';

interface OfflineIndicatorProps {
  position?: 'top' | 'bottom';
  showDetails?: boolean;
  onPress?: () => void;
}

export function OfflineIndicator({ 
  position = 'top', 
  showDetails = false,
  onPress 
}: OfflineIndicatorProps) {
  const {
    isOnline,
    isOffline,
    connectionType,
    pendingActions,
    isSyncing,
    syncProgress
  } = useOffline();

  const [fadeAnim] = React.useState(new Animated.Value(1));

  React.useEffect(() => {
    // Animación de pulso cuando está sincronizando
    if (isSyncing) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(fadeAnim, {
            toValue: 0.6,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      fadeAnim.setValue(1);
    }
  }, [isSyncing]);

  if (isOnline && pendingActions === 0 && !isSyncing) {
    // Si está online sin acciones pendientes, no mostrar nada
    return null;
  }

  const getStatusColor = () => {
    if (isSyncing) return '#f59e0b'; // Amarillo para sincronizando
    if (isOffline) return '#ef4444'; // Rojo para offline
    if (pendingActions > 0) return '#3b82f6'; // Azul para pendientes
    return '#10b981'; // Verde para online
  };

  const getStatusIcon = () => {
    if (isSyncing) return 'sync';
    if (isOffline) return 'wifi-off';
    if (pendingActions > 0) return 'cloud-upload';
    return 'wifi';
  };

  const getStatusText = () => {
    if (isSyncing) {
      return `Sincronizando... ${syncProgress.processed}/${syncProgress.total}`;
    }
    if (isOffline) {
      return pendingActions > 0 
        ? `Sin conexión • ${pendingActions} pendientes`
        : 'Sin conexión';
    }
    if (pendingActions > 0) {
      return `${pendingActions} acción${pendingActions > 1 ? 'es' : ''} pendiente${pendingActions > 1 ? 's' : ''}`;
    }
    return `Conectado • ${connectionType}`;
  };

  const getDetailText = () => {
    if (!showDetails) return null;
    
    if (isSyncing) {
      return `${syncProgress.current?.type || 'Procesando'}...`;
    }
    if (isOffline) {
      return 'Los datos se sincronizarán cuando regrese la conexión';
    }
    if (pendingActions > 0) {
      return 'Toca para sincronizar ahora';
    }
    return 'Todo sincronizado';
  };

  return (
    <Animated.View 
      style={[
        styles.container,
        position === 'bottom' ? styles.bottomPosition : styles.topPosition,
        { opacity: fadeAnim }
      ]}
    >
      <TouchableOpacity
        style={styles.touchable}
        onPress={onPress}
        disabled={!onPress}
        activeOpacity={onPress ? 0.8 : 1}
      >
        <BlurView intensity={80} tint="dark" style={styles.blurContainer}>
          <LinearGradient
            colors={[
              getStatusColor() + '20',
              getStatusColor() + '10'
            ]}
            style={styles.gradient}
          >
            <View style={styles.content}>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
                
                <Ionicons 
                  name={getStatusIcon() as any} 
                  size={16} 
                  color={getStatusColor()}
                  style={[
                    styles.icon,
                    isSyncing && styles.spinningIcon
                  ]}
                />
                
                <Text style={[styles.statusText, { color: getStatusColor() }]}>
                  {getStatusText()}
                </Text>
              </View>
              
              {showDetails && getDetailText() && (
                <Text style={styles.detailText}>
                  {getDetailText() || ''}
                </Text>
              )}
            </View>
          </LinearGradient>
        </BlurView>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default OfflineIndicator;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000,
  },
  topPosition: {
    top: 50, // Debajo del status bar
  },
  bottomPosition: {
    bottom: 100, // Encima de la tab bar
  },
  touchable: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  blurContainer: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  gradient: {
    padding: 12,
  },
  content: {
    alignItems: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  icon: {
    marginRight: 8,
  },
  spinningIcon: {
    // La animación de spin se puede agregar con Animated.rotate si se necesita
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  detailText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
    textAlign: 'center',
  },
});
