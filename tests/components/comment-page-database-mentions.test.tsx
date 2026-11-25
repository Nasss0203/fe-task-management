import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Comment } from "@/entities/comment/model/comment.types";
import { PageDiscussion } from "@/widgets/page-comments/ui/page-discussion";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/features/auth/model/use-user", () => ({ useUser: () => ({ user: { id: "me" } }) }));

const PLAN = "22222222-2222-4222-8222-222222222222";
const SECRET = "33333333-3333-4333-8333-333333333333";
const TASKS = "44444444-4444-4444-8444-444444444444";
const HIDDEN_DB = "55555555-5555-4555-8555-555555555555";

function comment(id: string, overrides: Partial<Comment> = {}): Comment {
	return {
		id,
		page_id: "page-1",
		target_type: "PAGE",
		target_id: "page-1",
		parent_comment_id: null,
		body: `Body ${id}`,
		author_id: "me",
		author: { id: "me", username: "Me", email: "me@x" },
		resolved_at: null,
		edited_at: null,
		created_at: new Date().toISOString(),
		updated_at: new Date().toISOString(),
		...overrides,
	};
}

let comments: Comment[];

beforeEach(() => {
	vi.resetAllMocks();
	comments = [];
	http.get.mockImplementation(async (url: string, config?: { params?: { q?: string; ids?: string } }) => {
		if (url === "/page/page-1/comments") return { data: { data: comments } };
		if (url === "/page/page-1/access") return { data: { data: { effectiveAccessLevel: "EDITOR" } } };
		if (url === "/page/page-1") {
			return { data: { data: { id: "page-1", workspace_id: "ws-1", title: "Here" } } };
		}
		if (url === "/page/page-1/mention-candidates") return { data: { data: [] } };
		if (url === "/page/workspace/ws-1/search") {
			const pages = [{ pageId: PLAN, title: "Roadmap", icon: "📌" }];
			const search = (config?.params?.q ?? "").toLowerCase();
			return { data: { data: pages.filter((p) => p.title.toLowerCase().startsWith(search)) } };
		}
		if (url === "/page/workspace/ws-1/databases") {
			return { data: { data: [{ id: TASKS, pageId: "page-2", name: "Release Tasks", deletedAt: null }] } };
		}
		if (url === "/page/workspace/ws-1/mention-titles") {
			const titles: Record<string, unknown> = { [PLAN]: { pageId: PLAN, title: "Roadmap", icon: "📌" } };
			const ids = (config?.params?.ids ?? "").split(",");
			return { data: { data: Object.fromEntries(ids.map((id) => [id, titles[id] ?? null])) } };
		}
		if (url === "/page/workspace/ws-1/database-mention-titles") {
			const names: Record<string, unknown> = {
				[TASKS]: { databaseId: TASKS, name: "Release Tasks", pageId: "page-2" },
			};
			const ids = (config?.params?.ids ?? "").split(",");
			return { data: { data: Object.fromEntries(ids.map((id) => [id, names[id] ?? null])) } };
		}
		throw new Error("Unexpected GET " + url);
	});
	http.post.mockImplementation(async (_url: string, input: { body: string }) => {
		const created = comment(`c-${comments.length + 1}`, { body: input.body });
		comments = [...comments, created];
		return { data: { data: created } };
	});
	http.patch.mockImplementation(async (_url: string, input: { body: string }) => ({
		data: { data: comment("c-1", { body: input.body }) },
	}));
});

describe("Comment mentions of pages and databases", () => {
	it("suggests pages and databases after @ and saves them as tokens", async () => {
		comments = [comment("c-1")];
		const user = userEvent.setup();
		renderWithClient(<PageDiscussion pageId='page-1' />);

		await user.click(await screen.findByRole("button", { name: "Add comment" }));
		const input = screen.getByLabelText(/Add a comment/);

		await user.type(input, "See @ro");
		await user.click(await screen.findByRole("option", { name: /Roadmap/ }));
		expect(input).toHaveValue("See @Roadmap ");

		await user.type(input, "and @rel");
		const listbox = await screen.findByRole("listbox");
		expect(within(listbox).getByText("Databases")).toBeInTheDocument();
		await user.click(within(listbox).getByRole("option", { name: /Release Tasks/ }));
		expect(screen.getByText("@Roadmap", { selector: "span" })).toHaveClass("text-ring");

		await user.keyboard("{Enter}");
		await waitFor(() =>
			expect(http.post).toHaveBeenCalledWith("/page/page-1/comments", {
				body: `See @[page](page:${PLAN}) and @[database](database:${TASKS})`,
				parent_comment_id: undefined,
			}),
		);
	});

	it("shows current names as links and hides what the reader cannot open", async () => {
		comments = [
			comment("c-1", {
				body: `Read @[page](page:${PLAN}), @[page](page:${SECRET}), @[database](database:${TASKS}) and @[database](database:${HIDDEN_DB})`,
				author_id: "other",
				author: { id: "other", username: "Lan", email: "lan@x" },
			}),
		];
		renderWithClient(<PageDiscussion pageId='page-1' />);

		const page = await screen.findByRole("link", { name: /Roadmap/ });
		expect(page).toHaveAttribute("href", `/page/${PLAN}`);
		expect(await screen.findByRole("link", { name: /Release Tasks/ })).toHaveAttribute(
			"href",
			`/database/${TASKS}`,
		);
		expect(screen.getAllByText("No access")).toHaveLength(2);
		expect(screen.queryByText(/page:/)).not.toBeInTheDocument();
	});

	it("keeps page and database tokens when editing a comment", async () => {
		comments = [comment("c-1", { body: `Ship @[page](page:${PLAN}) now` })];
		const user = userEvent.setup();
		renderWithClient(<PageDiscussion pageId='page-1' />);

		await screen.findByRole("link", { name: /Roadmap/ });
		await user.click(screen.getByRole("button", { name: "Comment actions" }));
		await user.click(await screen.findByRole("menuitem", { name: "Edit" }));

		const input = screen.getByLabelText("Edit comment");
		await waitFor(() => expect(input).toHaveValue("Ship @Roadmap now"));

		await user.type(input, "!{Enter}");
		await waitFor(() =>
			expect(http.patch).toHaveBeenCalledWith(expect.stringContaining("c-1"), {
				body: `Ship @[page](page:${PLAN}) now!`,
			}),
		);
	});
});
