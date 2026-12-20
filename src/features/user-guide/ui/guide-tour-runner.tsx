"use client";

import "driver.js/dist/driver.css";
import "./guide-tour.css";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";

import { GUIDE_TOURS } from "../model/guide-tours";
import { isGuideTourAvailable, startGuideTour } from "../model/start-guide-tour";
import { useGuideTourRequest } from "../model/use-guide-tour-request";

const TOAST_ID = "guide-tour";
const TARGET_WAIT_MS = 5000;
const TARGET_CHECK_MS = 100;

interface GuideTourRunnerProps {
	isMobile: boolean;
	setOpen: (open: boolean) => void;
	setOpenMobile: (open: boolean) => void;
}

export function GuideTourRunner({
	isMobile,
	setOpen,
	setOpenMobile,
}: GuideTourRunnerProps) {
	const t = useTranslations("userGuide");
	const pathname = usePathname();
	const tourId = useGuideTourRequest((state) => state.tourId);
	const clear = useGuideTourRequest((state) => state.clear);

	useEffect(() => {
		if (!tourId) return;

		const openSidebar = () => (isMobile ? setOpenMobile(true) : setOpen(true));

		if (GUIDE_TOURS[tourId].area === "sidebar") {
			openSidebar();
		} else if (isContentRoute(pathname)) {
			setOpenMobile(false);
		} else {
			if (pathname.startsWith("/dashboard/guide")) openSidebar();
			toast.info(t(`tours.${tourId}.waiting` as never), {
				id: TOAST_ID,
				duration: Infinity,
				closeButton: false,
				className: "pointer-events-auto",
				cancel: { label: t("tour.cancel"), onClick: clear },
				onDismiss: clear,
			});
			return;
		}

		const deadline = Date.now() + TARGET_WAIT_MS;
		const timer = setInterval(() => {
			const available = isGuideTourAvailable(tourId);
			if (!available && Date.now() < deadline) return;

			clearInterval(timer);
			clear();
			toast.dismiss(TOAST_ID);

			if (!available) {
				toast.info(t(`tours.${tourId}.missing`));
				return;
			}

			startGuideTour(tourId, {
				next: t("tour.next"),
				previous: t("tour.previous"),
				done: t("tour.done"),
				close: t("tour.close"),
				progress: t("tour.progress"),
				step: (key) => t.raw(`tours.${tourId}.steps.${key}` as never),
			});
		}, TARGET_CHECK_MS);

		return () => clearInterval(timer);
	}, [tourId, pathname, isMobile, setOpen, setOpenMobile, clear, t]);

	return null;
}

function isContentRoute(pathname: string) {
	return pathname.startsWith("/page/") || pathname.startsWith("/database/");
}
