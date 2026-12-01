import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import * as supabase from '@supabase/supabase-js';

const appId = 'io.github.alexisandresherreraelrey.neuroplay';
const callbackUrl = `${appId}://auth/callback`;

declare global {
  interface Window {
    __NP_NATIVE_AUTH_URL?: string;
    npGetAuthRedirectUrl?: () => string;
    supabase?: typeof supabase;
  }
}

// La versión nativa se empaqueta en el binario. Así no depende del CDN para
// inicializar sesiones cuando el dispositivo está sin conexión.
window.supabase = supabase;

function publishAuthUrl(url: string) {
  if (!url.startsWith(callbackUrl)) return;
  window.__NP_NATIVE_AUTH_URL = url;
  window.dispatchEvent(new CustomEvent('np:native-auth-url', { detail: { url } }));
}

if (Capacitor.isNativePlatform()) {
  window.npGetAuthRedirectUrl = () => callbackUrl;
  void App.addListener('appUrlOpen', ({ url }) => publishAuthUrl(url));
  void App.getLaunchUrl().then((launch) => {
    if (launch?.url) publishAuthUrl(launch.url);
  });
} else {
  window.npGetAuthRedirectUrl = () => `${window.location.origin}${window.location.pathname}`;
}
