"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { sendBlockDraft, useRealtimeRoom } from "@/shared/realtime";

export const PAGE_BLOCK_DRAFT = "page.block-draft";
export const DRAFT_SEND_INTERVAL_MS = 150;
export const AUTOSAVE_IDLE_MS = 1500;
export const DRAFT_AUTHOR_VISIBLE_MS = 3000;

type LiveBlock = {
	id: string;
	page_id: string;
	row_id?: string | null;
};

type DraftPayload = {
	blockId?: unknown;
	rowId?: unknown;
	text?: unknown;
	user?: { username?: unknown };
};

const hasFocus = (ref: RefObject<HTMLElement | null>) =>
	ref.current !== null && ref.current === document.activeElement;

const liveFields = new WeakSet<Element>();

export const isLiveBlockField = (element: Element | null) =>
	element !== null && liveFields.has(element);

interface UseLiveBlockTextOptions {
	block: LiveBlock;
	enabled: boolean;
	stored: string;
	serverStored: string;
	elementRef: RefObject<HTMLElement | null>;
	apply: (stored: string) => void;
	save: () => void;
}

export function useLiveBlockText({
	block,
	enabled,
	stored,
	serverStored,
	elementRef,
	apply,
	save,
}: UseLiveBlockTextOptions) {
	const [author, setAuthor] = useState<string | null>(null);
	const rowId = block.row_id ?? null;
	const storedRef = useRef(stored);
	const syncedRef = useRef(serverStored);
	const serverRef = useRef(serverStored);
	const serverPendingRef = useRef(false);
	const callbacksRef = useRef({ apply, save });
	const draftTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
	const lastSentAtRef = useRef(0);
	const idleTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
	const authorTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => {
		callbacksRef.current = { apply, save };
	});

	const applyRemote = (text: string) => {
		syncedRef.current = text;
		storedRef.current = text;
		callbacksRef.current.apply(text);
	};

	const flushSave = () => {
		clearTimeout(idleTimerRef.current);
		if (storedRef.current === syncedRef.current) return;
		syncedRef.current = storedRef.current;
		callbacksRef.current.save();
	};

	useEffect(() => {
		serverRef.current = serverStored;
		if (hasFocus(elementRef)) {
			serverPendingRef.current = true;
			return;
		}
		serverPendingRef.current = false;
		if (serverStored !== storedRef.current) applyRemote(serverStored);
		else syncedRef.current = serverStored;
	}, [serverStored, elementRef]);

	useEffect(() => {
		storedRef.current = stored;
		if (!enabled || !hasFocus(elementRef) || stored === syncedRef.current) return;

		if (!draftTimerRef.current) {
			const wait = Math.max(
				0,
				DRAFT_SEND_INTERVAL_MS - (Date.now() - lastSentAtRef.current),
			);
			draftTimerRef.current = setTimeout(() => {
				draftTimerRef.current = undefined;
				lastSentAtRef.current = Date.now();
				sendBlockDraft({
					pageId: block.page_id,
					blockId: block.id,
					rowId,
					text: storedRef.current,
				});
			}, wait);
		}

		clearTimeout(idleTimerRef.current);
		idleTimerRef.current = setTimeout(flushSave, AUTOSAVE_IDLE_MS);
	}, [stored, enabled, block.id, block.page_id, rowId, elementRef]);

	useEffect(() => {
		const element = elementRef.current;
		if (!element) return;
		liveFields.add(element);
		return () => {
			liveFields.delete(element);
		};
	}, [elementRef]);

	useEffect(
		() => () => {
			clearTimeout(draftTimerRef.current);
			clearTimeout(idleTimerRef.current);
			clearTimeout(authorTimerRef.current);
		},
		[],
	);

	useRealtimeRoom(enabled ? `page:${block.page_id}` : null, (event) => {
		if (event.type !== PAGE_BLOCK_DRAFT) return;

		const payload = event.payload as DraftPayload;
		if (
			payload.blockId !== block.id ||
			(payload.rowId ?? null) !== rowId ||
			typeof payload.text !== "string"
		) {
			return;
		}

		if (!hasFocus(elementRef)) applyRemote(payload.text);

		const username = payload.user?.username;
		setAuthor(typeof username === "string" ? username : null);
		clearTimeout(authorTimerRef.current);
		authorTimerRef.current = setTimeout(
			() => setAuthor(null),
			DRAFT_AUTHOR_VISIBLE_MS,
		);
	});

	const onBlur = () => {
		if (storedRef.current !== syncedRef.current) {
			flushSave();
			return;
		}

		clearTimeout(idleTimerRef.current);
		if (serverPendingRef.current) {
			serverPendingRef.current = false;
			if (serverRef.current !== storedRef.current) {
				applyRemote(serverRef.current);
			}
		}
	};

	return { author, onBlur };
}
