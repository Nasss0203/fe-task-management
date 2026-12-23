"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { activityKeys } from "@/entities/activity/model/activity.keys";
import { REALTIME_RESYNC, useRealtimeRoom } from "@/shared/realtime";

import { pageBlockKeys } from "./page-block.queries";
import { isLiveBlockField } from "./use-live-block-text";

export const PAGE_BLOCKS_CHANGED = "page.blocks-changed";

export const PAGE_BLOCK_EDITOR_ATTRIBUTE = "data-page-block-editor";

const EDITING_SELECTOR = [
	`[${PAGE_BLOCK_EDITOR_ATTRIBUTE}]`,
	"[data-radix-popper-content-wrapper]",
	"[role='dialog']",
	"[role='menu']",
].join(", ");

const MUTATION_RETRY_MS = 300;

function isEditingBlocks() {
	const active = document.activeElement;
	return Boolean(active?.closest(EDITING_SELECTOR)) && !isLiveBlockField(active);
}

export function usePageBlocksRealtime(pageId?: string, rowId?: string) {
	const queryClient = useQueryClient();
	const requestRefreshRef = useRef<() => void>(() => undefined);

	useEffect(() => {
		if (!pageId) return;

		let pending = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		const flush = () => {
			clearTimeout(timer);
			if (!pending || isEditingBlocks()) return;
			if (queryClient.isMutating() > 0) {
				timer = setTimeout(flush, MUTATION_RETRY_MS);
				return;
			}

			pending = false;
			void queryClient.invalidateQueries({
				queryKey: rowId
					? pageBlockKeys.byRow(rowId)
					: pageBlockKeys.byPage(pageId),
			});
			void queryClient.invalidateQueries({
				queryKey: [...pageBlockKeys.all, "detail"],
			});
		};

		const onFocusOut = () => {
			clearTimeout(timer);
			timer = setTimeout(flush, 0);
		};

		requestRefreshRef.current = () => {
			pending = true;
			flush();
		};
		document.addEventListener("focusout", onFocusOut);

		return () => {
			document.removeEventListener("focusout", onFocusOut);
			clearTimeout(timer);
			requestRefreshRef.current = () => undefined;
		};
	}, [pageId, rowId, queryClient]);

	useRealtimeRoom(pageId ? `page:${pageId}` : null, (event) => {
		if (event.type === REALTIME_RESYNC) {
			requestRefreshRef.current();
			return;
		}

		if (
			event.type !== PAGE_BLOCKS_CHANGED ||
			(event.payload.rowId ?? null) !== (rowId ?? null)
		) {
			return;
		}

		if (pageId && !rowId) {
			void queryClient.invalidateQueries({
				queryKey: activityKeys.page(pageId),
			});
		}

		requestRefreshRef.current();
	}, () => {
		if (!pageId) return;

		void queryClient.invalidateQueries({
			queryKey: rowId
				? pageBlockKeys.byRow(rowId)
				: pageBlockKeys.byPage(pageId),
			refetchType: "none",
		});
	});
}
