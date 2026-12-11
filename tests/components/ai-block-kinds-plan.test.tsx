import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AiGeneration } from "@/entities/ai-assistant/model/ai-assistant.types";
import { isAiModificationPlan } from "@/widgets/ai-chat/model/ai-capability";
import { AiModificationPlanPreview } from "@/widgets/ai-chat/ui/AiModificationPlanPreview";

// AI-BLOCKKINDS: toggle, callout, bulleted / numbered list and divider drafts.
const blocks = [
	{ type: "TOGGLE", content: { text: "Câu hỏi thường gặp" } },
	{ type: "CALLOUT", content: { text: "Nhớ mang laptop" } },
	{ type: "BULLETED_LIST", content: { text: "Mua sữa" } },
	{ type: "NUMBERED_LIST", content: { text: "Bước 1" } },
	{ type: "DIVIDER", content: {} },
];
const plan = {
	type: "AI_MODIFICATION_PLAN", schemaVersion: 1, pageId: "page-1", status: "PLAN_READY", summary: "thêm block",
	operations: [{ type: "INSERT_BLOCKS", parentBlockId: null, afterBlockId: null, blocks }],
};

describe("new block kinds in a modification plan", () => {
	it("accepts the new kinds", () => {
		expect(isAiModificationPlan(plan)).toBe(true);
	});

	it("rejects a kind the AI may not create", () => {
		const image = { ...plan, operations: [{ ...plan.operations[0], blocks: [{ type: "IMAGE", content: { url: "x" } }] }] };
		expect(isAiModificationPlan(image)).toBe(false);
	});

	it("draws each new block", () => {
		const generation = {
			id: "generation-kinds", conversation_id: "conversation-page", workspace_id: "workspace-1",
			capability: "GENERATE_PAGE_MODIFICATION_PLAN", status: "COMPLETED", output_data: plan,
		} as unknown as AiGeneration;
		render(<AiModificationPlanPreview generation={generation} previewOnly onConfirm={vi.fn()} onDiscard={vi.fn()} />);

		for (const text of ["Câu hỏi thường gặp", "Nhớ mang laptop", "Mua sữa", "Bước 1"]) {
			expect(screen.getByText(text)).toBeTruthy();
		}
		expect(screen.getByText("•")).toBeTruthy();
		expect(screen.getByText("1.")).toBeTruthy();
		expect(screen.getByRole("separator", { name: "Divider" })).toBeTruthy();
	});
});
