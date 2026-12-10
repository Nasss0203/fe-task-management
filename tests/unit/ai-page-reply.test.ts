import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AskAiRequest } from "@/entities/ai-assistant/model/ai-assistant.types";
import { isPageNameReply } from "@/widgets/ai-chat/model/ai-page-reply";
import { createUnifiedAskOrchestrator } from "@/widgets/ai-chat/model/ai-unified-ask-orchestrator";
import { getAiChatScope, useAiChatStore } from "@/widgets/ai-chat/model/use-ai-chat-store";
import { createAiChatTranslator } from "../utils/ai-chat-translator";
import { askResponses, pageId, workspaceId } from "./ai-ask.fixtures";

const original = "tạo thêm 1 database có tên là LV đi";

function setup(answers: (keyof typeof askResponses)[]) {
	const chatScope = getAiChatScope(undefined, workspaceId, "user-1");
	const view = { userId: "user-1", workspaceId, pageId: null, chatScope, revision: 1 };
	const ask = vi.fn();
	for (const name of answers)
		ask.mockImplementationOnce((request: AskAiRequest) => Promise.resolve({ ...askResponses[name], requestId: request.requestId }));
	const orchestrator = createUnifiedAskOrchestrator({
		t: createAiChatTranslator("vi"), view, liveView: () => view, ask,
		readConversation: vi.fn(), getGeneration: vi.fn(),
		refreshHistory: vi.fn(), denyAccess: () => false,
	});
	const messages = () => useAiChatStore.getState().threads[chatScope]?.messages ?? [];
	const sent = (call: number) => ask.mock.calls[call][0] as AskAiRequest;
	return { orchestrator, messages, sent };
}

describe("isPageNameReply", () => {
	it.each([
		["Meta 2.0", true],
		["\"Meta 2.0\"", true],
		["\"Thêm việc tuần sau\"", true],
		["Kế hoạch Q4", true],
		["thêm to-do Gọi khách vào trang Meta 2.0", false],
		["xoá heading cũ", false],
		["   ", false],
		["a".repeat(121), false],
	])("reads %p as a Page name: %p", (text, expected) => {
		expect(isPageNameReply(text)).toBe(expected);
	});
});

describe("Ask AI page name reply (AI-PAGEREPLY)", () => {
	beforeEach(() => {
		useAiChatStore.setState({ threads: {}, accessDenials: [] });
	});

	it("sends the earlier sentence with the Page name the user typed", async () => {
		const { orchestrator, messages, sent } = setup(["pageClarification", "missing"]);
		await orchestrator.send({ instruction: original });
		await orchestrator.send({ instruction: "Meta 2.0" });
		expect(sent(1)).toMatchObject({ instruction: original, pageReply: "Meta 2.0" });
		expect(messages().filter((message) => message.role === "user").map((message) => message.content))
			.toEqual([original, "Meta 2.0"]);
	});

	it("sends a full new command as it is", async () => {
		const { orchestrator, sent } = setup(["pageClarification", "missing"]);
		await orchestrator.send({ instruction: original });
		await orchestrator.send({ instruction: "thêm to-do Gọi khách vào trang Meta 2.0" });
		expect(sent(1).instruction).toBe("thêm to-do Gọi khách vào trang Meta 2.0");
		expect(sent(1).pageReply).toBeUndefined();
	});

	it("forgets the earlier sentence after another turn", async () => {
		const { orchestrator, sent } = setup(["pageClarification", "unsupported", "missing"]);
		await orchestrator.send({ instruction: original });
		await orchestrator.send({ instruction: "thêm to-do A" });
		await orchestrator.send({ instruction: "Meta 2.0" });
		expect(sent(2)).toMatchObject({ instruction: "Meta 2.0" });
		expect(sent(2).pageReply).toBeUndefined();
	});

	it("keeps the Page name when the user picks one of several Pages", async () => {
		const { orchestrator, messages, sent } = setup(["pageClarification", "ambiguous", "missing"]);
		await orchestrator.send({ instruction: original });
		await orchestrator.send({ instruction: "Meta 2.0" });
		const selection = messages().find((message) => message.unifiedSelection);
		expect(selection).toBeDefined();
		await orchestrator.selectCandidate(selection!.id, pageId);
		expect(sent(2)).toMatchObject({ instruction: original, pageReply: "Meta 2.0", selectedPageId: pageId });
	});
});
