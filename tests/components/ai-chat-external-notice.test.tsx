import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AiChatComposer } from "@/widgets/ai-chat/ui/AiChatComposer";

const NOTICE =
	"Some AI requests may be sent to Google Gemini, including your instruction, selected text and the page content the request needs. On the free plan, Google may use this data to improve its products. Avoid sharing sensitive information.";

function renderComposer(value = "") {
	render(<AiChatComposer value={value} onChange={() => {}} onSend={() => {}} />);
	return screen.getByRole("textbox");
}

describe("AI chat external provider notice", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("tells the user that requests may go to Google Gemini when it is enabled", () => {
		vi.stubEnv("NEXT_PUBLIC_AI_EXTERNAL_PROVIDER", "gemini");
		const textarea = renderComposer();
		const notice = screen.getByText(NOTICE);
		expect(notice.id).not.toBe("");
		expect(textarea.getAttribute("aria-describedby")?.split(" ")).toContain(notice.id);
	});

	it.each([undefined, "", "ollama"])("shows no notice when the setting is %p", (setting) => {
		if (setting !== undefined) vi.stubEnv("NEXT_PUBLIC_AI_EXTERNAL_PROVIDER", setting);
		const textarea = renderComposer();
		expect(screen.queryByText(NOTICE)).toBeNull();
		expect(textarea.hasAttribute("aria-describedby")).toBe(false);
	});

	it("describes the textarea with both the input error and the notice", () => {
		vi.stubEnv("NEXT_PUBLIC_AI_EXTERNAL_PROVIDER", "gemini");
		const textarea = renderComposer("x".repeat(4001));
		const error = screen.getByRole("alert");
		const notice = screen.getByText(NOTICE);
		expect(textarea.getAttribute("aria-describedby")?.split(" ")).toEqual([error.id, notice.id]);
	});
});
