import Constants from 'expo-constants';

/**
 * Rät die Backend-Adresse: Expo Go kennt die IP des PCs, auf dem "npx expo start" laeuft.
 * Laeuft dort auch Docker (Port 8080), stimmt die Adresse ohne weitere Einstellung.
 */
export function guessDefaultServer() {
  try {
    const host =
      (Constants.expoConfig && Constants.expoConfig.hostUri) ||
      (Constants.expoGoConfig && Constants.expoGoConfig.debuggerHost) ||
      '';
    const ip = String(host).split(':')[0];
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
      return `http://${ip}:8080`;
    }
  } catch (e) {
    // ignorieren, Fallback unten
  }
  return 'http://192.168.0.10:8080';
}
