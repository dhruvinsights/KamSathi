import Constants from 'expo-constants';

/**
 * Service URLs. Set EXPO_PUBLIC_OPS_URL / EXPO_PUBLIC_AGENT_URL for deployed services;
 * in development they default to the laptop running Metro, on the same Wi-Fi as the phone.
 */
const devHost = (Constants.expoConfig?.hostUri ?? '').split(':')[0] || '127.0.0.1';
const extra = (Constants.expoConfig?.extra ?? {}) as { opsUrl?: string; agentUrl?: string };

export const OPS_URL = (process.env.EXPO_PUBLIC_OPS_URL ?? extra.opsUrl ?? `http://${devHost}:8090`).replace(/\/$/, '');
export const AGENT_URL = (process.env.EXPO_PUBLIC_AGENT_URL ?? extra.agentUrl ?? `http://${devHost}:8080`).replace(/\/$/, '');
export const AGENT_WS_URL = AGENT_URL.replace(/^http/, 'ws');
