import React, { type PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { creatorApi } from "@/entities/creator";
import type { MyCreatorProfile, PublicCreatorProfile } from "@/entities/creator";
import { templateApi } from "@/entities/template/api/template.api";
import { CreatorProfilePage } from "@/widgets/creator-profile";
import { PublicCreatorPage } from "@/widgets/landing/templates";

vi.mock("next/navigation", () => ({
	usePathname: () => "/creators/nam-design",
	useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
	useSearchParams: () => new URLSearchParams(),
}));

const ACCOUNT_AVATAR = "https://images.test/account.png";

vi.mock("@/features/auth", () => ({
	useUser: () => ({
		user: { id: "u-1", avatarUrl: "https://images.test/account.png" },
	}),
}));

const emptyLinks = {
	website: null,
	x: null,
	github: null,
	linkedin: null,
	youtube: null,
	facebook: null,
};

const draft: MyCreatorProfile = {
	has_profile: false,
	handle: "nganhnam0203",
	display_name: null,
	headline: null,
	bio: null,
	avatar_url: null,
	cover_url: null,
	links: emptyLinks,
};

function renderWithClient(children: React.ReactNode) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: 0 } },
	});
	const Wrapper = ({ children: inner }: PropsWithChildren) => (
		<QueryClientProvider client={client}>{inner}</QueryClientProvider>
	);
	return render(children, { wrapper: Wrapper });
}

function takenHandleError() {
	return new AxiosError("Conflict", "ERR_BAD_REQUEST", undefined, undefined, {
		status: 409,
		statusText: "Conflict",
		data: { message: "This handle is already taken" },
		headers: {},
		config: { headers: new AxiosHeaders() },
	});
}

function imageTile(name: string) {
	return screen.getAllByRole("button", { name })[0];
}

function imageOfSize(megabytes: number) {
	const file = new File(["image"], "photo.png", { type: "image/png" });
	Object.defineProperty(file, "size", { value: megabytes * 1024 * 1024 });
	return file;
}

function fileInputs() {
	return document.querySelectorAll<HTMLInputElement>("input[type='file']");
}

afterEach(() => vi.restoreAllMocks());

describe("CreatorProfilePage", () => {
	it("creates the profile with a suggested handle and normalized fields", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(draft);
		const upsert = vi
			.spyOn(creatorApi, "upsertMine")
			.mockResolvedValue({ ...draft, has_profile: true, handle: "nam-design" });
		const user = userEvent.setup();

		renderWithClient(<CreatorProfilePage />);

		const handle = await screen.findByLabelText("Handle");
		expect(handle).toHaveValue("nganhnam0203");
		expect(
			screen.getByText("Create your profile first to upload images."),
		).toBeInTheDocument();

		await user.clear(handle);
		await user.type(handle, "Nam-Design");
		await user.type(screen.getByLabelText("Display name"), "  Nam ");
		await user.type(screen.getByLabelText("GitHub"), "https://github.com/nam");
		await user.click(screen.getByRole("button", { name: "Create profile" }));

		await waitFor(() =>
			expect(upsert).toHaveBeenCalledWith({
				handle: "nam-design",
				display_name: "Nam",
				headline: null,
				bio: null,
				...emptyLinks,
				github: "https://github.com/nam",
			}),
		);
	});

	it("blocks an invalid handle and shows a taken handle error", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue({
			...draft,
			has_profile: true,
			handle: "nam",
		});
		vi.spyOn(creatorApi, "upsertMine").mockRejectedValue(takenHandleError());
		const user = userEvent.setup();

		renderWithClient(<CreatorProfilePage />);

		const handle = await screen.findByLabelText("Handle");
		await user.clear(handle);
		await user.type(handle, "a");
		expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();

		await user.type(handle, "dmin");
		await user.click(screen.getByRole("button", { name: "Save changes" }));
		expect(await screen.findByText("This handle is already taken")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /View public profile/ })).toHaveAttribute(
			"href",
			"/creators/nam",
		);
	});

	it("keeps a single create button in the page header", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(draft);
		renderWithClient(<CreatorProfilePage />);

		const create = await screen.findByRole("button", { name: "Create profile" });
		expect(create.closest("header")).not.toBeNull();
		expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
	});

	it.each([0, 1])(
		"points to the create button when image tile %i is pressed without a profile",
		async (tile) => {
			vi.spyOn(creatorApi, "getMine").mockResolvedValue(draft);
			const upsert = vi.spyOn(creatorApi, "upsertMine");
			const uploadImage = vi.spyOn(creatorApi, "uploadImage");
			const user = userEvent.setup();
			renderWithClient(<CreatorProfilePage />);

			await user.type(await screen.findByLabelText("Display name"), "Nam");
			await user.click(
				screen.getAllByRole("button", {
					name: "Create your profile first to upload images.",
				})[tile],
			);

			expect(screen.getByRole("button", { name: "Create profile" })).toHaveFocus();
			expect(screen.getByRole("status")).toHaveTextContent(
				"Create your profile first to upload images.",
			);
			expect(screen.getByLabelText("Display name")).toHaveValue("Nam");
			expect(fileInputs()).toHaveLength(0);
			expect(upsert).not.toHaveBeenCalled();
			expect(uploadImage).not.toHaveBeenCalled();
		},
	);

	it("confirms the new profile in the header and unlocks the images", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(draft);
		vi.spyOn(creatorApi, "upsertMine").mockResolvedValue({ ...draft, has_profile: true });
		const user = userEvent.setup();
		renderWithClient(<CreatorProfilePage />);

		await user.click(await screen.findByRole("button", { name: "Create profile" }));

		const saved = await screen.findByText("Saved");
		expect(saved.closest("header")).not.toBeNull();
		expect(screen.queryByRole("button", { name: "Create profile" })).not.toBeInTheDocument();
		expect(imageTile("Upload cover image")).toBeEnabled();
	});

	it("still says saved after the handle changes", async () => {
		const profile = { ...draft, has_profile: true, handle: "nam" };
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(profile);
		vi.spyOn(creatorApi, "upsertMine").mockResolvedValue({ ...profile, handle: "nam-design" });
		const user = userEvent.setup();
		renderWithClient(<CreatorProfilePage />);

		await user.type(await screen.findByLabelText("Handle"), "-design");
		await user.click(screen.getByRole("button", { name: "Save changes" }));

		const saved = await screen.findByText("Saved");
		expect(saved.closest("form")).not.toBeNull();
		expect(screen.getByRole("link", { name: /View public profile/ })).toHaveAttribute(
			"href",
			"/creators/nam-design",
		);
	});

	it("shows why the profile was not created without leaving the header", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(draft);
		const upsert = vi
			.spyOn(creatorApi, "upsertMine")
			.mockRejectedValue(takenHandleError());
		const user = userEvent.setup();
		renderWithClient(<CreatorProfilePage />);

		const handle = await screen.findByLabelText("Handle");
		await user.clear(handle);
		await user.type(handle, "a");
		await user.click(screen.getByRole("button", { name: "Create profile" }));
		expect(handle).toHaveFocus();
		expect(handle).toBeInvalid();
		expect(upsert).not.toHaveBeenCalled();

		await user.type(handle, "dmin");
		await user.click(screen.getByRole("button", { name: "Create profile" }));
		const error = await screen.findByText("This handle is already taken");
		expect(error.closest("header")).not.toBeNull();
	});
});

describe("CreatorProfilePage images", () => {
	const COVER = "https://images.test/cover.png";
	const profile: MyCreatorProfile = {
		...draft,
		has_profile: true,
		avatar_url: "https://images.test/creator.png",
		cover_url: COVER,
	};

	beforeEach(() => {
		vi.spyOn(HTMLInputElement.prototype, "click");
	});

	it("opens the file picker from the tile and uploads the chosen image", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue({ ...profile, cover_url: null });
		const uploadImage = vi.spyOn(creatorApi, "uploadImage").mockResolvedValue(profile);
		const user = userEvent.setup();
		renderWithClient(<CreatorProfilePage />);

		await screen.findByText("No cover image");
		await user.click(imageTile("Upload cover image"));
		expect(HTMLInputElement.prototype.click).toHaveBeenCalledTimes(1);

		const file = imageOfSize(5);
		await user.upload(fileInputs()[1], file);
		expect(uploadImage).toHaveBeenCalledWith("cover", file);
		await waitFor(() =>
			expect(document.querySelector(`img[src='${COVER}']`)).toBeInTheDocument(),
		);
	});

	it("removes the image from the tile without opening the file picker", async () => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(profile);
		const removeImage = vi
			.spyOn(creatorApi, "removeImage")
			.mockResolvedValue({ ...profile, cover_url: null });
		const user = userEvent.setup();
		renderWithClient(<CreatorProfilePage />);

		await screen.findByLabelText("Handle");
		await user.click(imageTile("Remove cover image"));

		expect(removeImage).toHaveBeenCalledWith("cover");
		expect(HTMLInputElement.prototype.click).not.toHaveBeenCalled();
		expect(await screen.findByText("No cover image")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Remove cover image" }),
		).not.toBeInTheDocument();
	});

	it("offers to remove only an avatar that belongs to the creator profile", async () => {
		const getMine = vi
			.spyOn(creatorApi, "getMine")
			.mockResolvedValue({ ...profile, avatar_url: ACCOUNT_AVATAR });
		const { unmount } = renderWithClient(<CreatorProfilePage />);

		await screen.findByLabelText("Handle");
		expect(screen.queryByRole("button", { name: "Remove avatar" })).not.toBeInTheDocument();
		unmount();

		getMine.mockResolvedValue(profile);
		renderWithClient(<CreatorProfilePage />);
		await screen.findByLabelText("Handle");
		expect(screen.getAllByRole("button", { name: "Remove avatar" })).toHaveLength(2);
	});

	it.each([
		{ input: 0, megabytes: 2.1, message: "Avatar must be at most 2 MB." },
		{ input: 1, megabytes: 5.1, message: "Cover image must be at most 5 MB." },
	])("rejects an image that is too large: $message", async ({ input, megabytes, message }) => {
		vi.spyOn(creatorApi, "getMine").mockResolvedValue(profile);
		const uploadImage = vi.spyOn(creatorApi, "uploadImage");
		const user = userEvent.setup();
		renderWithClient(<CreatorProfilePage />);

		await screen.findByLabelText("Handle");
		await user.upload(fileInputs()[input], imageOfSize(megabytes));

		expect(await screen.findByText(message)).toBeInTheDocument();
		expect(uploadImage).not.toHaveBeenCalled();
	});
});

describe("PublicCreatorPage", () => {
	it("shows the creator, stats and only their templates", async () => {
		const creator: PublicCreatorProfile = {
			handle: "nam-design",
			display_name: "Nam",
			headline: "Templates for product teams",
			bio: null,
			avatar_url: null,
			cover_url: null,
			links: { ...emptyLinks, github: "https://github.com/nam" },
			stats: { template_count: 2, rating_average: 4.5, rating_count: 3, like_count: 9 },
			joined_at: "2026-09-01T00:00:00.000Z",
		};
		vi.spyOn(creatorApi, "getPublic").mockResolvedValue(creator);
		const list = vi
			.spyOn(templateApi, "listPublic")
			.mockResolvedValue({ items: [], nextCursor: null });

		renderWithClient(<PublicCreatorPage handle='nam-design' />);

		expect(await screen.findByRole("heading", { name: "Nam" })).toBeInTheDocument();
		expect(screen.getByText("@nam-design")).toBeInTheDocument();
		expect(screen.getByText("4.5 (3)")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
			"rel",
			"noopener noreferrer nofollow ugc",
		);
		await waitFor(() =>
			expect(list).toHaveBeenCalledWith(
				expect.objectContaining({ creator: "nam-design" }),
				expect.any(AbortSignal),
			),
		);

		expect(
			await screen.findByText("This creator has not published any templates yet."),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Top rated" }));
		expect(
			await screen.findByText("No template has been rated yet."),
		).toBeInTheDocument();
	});
});
