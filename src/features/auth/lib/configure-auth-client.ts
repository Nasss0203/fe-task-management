"use client";

import { configureApiClientAuth } from "@/shared/api/api-client";
import { configurePublicApiClientAuth } from "@/shared/api/public-api-client";
import { setRealtimeAccessToken } from "@/shared/realtime";
import {
  AUTH_TOKEN_CHANGED_EVENT,
  getStoredAccessToken,
  setStoredAccessToken,
} from "./auth-storage";
import { authSessionLifecycle } from "../model/auth-session";

let isConfigured = false;

export const configureAuthClient = () => {
  if (isConfigured) {
    return;
  }

  configureApiClientAuth({
    getAccessToken: getStoredAccessToken,
    setAccessToken: setStoredAccessToken,
    clearAuth: authSessionLifecycle.clear,
  });
  configurePublicApiClientAuth({
    getAccessToken: getStoredAccessToken,
  });

  if (typeof window !== "undefined") {
    window.addEventListener(AUTH_TOKEN_CHANGED_EVENT, (event) => {
      setRealtimeAccessToken((event as CustomEvent<string | null>).detail);
    });
  }

  isConfigured = true;
};
