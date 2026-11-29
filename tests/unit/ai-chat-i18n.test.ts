import { AxiosError } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAiChatErrorMessage, getUnifiedAskError } from "@/widgets/ai-chat/model/ai-chat-error";
import { AiModificationActionError } from "@/widgets/ai-chat/model/ai-modification-action";
import { formatPlanCounts } from "@/widgets/ai-chat/model/ai-plan-counts";
import {
	createUnifiedAskOrchestrator,
	getUnifiedAskInstructionError,
} from "@/widgets/ai-chat/model/ai-unified-ask-orchestrator";
import { getPageInstructionFeedback } from "@/widgets/ai-chat/model/page-instruction-feedback";
import { getAiChatScope, useAiChatStore } from "@/widgets/ai-chat/model/use-ai-chat-store";
import { getQuickActions } from "@/widgets/ai-chat/ui/AiChatEmptyState";
import { createAiChatTranslator } from "../utils/ai-chat-translator";
import { workspaceId } from "./ai-ask.fixtures";

const en = createAiChatTranslator("en");
const viT = createAiChatTranslator("vi");
const httpError = (status: number, code?: string) =>
	new AxiosError("private server internals", "ERR_BAD_RESPONSE", undefined, undefined, {
		status,
		data: { code, message: "private server internals" },
	} as never);

const markers = [en, viT].flatMap((t) =>
	getQuickActions(t).flatMap((action) => action.prompt.match(/\[[^\]]+\]/g) ?? []));

function setup() {
	const chatScope = getAiChatScope(undefined, workspaceId, "user-1");
	const view = { userId: "user-1", workspaceId, pageId: null, chatScope, revision: 1 };
	const ask = vi.fn().mockRejectedValue(httpError(502));
	const orchestrator = createUnifiedAskOrchestrator({
		t: viT, view, liveView: () => view, ask,
		readConversation: vi.fn(), getGeneration: vi.fn(),
		refreshHistory: vi.fn(), denyAccess: () => false,
	});
	const messages = () => useAiChatStore.getState().threads[chatScope]?.messages ?? [];
	return { ask, orchestrator, messages };
}

describe("Ask AI template placeholders", () => {
	beforeEach(() => {
		useAiChatStore.setState({ threads: {}, accessDenials: [] });
	});

	it("covers every placeholder of both languages", () => {
		expect(markers).toEqual([
			"[topic]", "[sections]", "[text to improve]", "[text to summarize]", "[text to expand]",
			"[chủ đề]", "[các phần]", "[văn bản cần cải thiện]", "[văn bản cần tóm tắt]", "[văn bản cần mở rộng]",
		]);
	});

	it.each(markers)("never calls the API while %s is unfilled", async (marker) => {
		const { ask, orchestrator, messages } = setup();
		expect(getUnifiedAskInstructionError(`Viết về ${marker}`)).toBe("placeholder");
		await expect(orchestrator.send({ instruction: `Viết về ${marker}` })).resolves.toBe(false);
		expect(ask).not.toHaveBeenCalled();
		expect(messages()).toEqual([]);
	});

	it("sends a filled instruction unchanged and reports a failure in Vietnamese", async () => {
		const { ask, orchestrator, messages } = setup();
		await orchestrator.send({ instruction: "Create a page about [Q4]" });
		expect(ask).toHaveBeenCalledTimes(1);
		expect(ask.mock.calls[0][0].instruction).toBe("Create a page about [Q4]");
		expect(messages().map((message) => message.content)).toEqual([
			"Create a page about [Q4]",
			"Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại.",
		]);
	});

	it("keeps the 4,000 character limit", () => {
		expect(getUnifiedAskInstructionError("a".repeat(4000))).toBeNull();
		expect(getUnifiedAskInstructionError("a".repeat(4001))).toBe("tooLong");
		expect(getUnifiedAskInstructionError("  ")).toBe("empty");
	});
});

describe("Ask AI errors", () => {
	it.each([
		[httpError(401), "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."],
		[httpError(403), "Bạn không có quyền truy cập page hoặc workspace này."],
		[httpError(404), "Cuộc trò chuyện, page hoặc bản nháp này không còn nữa. Hãy chọn cuộc trò chuyện khác hoặc tạo cuộc trò chuyện mới."],
		[httpError(409), "Bản nháp AI này đã cũ hoặc đã được xử lý. Hãy yêu cầu AI tạo bản nháp mới trước khi áp dụng thay đổi."],
		[httpError(429), "Quá nhiều yêu cầu AI. Vui lòng đợi một phút rồi thử lại."],
		[httpError(429, "AI_DAILY_LIMIT_REACHED"), "Bạn đã dùng hết lượt AI của hôm nay. Vui lòng thử lại vào ngày mai."],
		[httpError(502), "Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại."],
		[httpError(418), "Dự phòng"],
		[new Error("private server internals"), "Dự phòng"],
	])("maps error %# to Vietnamese without the raw error", (error, message) => {
		expect(getAiChatErrorMessage(viT, error, "Dự phòng")).toBe(message);
	});

	it.each(["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"])("keeps %s as an unknown outcome", (code) => {
		const error = new AxiosError("private server internals", code);
		expect(getUnifiedAskError(viT, error)).toEqual({
			kind: "timeout",
			message: "Chưa rõ kết quả. Máy chủ vẫn có thể lưu bản nháp. Hãy kiểm tra lịch sử trò chuyện trước khi gửi lại.",
		});
		expect(getUnifiedAskError(en, error)).toEqual({
			kind: "timeout",
			message: "The outcome is unknown. The server may still save a draft. Check conversation history before sending again.",
		});
	});

	it.each([
		[400, "Yêu cầu không được chấp nhận."],
		[404, "Cuộc trò chuyện hoặc page không còn khả dụng."],
		[500, "Không hoàn thành được yêu cầu AI này."],
	])("maps Ask HTTP %s", (status, message) => {
		const result = getUnifiedAskError(viT, httpError(status));
		expect(result.kind).toBe("error");
		expect(result.message).toContain(message);
		expect(result.message).not.toContain("private server internals");
	});

	it("translates client action errors, preferring the access error behind them", () => {
		expect(getAiChatErrorMessage(viT, new AiModificationActionError("malformed"), "Dự phòng"))
			.toBe("Dữ liệu của bản nháp sửa page này không hợp lệ.");
		expect(getAiChatErrorMessage(en, new AiModificationActionError("malformed"), "Fallback"))
			.toBe("This modification draft is malformed.");
		expect(getAiChatErrorMessage(viT, new AiModificationActionError("conversationUnavailable", httpError(403)), "Dự phòng"))
			.toBe("Bạn không có quyền truy cập page hoặc workspace này.");
	});
});

describe("Ask AI plan text", () => {
	it("counts operations in Vietnamese", () => {
		expect(formatPlanCounts(viT, [
			{ type: "SET_BLOCK_TEXT", blockId: "b", oldText: "A", newText: "B" },
			{ type: "DELETE_BLOCK", blockId: "d", text: "D", childCount: 0 },
		])).toBe("2 thao tác · 1 chỗ sửa · 1 block bị xoá");
	});

	it.each([
		[1, 0, "1 block will be removed. You can undo this for 24 hours."],
		[2, 1, "2 blocks (and 1 nested block) will be removed. You can undo this for 24 hours."],
		[1, 3, "1 block (and 3 nested blocks) will be removed. You can undo this for 24 hours."],
	])("keeps the English delete warning for %i and %i nested", (count, nested, text) => {
		expect(en("dialog.deleteWarning", { count, nested })).toBe(text);
	});

	it("does not parse or translate the page title", () => {
		const title = "Untitled {name} <b>";
		const result = { status: "PLAN_GENERATED", page: { title } } as Parameters<typeof getPageInstructionFeedback>[1];
		expect(getPageInstructionFeedback(viT, result)).toBe(`Đã có bản xem trước cho “${title}”. Chưa áp dụng thay đổi nào.`);
	});
});
