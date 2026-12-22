import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // The package name. Change it only before the first upload to the Play Console; after that it is fixed for ever.
  appId: 'com.halogencity.fightshift',
  appName: 'FIGHT SHIFT',
  webDir: 'dist',
  backgroundColor: '#0d0a18',
  android: { backgroundColor: '#0d0a18', allowMixedContent: false },
  plugins: { SystemBars: { hidden: true, insetsHandling: 'native', initialViewportFitValueHint: 'cover' } },
};
export default config;
