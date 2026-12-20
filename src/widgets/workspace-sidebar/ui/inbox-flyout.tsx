"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

const KEEP_OPEN_TARGETS = [
	"[data-slot='sidebar-container']",
	"[data-radix-popper-content-wrapper]",
	"[role='dialog']",
	"[role='alertdialog']",
	"[data-sonner-toaster]",
].join(", ");

const LAYER_ABOVE_INBOX = "[role='menu'], [role='dialog'], [role='alertdialog']";

const CLOSE_ANIMATION_MS = 160;

export type InboxCloseReason = "escape" | "outside";

interface InboxFlyoutProps {
	open: boolean;
	onClose: (reason: InboxCloseReason) => void;
	children: ReactNode;
}

export function InboxFlyout({ open, onClose, children }: InboxFlyoutProps) {
	const t = useTranslations("inbox");

	const panelRef = useRef<HTMLElement>(null);
	const [mounted, setMounted] = useState(open);

	if (open && !mounted) {
		setMounted(true);
	}

	useEffect(() => {
		if (open || !mounted) return;
		const timer = window.setTimeout(() => setMounted(false), CLOSE_ANIMATION_MS);
		return () => window.clearTimeout(timer);
	}, [open, mounted]);

	useEffect(() => {
		if (!open) return;

		panelRef.current?.focus({ preventScroll: true });

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented) return;
			if (document.querySelector(LAYER_ABOVE_INBOX)) return;
			onClose("escape");
		};

		const handlePointerDown = (event: PointerEvent) => {
			const target = event.target;
			if (!(target instanceof Element) || !target.isConnected) return;
			if (target.closest(KEEP_OPEN_TARGETS)) return;
			onClose("outside");
		};

		document.addEventListener("keydown", handleKeyDown);
		document.addEventListener("pointerdown", handlePointerDown);

		return () => {
			document.removeEventListener("keydown", handleKeyDown);
			document.removeEventListener("pointerdown", handlePointerDown);
		};
	}, [open, onClose]);

	if (!mounted) return null;

	return (
		<aside
			ref={panelRef}
			tabIndex={-1}
			aria-label={t("title")}
			data-inbox-flyout=''
			data-state={open ? "open" : "closed"}
			className={cn(
				"absolute left-full top-0 z-20 flex h-full w-[380px] flex-col border-r bg-background text-foreground shadow-elevated outline-none",
				"data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-left-4 data-[state=open]:duration-200",
				"data-[state=closed]:pointer-events-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:fill-mode-forwards data-[state=closed]:slide-out-to-left-4 data-[state=closed]:duration-150",
				"motion-reduce:animate-none motion-reduce:data-[state=closed]:hidden",
			)}
		>
			{children}
		</aside>
	);
}
