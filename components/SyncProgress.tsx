import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useOffline } from '../hooks/useOffline';

interface SyncProgressProps {
  visible: boolean;
  onClose?: () => void;
  showDetails?: boolean;
}

export function SyncProgress({ 
  visible, 
  onClose,
  showDetails = true 
}: SyncProgressProps) {
  const {
    isSyncing,
    syncProgress,
    lastSyncResult,
    queueStats
  } = useOffline();

  const getProgressPercentage = () => {
    if (syncProgress.total === 0) return 0;
    return Math.round((syncProgress.processed / syncProgress.total) * 100);
  };

  const getStatusText = () => {
    if (!isSyncing && lastSyncResult) {
      if (lastSyncResult.success) {
        return `✅ Sincronización completada: ${lastSyncResult.processed} elementos`;
      } else {
        return `❌ Error en sincronización: ${lastSyncResult.failed} fallos`;
      }
    }
    
    if (isSyncing) {
      return `Sincronizando... ${syncProgress.processed}/${syncProgress.total}`;
    }
    
    return 'Preparando sincronización...';
  };

  const getCurrentActionText = () => {
    if (!syncProgress.current) return null;
    
    const actionNames: Record<string, string> = {
      'START_WORKING_SESSION': 'Iniciando jornada laboral',
      'END_WORKING_SESSION': 'Finalizando jornada laboral',
      'RECORD_GPS_LOCATION': 'Enviando ubicación GPS',
      'BATCH_GPS_LOCATIONS': 'Enviando ubicaciones GPS',
      'START_PDV_VISIT': 'Registrando inicio de visita',
      'END_PDV_VISIT': 'Registrando fin de visita',
      'UPLOAD_VISIT_PHOTO': 'Subiendo foto de evidencia',
    };
    
    return actionNames[syncProgress.current.type] || syncProgress.current.type;
  };

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <BlurView intensity={90} tint="dark" style={styles.modalContainer}>
          <LinearGradient
            colors={['rgba(59, 130, 246, 0.1)', 'rgba(16, 185, 129, 0.1)']}
            style={styles.content}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Ionicons 
                  name={isSyncing ? "sync" : "checkmark-circle"} 
                  size={24} 
                  color={isSyncing ? "#3b82f6" : "#10b981"}
                />
                <Text style={styles.title}>
                  {isSyncing ? 'Sincronizando' : 'Sincronización'}
                </Text>
              </View>
              
              {onClose && !isSyncing && (
                <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color="#64748b" />
                </TouchableOpacity>
              )}
            </View>

            {/* Progress Bar */}
            {isSyncing && (
              <View style={styles.progressSection}>
                <View style={styles.progressBar}>
                  <LinearGradient
                    colors={['#3b82f6', '#10b981']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.progressFill,
                      { width: getProgressPercentage() + '%' }
                    ]}
                  />
                </View>
                
                <View style={styles.progressInfo}>
                                  <Text style={styles.progressText}>
                  {getProgressPercentage()}% completado
                </Text>
                                  <Text style={styles.progressCount}>
                  {syncProgress.processed} de {syncProgress.total}
                </Text>
                </View>
              </View>
            )}

            {/* Status */}
            <View style={styles.statusSection}>
              <Text style={styles.statusText}>
                {getStatusText()}
              </Text>
              
              {isSyncing && getCurrentActionText() && (
                <Text style={styles.currentActionText}>
                  {getCurrentActionText()}
                </Text>
              )}
            </View>

            {/* Details */}
            {showDetails && (
              <View style={styles.detailsSection}>
                <Text style={styles.detailsTitle}>Detalles de Cola</Text>
                
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{queueStats.pending || 0}</Text>
                    <Text style={styles.statLabel}>Pendientes</Text>
                  </View>
                  
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{queueStats.failed || 0}</Text>
                    <Text style={styles.statLabel}>Fallidas</Text>
                  </View>
                  
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{queueStats.total || 0}</Text>
                    <Text style={styles.statLabel}>Total</Text>
                  </View>
                </View>

                {/* Distribución por prioridad */}
                {queueStats.byPriority && (
                  <View style={styles.prioritySection}>
                    <Text style={styles.priorityTitle}>Por Prioridad:</Text>
                    <View style={styles.priorityRow}>
                      <View style={[styles.priorityItem, styles.highPriority]}>
                        <Text style={styles.priorityNumber}>{queueStats.byPriority.high || 0}</Text>
                        <Text style={styles.priorityLabel}>Alta</Text>
                      </View>
                      <View style={[styles.priorityItem, styles.mediumPriority]}>
                        <Text style={styles.priorityNumber}>{queueStats.byPriority.medium || 0}</Text>
                        <Text style={styles.priorityLabel}>Media</Text>
                      </View>
                      <View style={[styles.priorityItem, styles.lowPriority]}>
                        <Text style={styles.priorityNumber}>{queueStats.byPriority.low || 0}</Text>
                        <Text style={styles.priorityLabel}>Baja</Text>
                      </View>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Last sync result */}
            {!isSyncing && lastSyncResult && (
              <View style={styles.resultSection}>
                <Text style={styles.resultTitle}>Último Resultado</Text>
                <View style={styles.resultStats}>
                  <Text style={styles.resultText}>
                    ✅ Procesadas: {lastSyncResult.processed}
                  </Text>
                  {lastSyncResult.failed > 0 && (
                    <Text style={styles.resultText}>
                      ❌ Fallidas: {lastSyncResult.failed}
                    </Text>
                  )}
                  <Text style={styles.resultText}>
                    ⏱️ Duración: {Math.round(lastSyncResult.duration / 1000)}s
                  </Text>
                </View>
              </View>
            )}
          </LinearGradient>
        </BlurView>
      </View>
    </Modal>
  );
}

export default SyncProgress;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    overflow: 'hidden',
  },
  content: {
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginLeft: 12,
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  progressSection: {
    marginBottom: 20,
  },
  progressBar: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 14,
    color: 'white',
    fontWeight: '600',
  },
  progressCount: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  statusSection: {
    marginBottom: 20,
  },
  statusText: {
    fontSize: 16,
    color: 'white',
    textAlign: 'center',
    fontWeight: '500',
  },
  currentActionText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  detailsSection: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 12,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3b82f6',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
  },
  prioritySection: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
    paddingTop: 12,
  },
  priorityTitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 8,
  },
  priorityRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  priorityItem: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  highPriority: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  mediumPriority: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
  },
  lowPriority: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
  },
  priorityNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  priorityLabel: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  resultSection: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 12,
    padding: 16,
  },
  resultTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 8,
    textAlign: 'center',
  },
  resultStats: {
    alignItems: 'center',
  },
  resultText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
  },
});
