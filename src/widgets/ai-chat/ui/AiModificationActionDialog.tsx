"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { getAiGeneration } from "@/entities/ai-assistant/api/ai-assistant.api";
import { getAiAccessIdentity } from "@/entities/ai-assistant/model/ai-assistant.access";
import type { AiModificationOperation } from "@/entities/ai-assistant/model/ai-assistant.types";
import { usePage } from "@/entities/page/model/page.queries";
import { assertModificationDraftTarget } from "../model/ai-modification-action";
import { getAiChatErrorMessage } from "../model/ai-chat-error";
import { formatPlanCounts } from "../model/ai-plan-counts";
import { Button } from "@/shared/ui/button";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/shared/ui/alert-dialog";

interface Action {
  kind: "apply" | "discard";
  generationId: string;
  pageId: string;
}

export function AiModificationActionDialog({ action, workspaceId, currentPageId, shareToken, pending, onClose, onConfirm, onAccessError }: {
  action: Action | null;
  workspaceId: string | null;
  currentPageId?: string;
  shareToken?: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onAccessError?: (error: unknown, generationId: string) => void;
}) {
  const t = useTranslations("aiChat");
  const accessId = getAiAccessIdentity(shareToken);
  const [state, setState] = useState<{ id: string; accessId?: string; workspaceId: string | null; pageId?: string; kind: Action["kind"]; target: string; summary: string; operations: AiModificationOperation[]; deletes: number; nestedDeletes: number } | null>(null);
  const [error, setError] = useState<{ cause: unknown } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!action) { setState(null); setError(null); setLoading(false); return; }
    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setState(null);
    void (async () => {
      try {
        const generation = await getAiGeneration(action.generationId, controller.signal, ...(shareToken ? [shareToken] as const : [] as const));
        assertModificationDraftTarget(generation, action.pageId, workspaceId, currentPageId, action.kind === "discard");
        const plan = generation.output_data;
        const operations = plan.operations;
        if (!cancelled) setState({
          id: generation.id,
          accessId, workspaceId, pageId: currentPageId, kind: action.kind, target: action.pageId,
          summary: plan.summary,
          operations,
          deletes: operations.filter((operation) => operation.type === "DELETE_BLOCK").length,
          nestedDeletes: operations.reduce((sum, operation) => sum + (operation.type === "DELETE_BLOCK" ? operation.childCount : 0), 0),
        });
      } catch (cause) {
        if (!cancelled) onAccessError?.(cause, action.generationId);
        if (!cancelled) setError({ cause });
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [action, workspaceId, currentPageId, onAccessError, shareToken, accessId]);

  // Users recognise Pages by title; a share-token view cannot read the Page directly.
  const targetPage = usePage(action?.pageId, !shareToken);
  const targetPageName = targetPage.data?.id === action?.pageId && targetPage.data?.title?.trim()
    ? targetPage.data.title
    : targetPage.isPending && !shareToken ? t("dialog.loading") : t("dialog.untitled");

  const visibleState = action && state?.id === action.generationId && state.accessId === accessId &&
    state.workspaceId === workspaceId && state.pageId === currentPageId && state.kind === action.kind && state.target === action.pageId ? state : null;

  return (
    <AlertDialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <AlertDialogContent className="sm:max-w-[460px] rounded-[12px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-[16px] font-semibold">{action?.kind === "apply" ? t("dialog.applyTitle") : t("dialog.discardTitle")}</AlertDialogTitle>
          <AlertDialogDescription className="text-[13px] leading-5">
            {action?.kind === "apply" ? t("dialog.applyDescription") : t("dialog.discardDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {action && <div className="space-y-2 rounded-[8px] border border-border bg-muted/20 p-3.5 text-[13px]">
          <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
            <span>{t("dialog.target")}</span>
            <Link href={`/page/${action.pageId}`} className="break-all font-medium text-foreground underline underline-offset-2 hover:text-primary">{targetPageName}</Link>
          </div>
          {loading && <p role="status" className="flex items-center gap-2 text-[12.5px] text-muted-foreground"><Loader2 className="size-3.5 animate-spin text-[#5e6ad2]" />{t("dialog.verifying")}</p>}
          {error && <p role="alert" className="text-[12.5px] text-destructive">{getAiChatErrorMessage(t, error.cause, t("dialog.verifyFailed"))}</p>}
          {visibleState && <>
            <p className="whitespace-pre-wrap text-foreground">{visibleState.summary}</p>
            <p className="text-[12.5px] text-muted-foreground">{formatPlanCounts(t, visibleState.operations)}</p>
            {visibleState.deletes > 0 && <p role="alert" className="text-[12.5px] text-destructive">
              {t("dialog.deleteWarning", { count: visibleState.deletes, nested: visibleState.nestedDeletes })}
            </p>}
          </>}
          {pending && <p role="status" className="text-[12.5px] text-muted-foreground">{t("dialog.processing")}</p>}
        </div>}
        <AlertDialogFooter>
          <Button variant="outline" size="sm" disabled={pending} onClick={onClose} className="h-8 rounded-[6px] text-[13px]">{t("dialog.cancel")}</Button>
          <Button variant={action?.kind === "discard" ? "destructive" : "default"} size="sm" disabled={!visibleState || loading || pending || Boolean(error)} onClick={onConfirm} className="h-8 rounded-[6px] text-[13px]">
            {action?.kind === "apply" ? t("dialog.confirmApply") : t("dialog.confirmDiscard")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
