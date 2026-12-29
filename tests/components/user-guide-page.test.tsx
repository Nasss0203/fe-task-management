import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import DashboardGuidePage from "@/app/(dashboard)/dashboard/guide/page";
import DashboardGuideTopicPage from "@/app/(dashboard)/dashboard/guide/[topicId]/page";
import { useGuideTourRequest } from "@/features/user-guide";
import { UserGuidePage, UserGuideTopicPage } from "@/widgets/user-guide";
import viMessages from "../../messages/vi.json";

const mocks = vi.hoisted(() => ({
	workspaces: vi.fn(),
	access: vi.fn(),
	notFound: vi.fn(() => {
		throw new Error("NOT_FOUND");
	}),
}));

vi.mock("next/navigation", () => ({
	notFound: mocks.notFound,
	usePathname: () => "/dashboard/guide",
}));
vi.mock("@/features/auth", () => ({
	useUser: () => ({ user: { id: "user-1", lastActiveWorkspaceId: "B" } }),
}));
vi.mock("@/entities/workspace/model/workspace.queries", () => ({
	useWorkspaces: mocks.workspaces,
	useWorkspaceAccess: mocks.access,
}));

function setAccess(membership_type: "MEMBER" | "GUEST", permissions: string[]) {
	mocks.access.mockReturnValue({
		isPending: false,
		data: { membership_type, permissions },
	});
}

const showMe = () => screen.queryByRole("button", { name: "Show me" });

describe("user guide pages", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		useGuideTourRequest.setState({ tourId: null });
		mocks.workspaces.mockReturnValue({
			isPending: false,
			data: [{ id: "A" }, { id: "B" }],
		});
		setAccess("MEMBER", ["workspace.member.add"]);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("returns not found while the guide is turned off", async () => {
		const params = Promise.resolve({ topicId: "favorites" });
		vi.stubEnv("NEXT_PUBLIC_USER_GUIDE_ENABLED", "");
		expect(() => DashboardGuidePage()).toThrow("NOT_FOUND");
		await expect(DashboardGuideTopicPage({ params })).rejects.toThrow("NOT_FOUND");

		vi.stubEnv("NEXT_PUBLIC_USER_GUIDE_ENABLED", "true");
		expect(() => DashboardGuidePage()).not.toThrow();
		await expect(DashboardGuideTopicPage({ params })).resolves.toBeTruthy();
	});

	it("lists 6 groups with 21 topic links and filters by title", () => {
		render(<UserGuidePage />);
		expect(mocks.access).toHaveBeenCalledWith("B");
		expect(screen.getAllByRole("region")).toHaveLength(6);
		expect(screen.getAllByRole("link")).toHaveLength(21);

		const search = screen.getByRole("textbox", { name: "Search topics..." });
		fireEvent.change(search, { target: { value: "SHARE" } });
		expect(screen.getAllByRole("link")).toHaveLength(1);
		expect(screen.getByRole("link", { name: /Share a page/ })).toHaveAttribute(
			"href",
			"/dashboard/guide/sharePage",
		);

		fireEvent.change(search, { target: { value: "zzz" } });
		expect(screen.getByText("No topics match.")).toBeInTheDocument();
	});

	it("shows only the steps for a topic without a tour", () => {
		render(<UserGuideTopicPage topicId='favorites' />);
		expect(
			screen.getByRole("heading", { name: "Add a page to Favorites" }),
		).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.queryByText(/Google Gemini/)).toBeNull();
		expect(showMe()).toBeNull();
		expect(screen.getByRole("link", { name: "Back to topics" })).toHaveAttribute(
			"href",
			"/dashboard/guide",
		);
	});

	it("tells the reader what goes to Google Gemini and links the privacy policy", () => {
		render(<UserGuideTopicPage topicId='askAi' />);
		expect(
			screen.getByText(/are sent to Google Gemini.*may use this data/),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
			"href",
			"/privacy",
		);
	});

	it("requests the tour of the topic", () => {
		render(<UserGuideTopicPage topicId='sharePage' />);
		fireEvent.click(screen.getByRole("button", { name: "Show me" }));
		expect(useGuideTourRequest.getState().tourId).toBe("sharePage");
	});

	it("hides only the invite tour without the invite permission", () => {
		setAccess("MEMBER", []);
		const { unmount } = render(<UserGuideTopicPage topicId='inviteWorkspace' />);
		expect(showMe()).toBeNull();
		unmount();
		render(<UserGuideTopicPage topicId='teamspace' />);
		expect(showMe()).toBeInTheDocument();
	});

	it("waits for access, then shows not found to a guest", () => {
		mocks.access.mockReturnValue({ isPending: true, data: undefined });
		const { rerender } = render(<UserGuidePage />);
		expect(screen.getByRole("status")).toBeInTheDocument();
		expect(screen.queryAllByRole("link")).toHaveLength(0);
		expect(mocks.notFound).not.toHaveBeenCalled();

		setAccess("GUEST", []);
		vi.spyOn(console, "error").mockImplementation(() => {});
		expect(() => rerender(<UserGuidePage />)).toThrow("NOT_FOUND");
	});

	it("still shows the steps when access cannot be loaded", () => {
		mocks.access.mockReturnValue({ isPending: false, data: undefined });
		render(<UserGuideTopicPage topicId='sharePage' />);
		expect(screen.getAllByRole("listitem")).toHaveLength(4);
		expect(showMe()).toBeNull();
	});

	it("shows Vietnamese text", () => {
		const { container } = render(
			<NextIntlClientProvider locale='vi' messages={viMessages}>
				<UserGuidePage />
			</NextIntlClientProvider>,
		);
		expect(
			screen.getByRole("heading", { name: "Hướng dẫn" }),
		).toBeInTheDocument();
		expect(container.textContent).not.toContain("userGuide.");
	});
});
