import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getEnvironmentInfo } from '../constants/Config';

interface EnvironmentIndicatorProps {
  showFullInfo?: boolean;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}

export default function EnvironmentIndicator({ 
  showFullInfo = false, 
  position = 'top-right' 
}: EnvironmentIndicatorProps) {
  const envInfo = getEnvironmentInfo();

  // Solo mostrar en desarrollo o si se solicita explícitamente
  if (envInfo.isProduction && !showFullInfo) {
    return null;
  }

  const getPositionStyle = () => {
    switch (position) {
      case 'top-left':
        return { top: 10, left: 10 };
      case 'bottom-right':
        return { bottom: 10, right: 10 };
      case 'bottom-left':
        return { bottom: 10, left: 10 };
      default:
        return { top: 10, right: 10 };
    }
  };

  return (
    <View style={[styles.container, getPositionStyle()]}>
      <View style={[styles.badge, { backgroundColor: envInfo.color }]}>
        <Text style={styles.label}>{envInfo.label}</Text>
      </View>
      {showFullInfo && (
        <View style={styles.infoContainer}>
          <Text style={styles.infoText}>🌐 {envInfo.baseUrl}</Text>
          <Text style={styles.infoText}>📱 {envInfo.environment}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 1000,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    minWidth: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  label: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  infoContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
    minWidth: 200,
  },
  infoText: {
    color: 'white',
    fontSize: 10,
    marginBottom: 2,
  },
});
