import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	GUIDE_GROUPS,
	GUIDE_TOPICS,
} from "@/features/user-guide/model/guide-topics";
import {
	GUIDE_TOURS,
	type GuideTour,
	type GuideTourId,
} from "@/features/user-guide/model/guide-tours";
import {
	startGuideTour,
	type GuideTourLabels,
} from "@/features/user-guide/model/start-guide-tour";
import en from "../../messages/en.json";
import viMessages from "../../messages/vi.json";

const labels: GuideTourLabels = {
	next: "Next",
	previous: "Back",
	done: "Done",
	close: "Close",
	progress: "{{current}}/{{total}}",
	step: (key) => ({ title: `title-${key}`, description: `text-${key}` }),
};

const popoverTitle = () =>
	document.querySelector(".driver-popover-title")?.textContent;

const pressNext = () =>
	document
		.querySelector<HTMLButtonElement>(".driver-popover-next-btn")
		?.click();

function addTargets(names: string[]) {
	for (const name of names) {
		const button = document.createElement("button");
		button.dataset.tour = name;
		document.body.append(button);
	}
}

describe("guide topics", () => {
	it("has 21 unique topics and 4 tours", () => {
		expect(GUIDE_TOPICS).toHaveLength(21);
		expect(new Set(GUIDE_TOPICS.map((topic) => topic.id)).size).toBe(21);

		const tourIds = GUIDE_TOPICS.flatMap((topic) =>
			"tourId" in topic ? [topic.tourId] : [],
		);
		expect([...tourIds].sort()).toEqual(Object.keys(GUIDE_TOURS).sort());
		expect(tourIds).toHaveLength(4);
	});

	it.each([
		["en", en],
		["vi", viMessages],
	])("has every text in %s", (_locale, messages) => {
		const { topics, groups, tours } = messages.userGuide;
		expect(Object.keys(topics).sort()).toEqual(
			GUIDE_TOPICS.map((topic) => topic.id).sort(),
		);
		expect(Object.keys(groups)).toEqual([...GUIDE_GROUPS]);

		for (const topic of GUIDE_TOPICS) {
			const text = topics[topic.id];
			expect(text.title).toBeTruthy();
			expect("notice" in text).toBe("hasNotice" in topic);
			expect(Object.keys(text.steps)).toEqual(
				Array.from({ length: topic.stepCount }, (_, i) => `step${i + 1}`),
			);
		}

		for (const id of Object.keys(GUIDE_TOURS) as GuideTourId[]) {
			const tour: GuideTour = GUIDE_TOURS[id];
			const steps: Record<string, { title: string; instruction?: string }> = tours[id].steps;
			expect("waiting" in tours[id]).toBe(tour.area === "page");
			expect(tours[id].missing).toBeTruthy();
			expect(Object.keys(steps)).toEqual(tour.steps.map((step) => step.key));
			for (const step of tour.steps) {
				expect(Boolean(steps[step.key].instruction)).toBe(
					step.kind === "press",
				);
			}
		}
	});
});

describe("startGuideTour", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
	});

	afterEach(() => {
		document
			.querySelector<HTMLButtonElement>(".driver-popover-close-btn")
			?.click();
		document.body.replaceChildren();
		vi.useRealTimers();
	});

	it("does not start when the first element is not on the page", () => {
		addTargets(["database-filter"]);

		expect(startGuideTour("databaseViews", labels)).toBe("missing-element");
		expect(document.querySelector(".driver-popover")).toBeNull();
		expect(document.body.classList.contains("driver-active")).toBe(false);
	});

	it("walks through the steps and ends on the last one", async () => {
		addTargets([
			"database-views",
			"database-add-view",
			"database-filter",
			"database-sort",
		]);

		expect(startGuideTour("databaseViews", labels)).toBe("started");
		for (const key of ["views", "add", "filter", "sort"]) {
			await vi.waitFor(() => expect(popoverTitle()).toBe(`title-${key}`));
			await vi.advanceTimersByTimeAsync(1000);
			pressNext();
		}
		await vi.waitFor(() =>
			expect(document.querySelector(".driver-popover")).toBeNull(),
		);
	});

	it("keeps the current step when a middle element never appears", async () => {
		addTargets(["database-views", "database-filter", "database-sort"]);

		startGuideTour("databaseViews", labels);
		await vi.waitFor(() => expect(popoverTitle()).toBe("title-views"));
		await vi.advanceTimersByTimeAsync(1000);
		pressNext();
		await vi.advanceTimersByTimeAsync(6000);

		expect(popoverTitle()).toBe("title-views");
	});
});
