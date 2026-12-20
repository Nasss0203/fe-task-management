import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import { GuideTourRunner, useGuideTourRequest } from "@/features/user-guide";

const nav = vi.hoisted(() => ({ pathname: "/dashboard/guide/sharePage" }));

vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("sonner", () => ({
	toast: { info: vi.fn(), dismiss: vi.fn() },
}));

const setOpen = vi.fn();
const setOpenMobile = vi.fn();

const runner = (isMobile = false) => (
	<GuideTourRunner
		isMobile={isMobile}
		setOpen={setOpen}
		setOpenMobile={setOpenMobile}
	/>
);

function addTarget(name: string) {
	const target = document.createElement("button");
	target.dataset.tour = name;
	document.body.append(target);
}

const popover = () => document.querySelector(".driver-popover");
const pendingTour = () => useGuideTourRequest.getState().tourId;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("GuideTourRunner", () => {
	beforeEach(() => {
		vi.useFakeTimers({
			toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
		});
		vi.clearAllMocks();
		nav.pathname = "/dashboard/guide/sharePage";
		useGuideTourRequest.setState({ tourId: "sharePage" });
	});

	afterEach(() => {
		document
			.querySelector<HTMLButtonElement>(".driver-popover-close-btn")
			?.click();
		document.querySelectorAll("[data-tour]").forEach((item) => item.remove());
		vi.useRealTimers();
	});

	it("waits on the guide page and starts once a page shows the target", async () => {
		const { rerender } = render(runner());
		expect(toast.info).toHaveBeenCalledWith(
			"Open the page you want to share. The tour starts there.",
			expect.objectContaining({ duration: Infinity }),
		);
		await wait(10_000);
		expect(pendingTour()).toBe("sharePage");

		nav.pathname = "/page/1";
		rerender(runner());
		await wait(2_000);
		expect(popover()).toBeNull();
		addTarget("page-share");
		await wait(1_000);

		expect(popover()).not.toBeNull();
		expect(pendingTour()).toBeNull();
		expect(toast.dismiss).toHaveBeenCalledWith("guide-tour");
	});

	it("drops the tour when the opened page has no target", async () => {
		nav.pathname = "/page/1";
		const { rerender } = render(runner());
		await wait(5_500);
		expect(toast.info).toHaveBeenCalledExactlyOnceWith(
			"You cannot share this page. Go back to Guide and try another page.",
		);
		expect(pendingTour()).toBeNull();

		nav.pathname = "/page/2";
		rerender(runner());
		addTarget("page-share");
		await wait(6_000);
		expect(popover()).toBeNull();
	});

	it("does not start after the user cancels", async () => {
		const { rerender } = render(runner());
		const options = vi.mocked(toast.info).mock.calls[0][1] as unknown as {
			cancel: { onClick: () => void };
		};
		act(() => options.cancel.onClick());

		nav.pathname = "/page/1";
		rerender(runner());
		addTarget("page-share");
		await wait(6_000);
		expect(popover()).toBeNull();
	});

	it.each([
		[true, setOpenMobile],
		[false, setOpen],
	])("opens the sidebar for a sidebar tour (mobile: %s)", async (isMobile, open) => {
		useGuideTourRequest.setState({ tourId: "inviteWorkspace" });
		render(runner(isMobile));
		expect(open).toHaveBeenCalledWith(true);
		addTarget("workspace-menu");
		await wait(1_000);
		expect(popover()).not.toBeNull();
		expect(screen.getByText("Workspace menu")).toBeInTheDocument();
	});
});
