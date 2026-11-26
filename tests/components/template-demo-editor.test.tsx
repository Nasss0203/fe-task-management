import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TemplatePreview } from "@/entities/template/model/template.types";
import { useTemplateSandboxStore } from "@/features/template-preview/model/sandbox/template-sandbox.store";
import {
	TemplateDemoEditor,
	useResetTemplateDemo,
} from "@/widgets/template-demo-editor/ui/template-demo-editor";
import { renderWithClient } from "../utils/test-utils";

vi.mock("@uiw/react-codemirror", () => ({
	oneDark: [],
	Prec: { highest: (extension: unknown) => extension },
	EditorView: { theme: () => [] },
	default: () => null,
}));

function block(id: string, order: number, text: string) {
	return {
		id,
		version_id: "ver-1",
		parent_block_id: null,
		type: "TEXT",
		title: null,
		position_x: null,
		position_y: null,
		width: null,
		height: null,
		order_index: order,
		content: { text },
		style_config: {},
		data_config: {},
		created_by: "creator",
		is_open: true,
		created_at: "2026-11-24T00:00:00.000Z",
		updated_at: "2026-11-24T00:00:00.000Z",
	};
}

const snapshot = {
	template: { id: "tpl-1", name: "Launch plan", icon: null, cover_url: null },
	version: { id: "ver-1" },
	blocks: [block("intro", 0, "Hello"), block("outro", 1, "Bye")],
	databases: [],
} as unknown as TemplatePreview;

function ResetButton() {
	const reset = useResetTemplateDemo();
	return (
		<button type='button' onClick={reset}>
			Reset demo
		</button>
	);
}

const blockText = (id: string) =>
	useTemplateSandboxStore.getState().current?.blocks.find((item) => item.id === id)?.content?.text;

let openedUrls: string[];

beforeEach(() => {
	vi.stubGlobal("ResizeObserver", class {
		observe() {}
		unobserve() {}
		disconnect() {}
	});
	openedUrls = [];
	const open = XMLHttpRequest.prototype.open;
	vi.spyOn(XMLHttpRequest.prototype, "open").mockImplementation(function (
		this: XMLHttpRequest,
		method: string,
		url: string | URL,
		...rest: unknown[]
	) {
		openedUrls.push(`${method} ${url}`);
		return (open as (...args: unknown[]) => void).call(this, method, url, ...rest);
	});
	useTemplateSandboxStore.getState().clear();
	useTemplateSandboxStore.getState().initialize("tpl-1", "ver-1", snapshot);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("TemplateDemoEditor", () => {
	it("renders the real editor and saves edits in the demo store only", async () => {
		const user = userEvent.setup();
		renderWithClient(<TemplateDemoEditor />);

		const intro = await screen.findByDisplayValue("Hello");
		expect(screen.getByDisplayValue("Bye")).toBeInTheDocument();
		expect(screen.getByText("Launch plan")).toBeInTheDocument();

		await user.click(intro);
		await user.type(intro, " world");
		await user.tab();

		await waitFor(() => expect(blockText("intro")).toBe("Hello world"));
		expect(openedUrls.filter((url) => /pageBlock|template-demo|databases/.test(url))).toEqual([]);
	});

	it("restores the original content on reset", async () => {
		const user = userEvent.setup();
		renderWithClient(
			<>
				<ResetButton />
				<TemplateDemoEditor />
			</>,
		);

		const intro = await screen.findByDisplayValue("Hello");
		await user.type(intro, "!!");
		await user.tab();
		await waitFor(() => expect(blockText("intro")).toBe("Hello!!"));

		await act(async () => {
			await user.click(screen.getByRole("button", { name: "Reset demo" }));
		});

		await waitFor(() => expect(screen.getByDisplayValue("Hello")).toBeInTheDocument());
		expect(blockText("intro")).toBe("Hello");
	});
});
