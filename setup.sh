#!/bin/bash
echo "🚀 Configurando MonitorApp..."

# Limpiar caché
echo "🧹 Limpiando caché..."
rm -rf node_modules
rm -f package-lock.json

# Instalar dependencias
echo "📦 Instalando dependencias..."
npm install --legacy-peer-deps

# Verificar que Expo esté disponible
echo "📱 Verificando Expo CLI..."
npx expo --version

echo "✅ ¡Configuración completada!"
echo ""
echo "Para iniciar la aplicación:"
echo "  npx expo start"
echo ""
echo "Para limpiar caché si hay problemas:"
echo "  npx expo start --clear"