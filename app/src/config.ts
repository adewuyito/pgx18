export const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL ?? 'http://localhost:3000';
const APP_SECRET = process.env.EXPO_PUBLIC_APP_SECRET;

/** Headers for calls to our own server (the optional shared secret, until real auth exists). */
export function authHeaders(): Record<string, string> {
  return APP_SECRET ? { 'x-app-secret': APP_SECRET } : {};
}
