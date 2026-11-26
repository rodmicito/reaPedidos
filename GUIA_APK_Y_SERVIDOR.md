# 📱 PedidosYa - Fullstack & Guía APK Android

Este proyecto cuenta con arquitectura completa:
1. **Frontend React + TypeScript + Tailwind CSS**
2. **Servidor Backend Express + WebSockets en tiempo real** (en `/server`)
3. **Proyecto Nativo Android listo para generar APK** (en `/android`) con **Capacitor**

---

## 🚀 1. Iniciar el Servidor Backend (API + WebSockets)
```bash
cd server
npm install
npm start
```
- **REST API:** `http://localhost:4000/api`
  - `GET /api/categories`
  - `GET /api/restaurants`
  - `GET /api/products`
  - `POST /api/orders` (Crea orden y activa el flujo en tiempo real)
- **WebSockets:** `ws://localhost:4000` (emite eventos en vivo de estado del repartidor y cocina).

---

## 💻 2. Iniciar el Frontend Web
```bash
npm run dev -- --port 5190
```
Abre en tu navegador: [http://localhost:5190](http://localhost:5190)

---

## 📲 3. Cómo Compilar la APK de Android

El proyecto Android ya está completamente configurado y sincronizado en la carpeta `android/`.

### Opción A (Recomendada con Android Studio):
1. Instala [Android Studio](https://developer.android.com/studio).
2. Abre Android Studio y selecciona **Open an Existing Project**.
3. Selecciona la carpeta:
   `c:\Users\ERICK\Downloads\reaPedidos\android`
4. En el menú superior de Android Studio, haz clic en:
   **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
5. La APK generada aparecerá en:
   `android/app/build/outputs/apk/debug/app-debug.apk` para instalarla directamente en cualquier celular Android.

### Opción B (Línea de comandos si tienes JDK 17 o 21 instalado):
```bash
cd android
./gradlew assembleDebug
```

---

## 🔄 4. Actualizar cambios del Frontend en la APK
Cada vez que hagas cambios visuales en el código de React:
```bash
npm run build
npx cap sync android
```
Esto copiará automáticamente los archivos compilados a la APK.
