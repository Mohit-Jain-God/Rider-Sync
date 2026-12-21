import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = '8082';
const API_PATH = '/api/v1';

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function getExpoHost(): string | null {
  const constantsAny = Constants as any;
  const hostUri =
    Constants.expoConfig?.hostUri ||
    constantsAny.expoGoConfig?.debuggerHost ||
    constantsAny.manifest2?.extra?.expoGo?.debuggerHost ||
    constantsAny.manifest?.debuggerHost ||
    constantsAny.manifest?.hostUri;

  if (!hostUri) return null;

  const withoutScheme = hostUri.replace(/^exp(s)?:\/\//, '');
  const withoutPath = withoutScheme.split('/')[0];
  const host = withoutPath.split(':')[0]?.trim();
  return host || null;
}

function unique(values: Array<string | null | undefined>): string[] {
  return Array.from(
    new Set(values.filter((value): value is string => Boolean(value)))
  );
}

function buildApiBaseUrlFromHost(host: string): string {
  return `http://${host}:${API_PORT}${API_PATH}`;
}

function deriveSockJsUrl(apiBaseUrl: string): string {
  const normalized = trimTrailingSlash(apiBaseUrl);
  const httpProtocolAdjusted = normalized.startsWith('wss:')
    ? normalized.replace('wss:', 'https:')
    : normalized.startsWith('ws:')
      ? normalized.replace('ws:', 'http:')
      : normalized;

  return httpProtocolAdjusted.replace(/\/api\/v\d+$/, '/ws');
}

function deriveBrokerWsUrl(sockJsUrl: string): string {
  const normalized = trimTrailingSlash(sockJsUrl);
  if (normalized.startsWith('https:')) {
    return normalized.replace('https:', 'wss:');
  }
  if (normalized.startsWith('http:')) {
    return normalized.replace('http:', 'ws:');
  }
  return normalized.replace(/\/api\/v\d+$/, '/ws');
}

export function getApiBaseUrl(): string {
  return getApiBaseUrlCandidates()[0];
}

export function getApiBaseUrlCandidates(): string[] {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (!__DEV__) {
    if (!envUrl || !envUrl.startsWith('https://')) {
      throw new Error('A HTTPS API URL is required in release builds');
    }
    return [trimTrailingSlash(envUrl)];
  }
  if (envUrl) return [trimTrailingSlash(envUrl)];
  const host = getExpoHost();

  const candidates = [
    host ? buildApiBaseUrlFromHost(host) : null,
    Platform.OS === 'android' && __DEV__ ? `http://10.0.2.2:${API_PORT}${API_PATH}` : null,
    `http://127.0.0.1:${API_PORT}${API_PATH}`,
  ];

  return unique(candidates.map(url => url ? trimTrailingSlash(url) : null));
}

export function getSockJsUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_WS_URL?.trim();
  if (!__DEV__) {
    if (envUrl && !/^(wss|https):\/\//.test(envUrl)) throw new Error('Secure WebSocket URL required');
    return deriveSockJsUrl(envUrl ? envUrl.replace(/^wss:/, 'https:') : getApiBaseUrl());
  }
  if (envUrl) {
    if (envUrl.startsWith('ws://')) return envUrl.replace('ws://', 'http://');
    if (envUrl.startsWith('wss://')) return envUrl.replace('wss://', 'https://');
    return trimTrailingSlash(envUrl);
  }

  const host = getExpoHost();
  if (host) {
    return `http://${host}:${API_PORT}/ws`;
  }

  return deriveSockJsUrl(getApiBaseUrl());
}

export function getBrokerWsUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_WS_URL?.trim();
  if (!__DEV__) {
    if (envUrl && !/^(wss|https):\/\//.test(envUrl)) throw new Error('Secure WebSocket URL required');
    return deriveBrokerWsUrl(deriveSockJsUrl(envUrl ? envUrl.replace(/^wss:/, 'https:') : getApiBaseUrl()));
  }
  if (envUrl) {
    if (envUrl.startsWith('http://')) return envUrl.replace('http://', 'ws://');
    if (envUrl.startsWith('https://')) return envUrl.replace('https://', 'wss://');
    return trimTrailingSlash(envUrl);
  }

  const host = getExpoHost();
  if (host) {
    return `ws://${host}:${API_PORT}/ws`;
  }

  return deriveBrokerWsUrl(getSockJsUrl());
}
