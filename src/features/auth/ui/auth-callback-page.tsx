"use client";

import { useTranslations } from "next-intl";
import { authSessionLifecycle } from "../model/auth-session";
import { LayoutGrid } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { toast } from "sonner";

import { AuthCard } from "./auth-card";

function LoadingScreen({
  message,
}: {
  message?: string;
}) {
  const t = useTranslations("auth");
  return (
    <AuthCard className="text-center">
      <div className="flex flex-col items-center justify-center gap-3 py-6">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <LayoutGrid className="h-6 w-6" />
        </div>
        <div>
          <div className="text-[15px] font-bold tracking-tight text-foreground">
            {t("brand")}
          </div>
          <div className="text-xs text-muted-foreground">
            {t("tagline")}
          </div>
        </div>
        <div className="flex flex-col items-center gap-2.5 pt-2">
          <div className="size-7 animate-spin rounded-full border-[3px] border-ring/20 border-t-ring" />
          <p className="text-[13px] font-medium text-muted-foreground">
            {message ?? t("signingIn")}
          </p>
        </div>
      </div>
    </AuthCard>
  );
}

function AuthCallbackContent() {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current) {
      return;
    }
    hasStarted.current = true;

    const handleAuth = async () => {
      if (searchParams.has("error")) {
        authSessionLifecycle.clear();
        toast.error(t("googleFailed"));
        router.replace("/sign-in");
        return;
      }

      try {
        const isAuthenticated = await authSessionLifecycle.bootstrap();
        if (!isAuthenticated) {
          toast.error(t("googleFailed"));
          router.replace("/sign-in");
          return;
        }

        router.replace("/dashboard");
      } catch {
        authSessionLifecycle.clear();
        toast.error(t("googleFailed"));
        router.replace("/sign-in");
      }
    };

    void handleAuth();
  }, [searchParams, router, t]);

  return <LoadingScreen message={t("signingIn")} />;
}

export default function AuthCallbackPage() {
  const t = useTranslations("auth");
  return (
    <Suspense fallback={<LoadingScreen message={t("processing")} />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
