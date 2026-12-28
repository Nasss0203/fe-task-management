import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AiChatComposer } from "@/widgets/ai-chat/ui/AiChatComposer";

function renderComposer(value: string) {
	render(<AiChatComposer value={value} onChange={() => {}} onSend={() => {}} />);
	return screen.getByRole("textbox");
}

describe("AiChatComposer", () => {
	it("shows no Google Gemini notice under the input", () => {
		expect(renderComposer("")).not.toHaveAttribute("aria-describedby");
		expect(screen.queryByText(/Google Gemini/)).toBeNull();
	});

	it("describes the input with its error", () => {
		const textarea = renderComposer("x".repeat(4001));
		expect(textarea).toHaveAttribute(
			"aria-describedby",
			screen.getByRole("alert").id,
		);
	});
});
