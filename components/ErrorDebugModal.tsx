import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
    Alert,
    Clipboard,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

interface ErrorDebugModalProps {
  visible: boolean;
  error: any;
  onClose: () => void;
  title?: string;
}

export function ErrorDebugModal({ 
  visible, 
  error, 
  onClose, 
  title = 'Error Debug Info' 
}: ErrorDebugModalProps) {
  if (!error) return null;

  const errorInfo = {
    message: error.message || 'Error desconocido',
    status: error.response?.status || 'Sin status',
    statusText: error.response?.statusText || 'Sin statusText',
    serverData: error.response?.data || 'Sin data del servidor',
    serverMessage: error.response?.data?.message || 'Sin mensaje del servidor',
    code: error.code || 'Sin código',
    stack: error.stack || 'Sin stack trace',
    request: error.request ? 'Request presente' : 'Sin request',
    config: error.config ? {
      url: error.config.url,
      method: error.config.method,
      headers: error.config.headers,
      data: error.config.data
    } : 'Sin config'
  };

  const technicalDetails = `
ERROR TÉCNICO COMPLETO:

📋 Error Principal:
${errorInfo.message}

🌐 Servidor:
- Status: ${errorInfo.status}
- Status Text: ${errorInfo.statusText}
- Mensaje: ${errorInfo.serverMessage}

📱 Cliente:
- Código: ${errorInfo.code}
- Request: ${errorInfo.request}

📊 Datos del Servidor:
${typeof errorInfo.serverData === 'object' ? JSON.stringify(errorInfo.serverData, null, 2) : errorInfo.serverData}

⚙️ Configuración:
${typeof errorInfo.config === 'object' ? JSON.stringify(errorInfo.config, null, 2) : errorInfo.config}

🔍 Stack Trace:
${errorInfo.stack}
  `.trim();

  const copyToClipboard = async () => {
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(technicalDetails);
      } else {
        await Clipboard.setString(technicalDetails);
      }
      
      Alert.alert('Copiado', 'Error copiado al portapapeles');
      console.log('📋 ERROR COPIADO AL PORTAPAPELES:');
      console.log('=====================================');
      console.log(technicalDetails);
      console.log('=====================================');
    } catch (err) {
      console.log('📋 INFORMACIÓN DE ERROR PARA COPIAR:');
      console.log('=====================================');
      console.log(technicalDetails);
      console.log('=====================================');
      Alert.alert('Info', 'Error mostrado en consola');
    }
  };

  if (!__DEV__) {
    // En producción, no mostrar el modal completo, solo un mensaje simple
    return (
      <Modal
        visible={visible}
        transparent={true}
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={styles.overlay}>
          <View style={styles.simpleModal}>
            <Text style={styles.simpleTitle}>Error</Text>
            <Text style={styles.simpleMessage}>
              {errorInfo.serverMessage || errorInfo.message}
            </Text>
            <TouchableOpacity style={styles.simpleButton} onPress={onClose}>
              <Text style={styles.simpleButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <Ionicons name="bug" size={24} color="#ef4444" />
              <Text style={styles.title}>{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={true}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📋 Error Principal</Text>
              <Text style={styles.errorText}>{errorInfo.message}</Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🌐 Información del Servidor</Text>
              <Text style={styles.infoText}>Status: {errorInfo.status}</Text>
              <Text style={styles.infoText}>Status Text: {errorInfo.statusText}</Text>
              <Text style={styles.infoText}>Mensaje: {errorInfo.serverMessage}</Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📱 Información del Cliente</Text>
              <Text style={styles.infoText}>Código: {errorInfo.code}</Text>
              <Text style={styles.infoText}>Request: {errorInfo.request}</Text>
            </View>

            {errorInfo.serverData && typeof errorInfo.serverData === 'object' && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>📊 Datos del Servidor</Text>
                <Text style={styles.codeText}>
                  {JSON.stringify(errorInfo.serverData, null, 2)}
                </Text>
              </View>
            )}

            {errorInfo.config && typeof errorInfo.config === 'object' && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>⚙️ Configuración</Text>
                <Text style={styles.codeText}>
                  {JSON.stringify(errorInfo.config, null, 2)}
                </Text>
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🔍 Stack Trace</Text>
              <Text style={styles.stackText}>{errorInfo.stack}</Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.copyButton} onPress={copyToClipboard}>
              <Ionicons name="copy" size={20} color="white" />
              <Text style={styles.copyButtonText}>Copiar Todo</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.okButton} onPress={onClose}>
              <Text style={styles.okButtonText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: 'white',
    borderRadius: 16,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 500,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    backgroundColor: '#f8fafc',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginLeft: 8,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
  },
  infoText: {
    fontSize: 14,
    color: '#374151',
    marginBottom: 4,
  },
  codeText: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#1f2937',
    backgroundColor: '#f3f4f6',
    padding: 12,
    borderRadius: 8,
    overflow: 'hidden',
  },
  stackText: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#6b7280',
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
  },
  footer: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    backgroundColor: '#f8fafc',
  },
  copyButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginRight: 8,
  },
  copyButtonText: {
    color: 'white',
    fontWeight: '600',
    marginLeft: 8,
  },
  okButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#6b7280',
  },
  okButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  // Estilos para modo producción
  simpleModal: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 280,
  },
  simpleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ef4444',
    marginBottom: 12,
  },
  simpleMessage: {
    fontSize: 16,
    color: '#374151',
    textAlign: 'center',
    marginBottom: 20,
  },
  simpleButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  simpleButtonText: {
    color: 'white',
    fontWeight: '600',
  },
});

export default ErrorDebugModal;
