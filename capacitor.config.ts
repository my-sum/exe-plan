import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dailycost.app',
  appName: '日耗',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F6F6F3',
    adjustMarginsForEdgeToEdge: 'auto',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_dailycost',
      iconColor: '#18181B',
    },
    StatusBar: {
      overlaysWebView: true,
    },
  },
};

export default config;
