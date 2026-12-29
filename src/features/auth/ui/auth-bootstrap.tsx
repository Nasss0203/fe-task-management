"use client";

import { usePathname, useSelectedLayoutSegments } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import {
  authSessionLifecycle,
  useAuthSessionSnapshot,
} from "../model/auth-session";
import { ConnectionErrorScreen } from "./connection-error-screen";

const GOOGLE_CALLBACK_PATH = "/callback";
const SERVER_RENDERED_ROUTES = [
  "(landing)/(home)",
  "(landing)/features",
  "(landing)/pricing",
  "(landing)/publish",
  "(landing)/ai",
  "(landing)/contact",
];

const requiresSession = ([routeGroup, section]: string[]) =>
  routeGroup === "(creator)" ||
  (routeGroup === "(dashboard)" && section !== "share");

export function AuthBootstrap({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const segments = useSelectedLayoutSegments();
  const session = useAuthSessionSnapshot();
  const isGoogleCallback = pathname === GOOGLE_CALLBACK_PATH;
  const isServerRenderedRoute = SERVER_RENDERED_ROUTES.includes(
    segments.join("/"),
  );

  useEffect(() => {
    if (isGoogleCallback) {
      return;
    }

    void authSessionLifecycle.bootstrap().catch(() => {
      authSessionLifecycle.clear();
    });
  }, [isGoogleCallback]);

  if (
    !isGoogleCallback &&
    !isServerRenderedRoute &&
    !session.isBootstrapped
  ) {
    return null;
  }

  if (session.hasConnectionError && requiresSession(segments)) {
    return <ConnectionErrorScreen />;
  }

  return children;
}
