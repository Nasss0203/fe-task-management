import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { useInlineMarks } from "@/widgets/page-block-renderer/model/use-inline-marks";
import { renderWithClient } from "../utils/test-utils";

vi.stubGlobal(
	"ResizeObserver",
	class {
		observe() {}
		unobserve() {}
		disconnect() {}
	},
);

const LAN = "@[Lan](user:11111111-1111-4111-8111-111111111111)";

function Editor({
	initial,
	readOnly = false,
	singleLine = false,
	onLeave,
}: {
	initial: string;
	readOnly?: boolean;
	singleLine?: boolean;
	onLeave?: () => void;
}) {
	const [value, setValue] = useState(initial);
	const fieldRef = useRef<HTMLTextAreaElement>(null);
	const inline = useInlineMarks({
		pageId: "page-1",
		enabled: false,
		fieldRef,
		value,
		setValue,
		singleLine,
	});
	return (
		<div className='relative'>
			{inline.layer}
			<textarea
				ref={fieldRef}
				aria-label='block'
				readOnly={readOnly}
				onChange={inline.change}
				onKeyDown={inline.handleKeyDown}
				{...inline.fieldProps}
				onBlur={() => {
					if (inline.handleBlur()) onLeave?.();
				}}
				className={inline.fieldClassName}
			/>
			{inline.overlay}
			<p data-testid='stored'>{value}</p>
		</div>
	);
}

const render = (props: Parameters<typeof Editor>[0]) =>
	renderWithClient(<Editor {...props} />);
const stored = () => screen.getByTestId("stored").textContent;
const field = () => screen.getByLabelText<HTMLTextAreaElement>("block");
const button = (name: string) => screen.getByRole("button", { name });

function select(start: number, end = start) {
	const textarea = field();
	act(() => textarea.focus());
	textarea.setSelectionRange(start, end);
	fireEvent.select(textarea);
	return textarea;
}

const selected = () =>
	field().value.slice(field().selectionStart, field().selectionEnd);

function clipboard(data: Record<string, string> = {}) {
	return {
		data,
		clipboardData: {
			getData: (type: string) => data[type] ?? "",
			setData: (type: string, value: string) => {
				data[type] = value;
			},
		},
	};
}

describe("editing without syntax", () => {
	it("shows only the readable text in the field and draws its formatting behind", () => {
		render({ initial: "***~~[`Giới thiệu`](bg:gray)~~*** [app](https://x.dev)" });
		const textarea = select(0);

		expect(textarea).toHaveValue("Giới thiệu app");
		expect(textarea).toHaveClass("text-transparent");
		expect(screen.getByText("Giới thiệu", { selector: "span" })).toHaveClass(
			"italic",
			"line-through",
		);
		expect(screen.getByText("Giới thiệu", { selector: "span" }).style.backgroundColor).toBe("var(--block-bg-gray)");
		expect(screen.getByText("app", { selector: "span" })).toHaveClass("underline");
	});

	it("leaves a plain text to the field alone", () => {
		render({ initial: "plain" });
		expect(select(0)).not.toHaveClass("text-transparent");
	});

	it("shows the formatted text once the field loses focus", () => {
		render({ initial: "[GET `/users`](color:green) [now](bg:red)" });

		const colored = screen.getByText("GET", { exact: false, selector: "span" });
		expect(colored.style.color).toBe("var(--block-text-green)");
		expect(screen.getByText("/users")).toHaveClass("text-inherit");
		expect(screen.getByText("now").style.backgroundColor).toBe("var(--block-bg-red)");
	});

	it("formats typed Markdown on the closing marker and types on in plain text", async () => {
		const user = userEvent.setup();
		render({ initial: "" });

		await user.type(field(), "một **chữ** nữa");
		expect(field()).toHaveValue("một chữ nữa");
		expect(stored()).toBe("một **chữ** nữa");

		await user.clear(field());
		await user.type(field(), "2 * 3 * 4 = 24");
		expect(field()).toHaveValue("2 * 3 * 4 = 24");
		expect(stored()).toBe("2 \\* 3 \\* 4 = 24");
	});

	it("keeps bold while an input method retypes the letter it replaces", () => {
		render({ initial: "một **viet**" });
		const textarea = select(8);

		fireEvent.change(textarea, { target: { value: "một vi" } });
		fireEvent.change(textarea, { target: { value: "một viế" } });
		fireEvent.change(textarea, { target: { value: "một viết" } });

		expect(stored()).toBe("một **viết**");
	});

	it("keeps bold when the first bold letter is retyped", () => {
		render({ initial: "một **a**" });
		const textarea = select(5);

		fireEvent.change(textarea, { target: { value: "một " } });
		expect(stored()).toBe("một ");
		fireEvent.change(textarea, { target: { value: "một â" } });

		expect(stored()).toBe("một **â**");
	});

	it("waits for the end of a composition before formatting", () => {
		render({ initial: "" });
		const textarea = select(0);

		fireEvent.input(textarea, { target: { value: "*a*" }, isComposing: true });

		expect(textarea).toHaveValue("*a*");
	});

	it("undoes and redoes text, marks and typed Markdown", async () => {
		const user = userEvent.setup();
		render({ initial: "make bold now" });
		select(5, 9);

		await user.click(button("Bold"));
		await user.click(button("Italic"));
		expect(stored()).toBe("make ***bold*** now");
		await user.keyboard("{Control>}z{/Control}");
		expect(stored()).toBe("make **bold** now");
		expect(selected()).toBe("bold");
		await user.keyboard("{Control>}z{/Control}");
		expect(stored()).toBe("make bold now");
		await user.keyboard("{Control>}y{/Control}");
		expect(stored()).toBe("make **bold** now");
		await user.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
		expect(stored()).toBe("make ***bold*** now");

		await user.clear(field());
		await user.type(field(), "*a*");
		expect(field()).toHaveValue("a");
		await user.keyboard("{Control>}z{/Control}");
		expect(field()).toHaveValue("*a*");
		expect(stored()).toBe("\\*a\\*");
	});

	it("copies the formatting inside the app and only the text outside", () => {
		render({ initial: "**GET** /users [/x](color:red)" });
		select(0, 7);
		const copy = clipboard();
		fireEvent.copy(field(), copy);

		expect(copy.data["text/plain"]).toBe("GET /us");
		select(13, 13);
		fireEvent.paste(field(), clipboard(copy.data));
		expect(stored()).toBe("**GET** /users [/x](color:red)**GET** /us");

		select(0, 4);
		fireEvent.cut(field(), clipboard());
		expect(field()).toHaveValue("/users /xGET /us");
	});

	it("reads pasted Markdown, on one line in a heading", () => {
		render({ initial: "", singleLine: true });
		select(0);
		fireEvent.paste(
			field(),
			clipboard({ "text/plain": "**Quan trọng**\r\n2 * 3 * 4" }),
		);

		expect(field()).toHaveValue("Quan trọng 2 * 3 * 4");
		expect(stored()).toBe("**Quan trọng** 2 \\* 3 \\* 4");
	});
});

describe("InlineToolbar", () => {
	it("lights up the marks of the whole selection and removes only the one pressed", async () => {
		const user = userEvent.setup();
		const onLeave = vi.fn();
		render({ initial: "***~~`Giới thiệu`~~*** nhé", onLeave });
		select(0, 10);

		for (const name of ["Bold", "Italic", "Strikethrough", "Code"]) {
			expect(button(name)).toHaveAttribute("aria-pressed", "true");
		}
		expect(button("Link")).toHaveAttribute("aria-pressed", "false");

		await user.click(button("Bold"));
		expect(stored()).toBe("*~~`Giới thiệu`~~* nhé");
		expect(button("Bold")).toHaveAttribute("aria-pressed", "false");
		expect(button("Italic")).toHaveAttribute("aria-pressed", "true");
		expect(selected()).toBe("Giới thiệu");

		select(0, 13);
		expect(button("Italic")).toHaveAttribute("aria-pressed", "false");
		expect(field()).toHaveFocus();
		expect(onLeave).not.toHaveBeenCalled();
	});

	it("adds code to a colored text and keeps its color", async () => {
		const user = userEvent.setup();
		render({ initial: "[Giới thiệu](bg:gray)" });
		select(0, 10);

		await user.click(button("Code"));

		expect(stored()).toBe("[`Giới thiệu`](bg:gray)");
		expect(field()).toHaveValue("Giới thiệu");
		expect(button("Color").style.backgroundColor).toBe("var(--block-bg-gray)");
	});

	it("keeps a mention inside the formatted selection", async () => {
		const user = userEvent.setup();
		render({ initial: `ask ${LAN} today` });
		select(0, 6);

		await user.click(button("Italic"));

		expect(field()).toHaveValue("ask @Lan today");
		expect(stored()).toBe(`*ask ${LAN}* today`);
	});

	it("starts bold at the caret with the shortcut", async () => {
		const user = userEvent.setup();
		render({ initial: "a " });
		select(2);

		await user.keyboard("{Control>}b{/Control}bc{Control>}b{/Control}d");

		expect(stored()).toBe("a **bc**d");
	});

	it("colors the selection from the menu and keeps it selected", async () => {
		const user = userEvent.setup();
		render({ initial: "GET /users" });
		select(0, 3);

		await user.click(button("Color"));
		await user.click(
			within(screen.getByRole("group", { name: "Text color" })).getByRole(
				"button",
				{ name: "Green" },
			),
		);

		expect(stored()).toBe("[GET](color:green) /users");
		expect(field()).toHaveValue("GET /users");
		expect(screen.queryByRole("group", { name: "Text color" })).toBeNull();
		expect(selected()).toBe("GET");
		expect(field()).toHaveFocus();
	});

	it("marks the current color and removes it with Default", async () => {
		const user = userEvent.setup();
		render({ initial: "[GET](bg:red) /users" });
		select(0, 3);

		await user.click(button("Color"));
		const background = within(
			screen.getByRole("group", { name: "Background color" }),
		);
		expect(background.getByRole("button", { name: "Red" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await user.click(background.getByRole("button", { name: "Default" }));

		expect(stored()).toBe("GET /users");
	});

	it("opens, moves and picks a color with the keyboard only", () => {
		render({ initial: "GET /users" });
		const textarea = select(0, 3);

		fireEvent.keyDown(textarea, { key: "H", ctrlKey: true, shiftKey: true });
		expect(screen.getByRole("status")).toHaveTextContent("Text color: Default");
		for (let step = 0; step < 5; step += 1) {
			fireEvent.keyDown(textarea, { key: "ArrowDown" });
		}
		expect(screen.getByRole("status")).toHaveTextContent("Text color: Green");
		fireEvent.keyDown(textarea, { key: "Enter" });

		expect(stored()).toBe("[GET](color:green) /users");
		expect(textarea).toHaveFocus();
	});

	it("closes the colors first on Escape, then the toolbar", () => {
		render({ initial: "GET /users" });
		const textarea = select(0, 3);

		fireEvent.keyDown(textarea, { key: "h", metaKey: true, shiftKey: true });
		fireEvent.keyDown(textarea, { key: "Escape" });
		expect(screen.queryByRole("group", { name: "Text color" })).toBeNull();
		expect(screen.getByRole("toolbar")).toBeInTheDocument();

		fireEvent.keyDown(textarea, { key: "Escape" });
		expect(screen.queryByRole("toolbar")).toBeNull();
		expect(stored()).toBe("GET /users");
	});

	it("colors the selection with a typed hex color and keeps it selected", async () => {
		const user = userEvent.setup();
		const onLeave = vi.fn();
		render({ initial: "GET /users", onLeave });
		select(0, 3);

		await user.click(button("Color"));
		const text = within(screen.getByRole("group", { name: "Text color" }));
		await user.click(text.getByRole("textbox", { name: "Custom color" }));
		expect(field()).not.toHaveFocus();
		await user.keyboard("#1A7F5A{Enter}");

		expect(stored()).toBe("[GET](color:#1a7f5a) /users");
		expect(screen.queryByRole("group", { name: "Text color" })).toBeNull();
		expect(selected()).toBe("GET");
		expect(field()).toHaveFocus();
		expect(onLeave).not.toHaveBeenCalled();
	});

	it("reaches the hex field with Tab and leaves it with Escape", async () => {
		const user = userEvent.setup();
		render({ initial: "GET [/users](bg:#ffee00)" });
		const textarea = select(4, 10);

		fireEvent.keyDown(textarea, { key: "h", ctrlKey: true, shiftKey: true });
		for (let step = 0; step < 12; step += 1) {
			fireEvent.keyDown(textarea, { key: "ArrowDown" });
		}
		fireEvent.keyDown(textarea, { key: "Tab" });
		const background = within(screen.getByRole("group", { name: "Background color" }));
		const input = background.getByRole("textbox", { name: "Custom color" });
		expect(input).toHaveFocus();
		expect(input).toHaveValue("#ffee00");

		await user.keyboard("{Escape}");
		expect(screen.queryByRole("group", { name: "Background color" })).toBeNull();
		expect(field()).toHaveFocus();
		expect(selected()).toBe("/users");
		expect(stored()).toBe("GET [/users](bg:#ffee00)");
	});

	it("still takes a palette color after the hex field was used", async () => {
		const user = userEvent.setup();
		render({ initial: "GET /users" });
		select(0, 3);

		await user.click(button("Color"));
		const background = within(screen.getByRole("group", { name: "Background color" }));
		await user.type(background.getByRole("textbox", { name: "Custom color" }), "#12");
		expect(background.getByRole("button", { name: "Apply" })).toBeDisabled();
		await user.click(background.getByRole("button", { name: "Green" }));

		expect(stored()).toBe("[GET](bg:green) /users");
		expect(field()).toHaveFocus();
	});

	it("stays hidden without a selection and for a read only field", () => {
		render({ initial: "locked", readOnly: true });
		select(2);
		expect(screen.queryByRole("toolbar")).toBeNull();
		select(0, 4);
		expect(screen.queryByRole("toolbar")).toBeNull();
	});
});

describe("link address", () => {
	it("asks for the address, refuses a bad one and links the selection", async () => {
		const user = userEvent.setup();
		const onLeave = vi.fn();
		render({ initial: "read docs", onLeave });
		select(5, 9);

		await user.click(button("Link"));
		const address = screen.getByLabelText("Link address");
		expect(address).toHaveFocus();
		await user.type(address, "javascript:alert(1){Enter}");
		expect(screen.getByRole("alert")).toBeInTheDocument();
		expect(stored()).toBe("read docs");

		await user.clear(address);
		await user.type(address, "x.dev/a{Enter}");
		expect(stored()).toBe("read [docs](https://x.dev/a)");
		expect(screen.queryByLabelText("Link address")).toBeNull();
		expect(field()).toHaveFocus();
		expect(selected()).toBe("docs");
		expect(button("Link")).toHaveAttribute("aria-pressed", "true");
		expect(onLeave).not.toHaveBeenCalled();
	});

	it("edits and removes the whole link from a caret inside it", async () => {
		const user = userEvent.setup();
		render({ initial: "read [the **docs**](https://x.dev) now" });
		select(7);

		await user.keyboard("{Control>}k{/Control}");
		expect(screen.getByLabelText("Link address")).toHaveValue("https://x.dev");
		await user.clear(screen.getByLabelText("Link address"));
		await user.type(screen.getByLabelText("Link address"), "y.dev");
		await user.click(button("Save"));
		expect(stored()).toBe("read [the **docs**](https://y.dev) now");

		await user.keyboard("{Control>}k{/Control}");
		await user.click(button("Remove link"));
		expect(stored()).toBe("read the **docs** now");
	});

	it("keeps its shortcuts away from the app shortcuts on the window", async () => {
		const user = userEvent.setup();
		const appShortcut = vi.fn();
		window.addEventListener("keydown", appShortcut);
		render({ initial: "read docs" });
		select(5, 9);

		await user.keyboard("{Control>}");
		appShortcut.mockClear();
		await user.keyboard("bk{/Control}");
		window.removeEventListener("keydown", appShortcut);

		expect(screen.getByLabelText("Link address")).toHaveFocus();
		expect(appShortcut).not.toHaveBeenCalled();
	});

	it("goes back to the text on Escape without changing it", async () => {
		const user = userEvent.setup();
		render({ initial: "read docs" });
		select(5, 9);

		await user.keyboard("{Control>}k{/Control}");
		await user.type(screen.getByLabelText("Link address"), "x.dev{Escape}");

		expect(screen.queryByLabelText("Link address")).toBeNull();
		expect(stored()).toBe("read docs");
		expect(field()).toHaveFocus();
		expect(selected()).toBe("docs");
	});

	it("inserts the address itself without a selection", async () => {
		const user = userEvent.setup();
		render({ initial: "see " });
		select(4);

		await user.keyboard("{Control>}k{/Control}");
		await user.type(screen.getByLabelText("Link address"), "x.dev{Enter}");

		expect(stored()).toBe("see https://x.dev");
	});
});
