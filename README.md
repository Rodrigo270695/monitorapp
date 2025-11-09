# 📱 MonitorApp - Aplicación Móvil

Aplicación móvil para el sistema de monitoreo de vendedores MovilMacga.

## 🚨 INSTALACIÓN RÁPIDA

### **Si tienes problemas con la instalación:**
```powershell
.\clean-install.ps1
```

### **Para iniciar la aplicación:**
```powershell
.\start.ps1
```

## 📋 Configuración Manual

### **1. Limpiar e Instalar**
```bash
# Limpiar instalación anterior
rm -rf node_modules package-lock.json .expo

# Instalar dependencias
npm install --legacy-peer-deps
```

### **2. Iniciar Backend Laravel**
```bash
# En directorio ../movilmacga
php artisan serve --host=0.0.0.0 --port=8000
```

### **3. Iniciar App Móvil**
```bash
npx expo start
```

## 🔐 Credenciales de Prueba

```
Usuario: admin
Contraseña: password123
IP Backend: 192.168.1.50:8000
```

## ✅ Funcionalidades Implementadas (Fase 1)

- [x] **Login/Logout** con Laravel Sanctum
- [x] **Dashboard** con estadísticas en tiempo real
- [x] **Navegación** por tabs (Dashboard, Circuitos, Visitas, Perfil)
- [x] **Circuitos asignados** desde la API
- [x] **Jornadas laborales** (iniciar/finalizar)
- [x] **Manejo de sesiones** y tokens seguros
- [x] **UI elegante** similar al diseño web

## 🔄 Próximamente (Fase 2)

- [ ] GPS tracking automático
- [ ] Cámara para evidencias
- [ ] Check-in/out en PDVs con geofences
- [ ] Mapas interactivos
- [ ] Sincronización offline

## 🛠️ Tecnologías

- **Expo** - Plataforma de desarrollo
- **React Native** - Framework móvil
- **TypeScript** - Tipado estático
- **React Query** - Manejo de datos
- **Axios** - Cliente HTTP
- **Expo Router** - Navegación
- **Linear Gradient** - Efectos visuales

## 📁 Estructura

```
monitorapp/
├── app/                    # Pantallas y rutas
│   ├── (auth)/            # Login
│   └── (tabs)/            # Dashboard, Circuitos, Visitas, Perfil
├── services/              # API Service (conexión Laravel)
├── constants/             # Configuración (IP, endpoints)
├── components/            # Componentes UI reutilizables
└── assets/               # Imágenes y recursos
```

## 🐛 Solución de Problemas

### **Error de plugins expo-location:**
```bash
.\clean-install.ps1
```

### **Error de conexión API:**
1. Verificar que Laravel esté corriendo: `http://192.168.1.50:8000`
2. Verificar IP en `constants/Config.ts`
3. Verificar misma red WiFi

### **Error de caché Metro:**
```bash
npx expo start --clear
```

### **Error de dependencias:**
```bash
npm install --legacy-peer-deps --force
```

## 📱 Cómo Usar la App

### **1. Login**
- Abrir app en dispositivo/emulador
- Ingresar credenciales: admin / password123
- Automáticamente conecta con Laravel

### **2. Dashboard**
- Ver resumen del día
- Iniciar/finalizar jornada laboral
- Ver estadísticas en tiempo real
- Navegar a otras secciones

### **3. Circuitos**
- Ver circuitos asignados al usuario
- Información de rutas y PDVs
- Prioridades y notas

### **4. Perfil**
- Información del usuario
- Cerrar sesión

## 🔧 Configuración Avanzada

### **Cambiar IP del Backend:**
Editar `constants/Config.ts`:
```typescript
export const API_CONFIG = {
  BASE_URL: 'http://TU_IP:8000',
  API_URL: 'http://TU_IP:8000/api',
}
```

### **Modo Desarrollo:**
```bash
# Con logs detallados
npx expo start --clear --verbose
```

### **Build para Producción:**
```bash
npx expo build:android
npx expo build:ios
```

## 📞 Soporte

Si tienes problemas:
1. Revisar `SOLUCION-INSTALACION.md`
2. Verificar logs en la consola
3. Verificar conectividad de red
4. Verificar que Laravel esté corriendo

---

**Desarrollado para MovilMacga** 🛰️  
**Estado: Fase 1 Completada** ✅