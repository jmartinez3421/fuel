import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.jordi.dietapp',
  appName: 'Diet App',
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
  },
  ios: {
    contentInset: 'never',
  },
};

export default config;
