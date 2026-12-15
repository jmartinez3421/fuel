import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jordi.dietapp',
  appName: 'Fuel',
  webDir: 'dist',
  plugins: {
    Keyboard: {
      // la vista se redimensiona al abrir el teclado: los botones fijos quedan visibles
      resize: 'native',
      resizeOnFullScreen: true,
    },
    StatusBar: {
      overlaysWebView: true,
    },
    LocalNotifications: {
      // aviso semanal: icono de la hoja-llama en monocromo y el verde de la app
      smallIcon: 'ic_launcher_monochrome',
      iconColor: '#0E7A5F',
    },
  },
  ios: {
    contentInset: 'never',
  },
};

export default config;
