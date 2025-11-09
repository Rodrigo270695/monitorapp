#!/usr/bin/env node

/**
 * Script para limpiar y reconstruir el proyecto después de corregir errores de Text
 */

const { execSync } = require('child_process');
const fs = require('fs');

console.log('🧹 Iniciando limpieza completa del proyecto...\n');

// Función para ejecutar comandos
function runCommand(command, description) {
  try {
    console.log(`📋 ${description}...`);
    execSync(command, { stdio: 'inherit' });
    console.log(`✅ ${description} completado\n`);
  } catch (error) {
    console.error(`❌ Error en ${description}:`, error.message);
    process.exit(1);
  }
}

// Función para eliminar directorio/archivo
function removeIfExists(path) {
  if (fs.existsSync(path)) {
    console.log(`🗑️  Eliminando ${path}...`);
    if (fs.lstatSync(path).isDirectory()) {
      fs.rmSync(path, { recursive: true, force: true });
    } else {
      fs.unlinkSync(path);
    }
    console.log(`✅ ${path} eliminado`);
  }
}

try {
  // 1. Limpiar caché de Metro
  console.log('🧹 PASO 1: Limpiando caché de Metro...');
  removeIfExists('.expo');
  removeIfExists('node_modules/.cache');
  console.log('✅ Caché de Metro limpiado\n');

  // 2. Limpiar build de Android
  console.log('🤖 PASO 2: Limpiando build de Android...');
  removeIfExists('android/app/build');
  removeIfExists('android/.gradle');
  console.log('✅ Build de Android limpiado\n');

  // 3. Limpiar dependencias
  console.log('📦 PASO 3: Limpiando dependencias...');
  removeIfExists('node_modules');
  removeIfExists('package-lock.json');
  console.log('✅ Dependencias limpiadas\n');

  // 4. Reinstalar dependencias
  console.log('📦 PASO 4: Reinstalando dependencias...');
  runCommand('npm install --legacy-peer-deps', 'Instalando dependencias');

  // 5. Limpiar caché de Expo
  console.log('📱 PASO 5: Limpiando caché de Expo...');
  runCommand('npx expo install --fix', 'Reparando dependencias de Expo');

  // 6. Verificar que no hay errores de sintaxis
  console.log('🔍 PASO 6: Verificando sintaxis...');
  runCommand('npx tsc --noEmit', 'Verificando TypeScript');

  // 7. Generar APK de desarrollo
  console.log('🔨 PASO 7: Generando APK de desarrollo...');
  console.log('⚠️  NOTA: Esto puede tomar varios minutos...\n');
  
  runCommand('npx expo run:android --variant debug', 'Generando APK de desarrollo');

  console.log('\n🎉 ¡Limpieza y reconstrucción completada exitosamente!');
  console.log('\n📋 Resumen de acciones realizadas:');
  console.log('   ✅ Caché de Metro limpiado');
  console.log('   ✅ Build de Android limpiado');
  console.log('   ✅ Dependencias reinstaladas');
  console.log('   ✅ Caché de Expo limpiado');
  console.log('   ✅ Sintaxis verificada');
  console.log('   ✅ APK de desarrollo generado');
  
  console.log('\n🚀 El error "Text strings must be rendered within a <Text> component" debería estar completamente solucionado.');
  console.log('\n💡 Si el problema persiste:');
  console.log('   1. Verifica que todos los strings estén dentro de componentes <Text>');
  console.log('   2. Revisa la consola para errores específicos');
  console.log('   3. Considera usar el modo de desarrollo para debugging');

} catch (error) {
  console.error('\n❌ Error durante la limpieza:', error.message);
  console.log('\n🔧 Solución manual:');
  console.log('   1. Elimina node_modules y package-lock.json');
  console.log('   2. Ejecuta: npm install --legacy-peer-deps');
  console.log('   3. Ejecuta: npx expo start --clear');
  console.log('   4. Genera el APK nuevamente');
  process.exit(1);
}


