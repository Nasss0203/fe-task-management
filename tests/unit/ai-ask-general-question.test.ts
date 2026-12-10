import { describe, expect, it } from "vitest";
import type { AiAskResponse, AskAiRequest } from "@/entities/ai-assistant/model/ai-assistant.types";
import { mapAiAskResponse } from "@/widgets/ai-chat/model/ai-ask-response-mapper";

const answered = {
	requestId: "request-1",
	intent: "GENERAL_QUESTION",
	status: "ANSWERED",
	capability: "GENERAL_QUESTION",
	conversationId: "conversation-1",
	usedModel: true,
	assistantMessage: "React là thư viện JavaScript để xây giao diện.",
} as AiAskResponse;
const request: AskAiRequest = { requestId: "request-1", workspaceId: "workspace-1", instruction: "React là gì?" };

describe("general questions (AI-GQ)", () => {
	it("maps an answer to a read-only message without a page or draft actions", () => {
		expect(mapAiAskResponse(answered, request)).toMatchObject({
			kind: "answer", hasGeneration: false, canConfirm: false, canDiscard: false, page: null,
			conversationId: "conversation-1", reason: "GENERAL_QUESTION",
			feedback: "React là thư viện JavaScript để xây giao diện.",
		});
	});

	it("keeps business feedback for a general question as feedback", () => {
		const feedback = { requestId: "request-1", intent: "GENERAL_QUESTION", status: "UNSUPPORTED_REQUEST",
			reason: "M0_CAPABILITY_UNAVAILABLE", capability: null, assistantMessage: "AI chưa làm được yêu cầu này" } as AiAskResponse;
		expect(mapAiAskResponse(feedback, request).kind).toBe("feedback");
	});

	it.each([
		["no conversation", { ...answered, conversationId: undefined }],
		["an empty answer", { ...answered, assistantMessage: "  " }],
		["no usedModel", { ...answered, usedModel: undefined }],
		["a page", { ...answered, page: { pageId: "page-1", title: "Họp" } }],
		["a generation", { ...answered, generationId: "generation-1" }],
		["another intent", { ...answered, intent: "MODIFY_PAGE" }],
		["another status", { ...answered, status: "AMBIGUOUS_PAGE" }],
		["an unknown intent label", { ...answered, intent: "SMALL_TALK" }],
	] as [string, unknown][])("refuses %s", (_label, response) => {
		expect(mapAiAskResponse(response as AiAskResponse, request).kind).toBe("invalid");
	});
});
