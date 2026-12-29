import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { isPublicSiteHostname } from "@/shared/lib/public-site-host";
import { getRealtimeSocketId } from "@/shared/realtime";

const baseURL = process.env.NEXT_PUBLIC_API_URL;

if (!baseURL) {
  throw new Error("NEXT_PUBLIC_API_URL is not defined");
}

const instance = axios.create({
  baseURL,
  timeout: 10000,
  withCredentials: true,
});

const refreshClient = axios.create({
  baseURL,
  timeout: 10000,
  withCredentials: true,
  adapter: "fetch",
  fetchOptions: { keepalive: true },
  headers: { "User-Agent": false },
});

type RetryRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

type ApiClientAuthAdapter = {
  getAccessToken: () => string | null;
  setAccessToken: (token: string) => void;
  clearAuth: () => Promise<void> | void;
};

let authAdapter: ApiClientAuthAdapter = {
  getAccessToken: () => null,
  setAccessToken: () => {},
  clearAuth: () => {},
};

export const configureApiClientAuth = (adapter: ApiClientAuthAdapter) => {
  authAdapter = adapter;
};

export const shouldRedirectToSignIn = (hostname: string, pathname: string) =>
  pathname !== "/sign-in" && !isPublicSiteHostname(hostname);

const RETURN_AFTER_SIGN_IN_PREFIXES = ["/invite/", "/join/", "/settings/", "/share/"];

export const getSignInHref = (pathname: string, search: string) =>
  RETURN_AFTER_SIGN_IN_PREFIXES.some((prefix) => pathname.startsWith(prefix))
    ? `/sign-in?next=${encodeURIComponent(`${pathname}${search}`)}`
    : "/sign-in";

const redirectToSignIn = () => {
  if (typeof window === "undefined") return;
  if (
    !shouldRedirectToSignIn(
      window.location.hostname,
      window.location.pathname,
    )
  ) {
    return;
  }

  window.location.assign(
    getSignInHref(window.location.pathname, window.location.search),
  );
};

const REFRESH_RETRY_DELAYS_MS = [1_000, 3_000];

const isRetryableRefreshError = ({ code, response }: AxiosError) =>
  response ? response.status >= 500 : code === "ERR_NETWORK";

const requestAccessToken = async () => {
  const response = await refreshClient.post<{
    data?: { access_token?: string };
  }>("/auth/refresh", {});
  const accessToken = response.data.data?.access_token;
  if (!accessToken) {
    throw new Error("No access token returned from refresh");
  }

  return accessToken;
};

const requestAccessTokenWithRetries = async () => {
  for (const delay of REFRESH_RETRY_DELAYS_MS) {
    try {
      return await requestAccessToken();
    } catch (error) {
      if (!isRetryableRefreshError(error as AxiosError)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  return requestAccessToken();
};

let refreshPromise: Promise<string> | null = null;

export const refreshAccessToken = (): Promise<string> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = requestAccessTokenWithRetries().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
};

instance.interceptors.request.use(
  (config) => {
    const token = authAdapter.getAccessToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const socketId = getRealtimeSocketId();

    if (socketId) {
      config.headers["X-Socket-Id"] = socketId;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

instance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url ?? "";
    const isAuthRefreshRequest = requestUrl.includes("/auth/refresh");
    const isAuthLogoutRequest = requestUrl.includes("/auth/logout");

    // If it's not a 401, or it's already a retry, or it's a refresh/logout request, reject normally
    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthRefreshRequest ||
      isAuthLogoutRequest
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const accessToken = await refreshAccessToken();
      authAdapter.setAccessToken(accessToken);
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;

      return instance(originalRequest) as Promise<AxiosResponse>;
    } catch (refreshError) {
      if ((refreshError as AxiosError).response?.status === 401) {
        await authAdapter.clearAuth();
        redirectToSignIn();
      }
      return Promise.reject(refreshError);
    }
  },
);

export default instance;
