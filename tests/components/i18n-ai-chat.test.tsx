import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Locale } from "@/i18n/config";
import { getAiGeneration } from "@/entities/ai-assistant/api/ai-assistant.api";
import type { AiConversation, AiGeneration } from "@/entities/ai-assistant/model/ai-assistant.types";
import { useAiChat } from "@/widgets/ai-chat/model/use-ai-chat";
import { useAiChatStore } from "@/widgets/ai-chat/model/use-ai-chat-store";
import { AiChatComposer } from "@/widgets/ai-chat/ui/AiChatComposer";
import { AiChatEmptyState } from "@/widgets/ai-chat/ui/AiChatEmptyState";
import { AiChatHistory } from "@/widgets/ai-chat/ui/AiChatHistory";
import { AiChatHome } from "@/widgets/ai-chat/ui/AiChatHome";
import { AiDraftStatusBadge, type AiDraftStatus } from "@/widgets/ai-chat/ui/AiDraftStatusBadge";
import { AiMessageItem } from "@/widgets/ai-chat/ui/AiMessageItem";
import { AiMessageList } from "@/widgets/ai-chat/ui/AiMessageList";
import { AiModificationActionDialog } from "@/widgets/ai-chat/ui/AiModificationActionDialog";
import { AiModificationPlanPreview } from "@/widgets/ai-chat/ui/AiModificationPlanPreview";
import { AiPageCompositionPreview } from "@/widgets/ai-chat/ui/AiPageCompositionPreview";
import enMessages from "../../messages/en.json";
import viMessages from "../../messages/vi.json";
import { renderWithIntl } from "../utils/render-with-intl";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/widgets/ai-chat/model/use-ai-chat", () => ({ useAiChat: vi.fn() }));
vi.mock("@/entities/ai-assistant/api/ai-assistant.api");
vi.mock("@/entities/ai-assistant/model/ai-assistant.mutations", () => ({
	useUndoAiModificationPlan: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
}));
vi.mock("@/entities/page/model/page.queries", () => ({
	usePage: () => ({ data: { id: "page-1", title: "Discard" }, isPending: false }),
	usePagesByWorkspace: () => ({ data: [] }),
}));
vi.mock("@/entities/teamspace/model/teamspace.queries", () => ({ useTeamspaces: () => ({ data: [] }) }));
vi.mock("@/entities/database/model/database.queries", () => ({
	useDatabase: () => ({ data: undefined, isPending: false, isError: true }),
}));
vi.mock("@/entities/page-block/model/page-block.queries", () => ({
	usePageBlocks: () => ({ data: [{ id: "b1", parent_block_id: null, content: { text: "Launch plan" } }] }),
}));

const scope = "user:1:workspace:1:global";
const conversation = (overrides: Partial<AiConversation> = {}): AiConversation => ({
	id: "c1", workspace_id: "w1", scope: "GLOBAL", page_id: null, title: "History", status: "ACTIVE",
	created_at: "2026-11-28T10:00:00Z", updated_at: "2026-11-28T10:00:00Z", ...overrides,
});
const operations = [
	{ type: "INSERT_BLOCKS", parentBlockId: "b1", afterBlockId: null, blocks: [
		{ type: "QUOTE", content: { text: "Empty" } },
		{ type: "CALLOUT", content: { text: "Select" } },
	] },
	{ type: "CREATE_DATABASE_ROWS", databaseId: "db", rows: [{ values: {} }] },
	{ type: "DELETE_BLOCK", blockId: "b1", text: "Old text", childCount: 2 },
	{ type: "SET_BLOCK_TEXT", blockId: "b2", oldText: "Before", newText: "After" },
	{ type: "SET_TODO_CHECKED", blockId: "b3", text: "Ship it", checked: true },
];
const planGeneration = (overrides: Partial<AiGeneration> = {}) => ({
	id: "g1", conversation_id: "c1", workspace_id: "w1", capability: "GENERATE_PAGE_MODIFICATION_PLAN",
	status: "COMPLETED", applied_at: null,
	output_data: {
		type: "AI_MODIFICATION_PLAN", schemaVersion: 1, pageId: "page-1", status: "PLAN_READY",
		summary: "Awaiting review", operations,
	},
	...overrides,
}) as unknown as AiGeneration;
const planActions = { onConfirm: vi.fn(), onDiscard: vi.fn() };

beforeEach(() => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	useAiChatStore.setState({ threads: {}, staleGenerationIds: {} });
});
afterEach(() => {
	expect(vi.mocked(console.error).mock.calls).toEqual([]);
	cleanup();
	vi.restoreAllMocks();
});

describe("Ask AI in Vietnamese", () => {
	it("translates Ask AI home but not conversation titles", () => {
		const query = { isPending: false, isError: false, hasNextPage: true, isFetchingNextPage: false };
		vi.mocked(useAiChat).mockReturnValue({
			chatScope: scope, currentWorkspaceId: "w1", isPending: true,
			conversations: [conversation(), conversation({ id: "c2", scope: "PAGE", title: "" })],
			conversationsQuery: query, workspacePageConversationsQuery: query,
		} as unknown as ReturnType<typeof useAiChat>);
		renderWithIntl(<AiChatHome />, { locale: "vi" });

		expect(screen.getByRole("heading", { name: "Hôm nay tôi giúp gì được cho bạn?" })).toBeVisible();
		expect(screen.getByText("AI vẫn đang trả lời trong cuộc trò chuyện hiện tại.")).toBeVisible();
		expect(screen.getByRole("button", { name: "Tóm tắt" })).toBeVisible();
		expect(screen.getByText("History")).toBeVisible();
		expect(screen.getByText("Cuộc trò chuyện chưa có tên")).toBeVisible();
		expect(screen.getByText("Thay đổi page")).toBeVisible();
		expect(screen.getAllByText(/\d+ .+ (trước|nữa)$/)).toHaveLength(2);
		expect(screen.getByRole("button", { name: "Tải thêm cuộc trò chuyện" })).toBeVisible();
	});

	it("translates the history list", () => {
		renderWithIntl(
			<AiChatHistory
				conversations={[conversation({ title: "Archived" }), conversation({ id: "c2", title: "", status: "ARCHIVED" })]}
				generations={[planGeneration()]} selectedConversationId="c1" loading={false} error={false}
				hasMoreConversations hasMoreGenerations loadingMoreConversations={false} loadingMoreGenerations={false}
				disabled={false} onSelectConversation={vi.fn()} onNewChat={vi.fn()} onLoadConversations={vi.fn()}
				onLoadGenerations={vi.fn()} onOpenGeneration={vi.fn()}
			/>,
			{ locale: "vi" },
		);
		fireEvent.click(screen.getByRole("button", { name: /Lịch sử/ }));

		for (const text of ["Lịch sử trò chuyện", "Cuộc trò chuyện mới", "Archived", "Cuộc trò chuyện chưa có tên",
			"Đã lưu trữ", "Tải thêm cuộc trò chuyện", "Bản nháp trong cuộc trò chuyện này", "Bản nháp sửa page",
			"Chờ xem lại", "Tải thêm bản nháp"]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
	});

	it.each([
		["review", "Chờ xem lại"], ["preview", "Xem trước"], ["needs-info", "Cần thêm thông tin"],
		["processing", "Đang tạo"], ["stale", "Đã cũ"], ["applied", "Đã áp dụng"],
		["discarded", "Đã huỷ"], ["failed", "Thất bại"],
	] as [AiDraftStatus, string][])("translates draft status %s", (status, label) => {
		renderWithIntl(<AiDraftStatusBadge status={status} />, { locale: "vi" });
		expect(screen.getByText(label)).toBeVisible();
	});

	it.each([
		["preparing", "Đang chuẩn bị yêu cầu..."], ["writing", "AI đang viết câu trả lời..."],
		["composing-page", "AI đang tạo bản nháp page..."],
		["planning-modification", "AI đang lập danh sách thay đổi..."],
		["loading-preview", "Đang tải phần xem trước..."],
	] as const)("translates pending stage %s", (stage, title) => {
		renderWithIntl(
			<AiMessageList messages={[]} pendingStage={stage} hasMore onLoadMore={vi.fn()}
				onConfirmPageComposition={vi.fn()} onConfirmAiModificationPlan={vi.fn()} onDiscardGeneration={vi.fn()} />,
			{ locale: "vi" },
		);
		expect(screen.getByText(title)).toBeVisible();
		expect(screen.getByRole("button", { name: "Tải tin nhắn cũ hơn" })).toBeVisible();
	});

	it("translates page candidates but not user titles or AI text", () => {
		const candidate = { workspaceId: "w1", parentPageId: null, teamspaceId: null };
		renderWithIntl(
			<AiMessageItem
				message={{
					id: "m1", role: "assistant", content: "Select", capability: null, createdAt: "2026-11-28T10:00:00Z",
					pageSelection: { workspaceId: "w1", instruction: "x", candidates: [
						{ ...candidate, pageId: "p1", title: "Discard" },
						{ ...candidate, pageId: "p2", title: "", parentPageId: "missing", teamspaceId: "t1" },
					] },
				}}
				onConfirmPageComposition={vi.fn()} onConfirmAiModificationPlan={vi.fn()}
				onDiscardGeneration={vi.fn()} onSelectPageCandidate={vi.fn()}
			/>,
			{ locale: "vi" },
		);
		expect(screen.getByText("Select")).toBeVisible();
		expect(screen.getByText("Discard")).toBeVisible();
		expect(screen.getByText("Không có tiêu đề")).toBeVisible();
		expect(screen.getByText("Page cấp cao nhất")).toBeVisible();
		expect(screen.getByText("Page con · Teamspace")).toBeVisible();
		expect(screen.getAllByRole("button", { name: "Chọn" })).toHaveLength(2);
	});

	it("translates the plan preview but not plan content", () => {
		const { container } = renderWithIntl(
			<AiModificationPlanPreview generation={planGeneration()} {...planActions} />, { locale: "vi" });

		for (const text of ["Các thay đổi cho page", "Chờ xem lại", "Mở page", "Thay đổi được đề xuất", "Thêm 2 block",
			"Trích dẫn", "Thêm 1 dòng", "Vào một database", "Dòng 1", "Dòng này không có giá trị thuộc tính nào.",
			"Xoá 1 block", "+ 2 block con", "Sửa 1 block", "Cập nhật 1 việc cần làm",
			"Page chỉ thay đổi khi bạn áp dụng."]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
		expect(screen.getByText("5 thao tác · 2 block · 1 dòng · 1 việc cần làm · 1 chỗ sửa · 1 block bị xoá")).toBeVisible();
		expect(container).toHaveTextContent("Ở cuối “Launch plan”");
		expect(screen.getByRole("img", { name: "Chưa xong → Đã xong" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Áp dụng thay đổi" })).toBeEnabled();
		for (const text of ["Awaiting review", "Empty", "Select", "CALLOUT", "Old text", "After", "Ship it"]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
	});

	it("keeps the English insert location text", () => {
		const { container } = render(
			<AiModificationPlanPreview
				generation={planGeneration({ output_data: {
					type: "AI_MODIFICATION_PLAN", schemaVersion: 1, pageId: "page-1", status: "PLAN_READY", summary: "S",
					operations: [
						{ type: "INSERT_BLOCKS", parentBlockId: "b1", afterBlockId: "missing", blocks: [] },
						{ type: "INSERT_BLOCKS", parentBlockId: null, afterBlockId: "b1", blocks: [] },
						{ type: "INSERT_BLOCKS", parentBlockId: null, afterBlockId: null, blocks: [] },
					],
				} as never })}
				{...planActions}
			/>,
		);
		expect(container).toHaveTextContent("Inside “Launch plan”, after an existing block");
		expect(container).toHaveTextContent("After “Launch plan”");
		expect(container).toHaveTextContent("At the end of the page");
	});

	it("translates the page draft preview but not its title", () => {
		renderWithIntl(
			<AiPageCompositionPreview
				generation={{
					id: "g2", capability: "GENERATE_PAGE_COMPOSITION", status: "COMPLETED", updated_at: "now",
					preview: { type: "PAGE_COMPOSITION", page: { title: "Confirm plan" },
						summary: { blocks: 3, databases: 1, database_rows: 2 } },
				} as unknown as AiGeneration}
				{...planActions}
			/>,
			{ locale: "vi" },
		);
		expect(screen.getByText("Bản nháp page mới")).toBeVisible();
		expect(screen.getByText("Confirm plan")).toBeVisible();
		expect(screen.getByText("3 block · 1 database · 2 dòng")).toBeVisible();
		expect(screen.getByRole("button", { name: "Xác nhận" })).toBeEnabled();
	});

	it("translates the confirmation dialog and its errors without refetching", async () => {
		vi.mocked(getAiGeneration).mockResolvedValueOnce(planGeneration());
		const props = { workspaceId: "w1", pending: false, onClose: vi.fn(), onConfirm: vi.fn() };
		const action = { kind: "apply" as const, generationId: "g1", pageId: "page-1" };
		const discardAction = { ...action, kind: "discard" as const };
		const dialog = (locale: Locale) => (
			<NextIntlClientProvider locale={locale} messages={locale === "vi" ? viMessages : enMessages} timeZone="UTC">
				<AiModificationActionDialog action={action} {...props} />
			</NextIntlClientProvider>
		);
		const { rerender } = render(dialog("vi"));
		expect(await screen.findByText(/^1 block \(và 2 block con\) sẽ bị xoá/)).toBeVisible();
		expect(screen.getByRole("heading", { name: "Áp dụng thay đổi cho page?" })).toBeVisible();
		expect(screen.getByRole("link", { name: "Discard" })).toBeVisible();
		expect(screen.getByRole("button", { name: "Xác nhận áp dụng" })).toBeEnabled();

		rerender(dialog("en"));
		expect(screen.getByText("1 block (and 2 nested blocks) will be removed. You can undo this for 24 hours.")).toBeVisible();
		expect(screen.getByText("5 operations · 2 blocks · 1 row · 1 to-do · 1 edit · 1 deletion")).toBeVisible();
		expect(getAiGeneration).toHaveBeenCalledTimes(1);
		cleanup();

		vi.mocked(getAiGeneration).mockResolvedValueOnce(planGeneration({ workspace_id: "other" }));
		renderWithIntl(<AiModificationActionDialog action={discardAction} {...props} />, { locale: "vi" });
		expect(await screen.findByText("Bản nháp này thuộc workspace khác. Hãy chuyển về workspace ban đầu.")).toBeVisible();
		expect(screen.getByRole("button", { name: "Xác nhận huỷ bản nháp" })).toBeDisabled();
	});
});

describe("Ask AI composer", () => {
	function Chat({ onSend }: { onSend: () => void }) {
		const [value, setValue] = useState("");
		return (
			<>
				<AiChatEmptyState onSelectQuickAction={(action) => setValue(action.prompt)} />
				<AiChatComposer value={value} onChange={setValue} onSend={onSend} />
			</>
		);
	}
	const app = (locale: Locale, onSend: () => void) => (
		<NextIntlClientProvider locale={locale} messages={locale === "vi" ? viMessages : enMessages} timeZone="UTC">
			<Chat onSend={onSend} />
		</NextIntlClientProvider>
	);

	it.each([
		["vi", "en", "Tạo page", "Tạo page mới về [chủ đề], gồm [các phần].", "Replace the template placeholders before sending."],
		["en", "vi", "Create a page", "Create a new page about [topic], including [sections].",
			"Điền các mục trong ngoặc vuông của câu gợi ý trước khi gửi."],
	] as const)("still blocks a %s template after switching to %s", async (from, to, label, prompt, message) => {
		const onSend = vi.fn();
		const { rerender } = render(app(from, onSend));
		fireEvent.click(screen.getByRole("button", { name: label }));
		rerender(app(to, onSend));

		const input = screen.getByRole("textbox");
		expect(input).toHaveValue(prompt);
		expect(screen.getByRole("alert")).toHaveTextContent(message);
		fireEvent.keyDown(input, { key: "Enter" });
		expect(onSend).not.toHaveBeenCalled();

		fireEvent.change(input, { target: { value: "Create a page about Q4" } });
		await act(async () => { fireEvent.keyDown(input, { key: "Enter" }); });
		expect(onSend).toHaveBeenCalledTimes(1);
	});

	it.each([
		["vi", "4.000 / 4.000", "4.001 / 4.000", "Chỉ dùng tối đa 4.000 ký tự. Nội dung của bạn chưa bị cắt bớt."],
		["en", "4,000 / 4,000", "4,001 / 4,000", "Use 4,000 characters or fewer. Your text has not been shortened."],
	] as const)("formats the limit in %s", (locale, atLimit, overLimit, message) => {
		render(app(locale, vi.fn()));
		const input = screen.getByRole("textbox");
		fireEvent.change(input, { target: { value: "a".repeat(4000) } });
		expect(screen.getByText(atLimit)).toBeVisible();
		expect(screen.queryByRole("alert")).toBeNull();
		fireEvent.change(input, { target: { value: "a".repeat(4001) } });
		expect(screen.getByText(overLimit)).toBeVisible();
		expect(screen.getByRole("alert")).toHaveTextContent(message);
		expect(input).toHaveValue("a".repeat(4001));
	});
});
