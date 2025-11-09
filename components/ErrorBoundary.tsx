import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: any;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('🚨 ErrorBoundary capturó un error:', error);
    console.error('📋 Error Info:', errorInfo);
    
    this.setState({
      error,
      errorInfo,
    });

    // También mostrar en alert para debugging
    Alert.alert(
      'Error Detectado',
      `Error: ${error.message}\n\nStack: ${error.stack?.substring(0, 200)}...`,
      [
        { text: 'OK', onPress: () => console.log('Error alert closed') },
        { text: 'Ver Detalles', onPress: () => this.setState({ hasError: true }) }
      ]
    );
  }

  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleCopyError = async () => {
    const { error, errorInfo } = this.state;
    const errorMessage = error?.message ?? 'Error desconocido';
    const stack = error?.stack ?? 'Sin stack disponible';
    const extraInfo = errorInfo ? JSON.stringify(errorInfo, null, 2) : 'Sin información adicional';

    const content = [
      '--- Error Detectado ---',
      `Mensaje: ${errorMessage}`,
      '',
      '--- Stack ---',
      stack,
      '',
      '--- Info Extra ---',
      extraInfo,
    ].join('\n');

    try {
      await Clipboard.setStringAsync(content);
      Alert.alert('Copiado', 'Detalles del error copiados al portapapeles.');
    } catch (copyError) {
      console.error('❌ No se pudo copiar el error:', copyError);
      Alert.alert('Error', 'No se pudo copiar el error. Intenta nuevamente.');
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Modal
            visible={true}
            transparent={false}
            animationType="slide"
          >
            <View style={styles.modalContainer}>
              <View style={styles.header}>
                <Ionicons name="warning" size={32} color="#ef4444" />
                <Text style={styles.title}>Error Detectado</Text>
              </View>

              <ScrollView style={styles.content}>
                <View style={styles.errorSection}>
                  <Text style={styles.sectionTitle}>Mensaje de Error:</Text>
                  <Text style={styles.errorText}>
                    {this.state.error?.message || 'Error desconocido'}
                  </Text>
                </View>

                {this.state.error?.stack && (
                  <View style={styles.errorSection}>
                    <Text style={styles.sectionTitle}>Stack Trace:</Text>
                    <Text style={styles.stackText}>
                      {this.state.error.stack}
                    </Text>
                  </View>
                )}

                {this.state.errorInfo && (
                  <View style={styles.errorSection}>
                    <Text style={styles.sectionTitle}>Error Info:</Text>
                    <Text style={styles.stackText}>
                      {JSON.stringify(this.state.errorInfo, null, 2)}
                    </Text>
                  </View>
                )}
              </ScrollView>

              <View style={styles.footer}>
                <TouchableOpacity
                  style={styles.button}
                  onPress={this.resetError}
                >
                  <Text style={styles.buttonText}>Reintentar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.button, styles.secondaryButton]}
                  onPress={this.handleCopyError}
                >
                  <Text style={styles.buttonText}>Copiar error</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#ef4444',
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  errorSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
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
  stackText: {
    fontSize: 12,
    color: '#374151',
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
    fontFamily: 'monospace',
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  button: {
    backgroundColor: '#3b82f6',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryButton: {
    marginTop: 12,
    backgroundColor: '#1f2937',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ErrorBoundary;
