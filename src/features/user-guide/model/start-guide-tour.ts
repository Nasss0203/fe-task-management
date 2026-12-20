import { driver, type DriveStep } from "driver.js";

import {
	GUIDE_TOURS,
	type GuideTour,
	type GuideTourId,
	type GuideTourStep,
} from "./guide-tours";

const RADIX_POPPER = "[data-radix-popper-content-wrapper]";
const ELEMENT_WAIT_MS = 4000;
const OPTIONAL_ELEMENT_WAIT_MS = 400;

export interface GuideTourLabels {
	next: string;
	previous: string;
	done: string;
	close: string;
	progress: string;
	step: (key: string) => {
		title: string;
		description: string;
		instruction?: string;
	};
}

export function isGuideTourAvailable(tourId: GuideTourId) {
	const [firstStep] = GUIDE_TOURS[tourId].steps;
	const target = document.querySelector(firstStep.selector);
	return target !== null && target.getBoundingClientRect().left >= 0;
}

function toDriveStep(
	step: GuideTourStep,
	area: GuideTour["area"],
	labels: GuideTourLabels,
): DriveStep {
	const { pressTarget } = step;
	const pressable = step.kind === "press" && step.whenRemoved !== "next";
	const hitsTarget = (event: Event) =>
		!pressTarget ||
		(event.target instanceof Element &&
			event.target.closest(pressTarget) !== null);

	return {
		element: step.selector,
		popover: {
			...labels.step(step.key),
			side: area === "sidebar" ? "right" : undefined,
			align: area === "sidebar" ? "start" : undefined,
		},
		waitForElement: step.optional ? OPTIONAL_ELEMENT_WAIT_MS : ELEMENT_WAIT_MS,
		waitForRemovedElement: OPTIONAL_ELEMENT_WAIT_MS,
		skipMissingElement: step.optional,
		allowedElements: RADIX_POPPER,
		disableActiveInteraction: step.kind === "info" && !pressTarget,
		advanceOn:
			pressable || pressTarget
				? {
						event: "click",
						when: (_element, _step, { event }) => hitsTarget(event),
					}
				: false,
		onInteraction: (_element, _step, { event, region }) =>
			region === "element" && !hitsTarget(event) ? false : undefined,
		onElementMissing:
			step.whenRemoved === undefined
				? "previousAction"
				: (_element, _step, { driver: tour, cause }) => {
						if (step.whenRemoved === "restart") {
							tour.moveTo(0);
							return;
						}
						if (cause === "timeout") return step.optional ? undefined : false;
						if (step.whenRemoved === "next") tour.moveNext();
						else tour.destroy();
					},
	};
}

export function startGuideTour(
	tourId: GuideTourId,
	labels: GuideTourLabels,
): "started" | "missing-element" {
	if (!isGuideTourAvailable(tourId)) return "missing-element";

	const tour: GuideTour = GUIDE_TOURS[tourId];
	const listeners = new AbortController();

	const activeTour = driver({
		steps: tour.steps.map((step) => toDriveStep(step, tour.area, labels)),
		overlayClickBehavior: "none",
		overlayOpacity: 0.45,
		stageRadius: 8,
		popoverClass: "guide-tour",
		showProgress: true,
		progressText: labels.progress,
		nextBtnText: labels.next,
		prevBtnText: labels.previous,
		doneBtnText: labels.done,
		closeBtnLabel: labels.close,
		onDestroyed: () => listeners.abort(),
	});

	window.addEventListener(
		"keydown",
		(event) => {
			if (event.key === "Escape") activeTour.destroy();
		},
		{ capture: true, signal: listeners.signal },
	);
	activeTour.drive();

	return "started";
}
