import axios, { type AxiosRequestConfig } from "axios";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const SESSION_COOKIE_KEY = "bujila_session_cookie";

function resolveApiBase(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // On a physical device via Expo Go / dev-client, hostUri is e.g. "10.139.139.115:8081"
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host) return `http://${host}:3000`;
  }

  return Platform.OS === "android"
    ? "http://10.0.2.2:3000"
    : "http://localhost:3000";
}

export const API_BASE = resolveApiBase();

let sessionCookie: string | null = null;
let cookieLoaded = false;

export function setSessionCookie(cookie: string | null) {
  sessionCookie = cookie;
  cookieLoaded = true;
  if (Platform.OS !== "web") {
    if (cookie) {
      void SecureStore.setItemAsync(SESSION_COOKIE_KEY, cookie).catch(() => {});
    } else {
      void SecureStore.deleteItemAsync(SESSION_COOKIE_KEY).catch(() => {});
    }
  }
}

export async function ensureSessionCookie(): Promise<string | null> {
  if (!cookieLoaded && Platform.OS !== "web") {
    cookieLoaded = true;
    try {
      sessionCookie = await SecureStore.getItemAsync(SESSION_COOKIE_KEY);
    } catch {
      sessionCookie = null;
    }
  }
  return sessionCookie;
}

export const getSessionCookieHeader = ensureSessionCookie;

export const apiClient = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 45000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(async (config) => {
  const cookie = await ensureSessionCookie();
  if (cookie) {
    config.headers.Cookie = cookie;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const setCookieHeader = response.headers["set-cookie"];
    const rawCookie = Array.isArray(setCookieHeader)
      ? setCookieHeader[0]
      : setCookieHeader;
    if (typeof rawCookie === "string" && rawCookie.length > 0) {
      const tokenPair = rawCookie.split(";")[0];
      if (tokenPair) {
        setSessionCookie(tokenPair);
      }
    }
    return response;
  },
  (error) => {
    if (axios.isAxiosError(error)) {
      const serverMsg = (error.response?.data as { error?: string } | undefined)
        ?.error;
      const status = error.response?.status;
      return Promise.reject(
        new Error(serverMsg ?? (status ? `HTTP ${status}` : error.message)),
      );
    }
    return Promise.reject(error);
  },
);

export async function mobileFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<T> {
  const config: AxiosRequestConfig = {
    url: path,
    method: (options.method ?? "GET") as AxiosRequestConfig["method"],
    headers: options.headers,
    data: options.body ? JSON.parse(options.body) : undefined,
  };
  const res = await apiClient.request<T>(config);
  return res.data;
}

export async function signInEmail(email: string, password: string) {
  const { data } = await apiClient.post<{
    user: { id: string; email: string; name: string };
  }>("/api/auth/sign-in/email", { email, password });
  return data;
}

export async function signUpEmail(
  name: string,
  email: string,
  password: string,
) {
  const { data } = await apiClient.post<{
    user: { id: string; email: string; name: string };
  }>("/api/auth/sign-up/email", { name, email, password });
  return data;
}

export async function signOutSession() {
  try {
    await apiClient.post("/api/auth/sign-out", {});
  } finally {
    setSessionCookie(null);
  }
}

export async function sendPhoneOtp(phoneNumber: string) {
  const { data } = await apiClient.post("/api/auth/phone-number/send-otp", {
    phoneNumber,
  });
  return data;
}

export async function verifyPhoneOtp(phoneNumber: string, code: string) {
  const { data } = await apiClient.post<{ user: { id: string; name: string } }>(
    "/api/auth/phone-number/verify",
    { phoneNumber, code },
  );
  return data;
}
