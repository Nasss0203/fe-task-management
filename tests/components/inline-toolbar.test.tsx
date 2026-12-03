import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { useInlineMarks } from "@/widgets/page-block-renderer/model/use-inline-marks";

vi.stubGlobal(
	"ResizeObserver",
	class {
		observe() {}
		unobserve() {}
		disconnect() {}
	},
);

function Editor({
	initial,
	readOnly = false,
	onSave = vi.fn(),
}: {
	initial: string;
	readOnly?: boolean;
	onSave?: (value: string) => void;
}) {
	const [value, setValue] = useState(initial);
	const marks = useInlineMarks(value, setValue);
	return (
		<div className='relative'>
			<textarea
				aria-label='block'
				readOnly={readOnly}
				value={value}
				onChange={(event) => setValue(event.target.value)}
				onFocus={marks.onFocus}
				onBlur={() => {
					marks.onBlur();
					onSave(value);
				}}
			/>
			{marks.preview}
		</div>
	);
}

function select(start: number, end: number) {
	const textarea = screen.getByLabelText<HTMLTextAreaElement>("block");
	textarea.focus();
	fireEvent.focus(textarea);
	textarea.setSelectionRange(start, end);
	fireEvent.select(textarea);
	return textarea;
}

describe("InlineToolbar", () => {
	it("wraps and unwraps the selection without blurring the field", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();
		render(<Editor initial='make bold now' onSave={onSave} />);
		const textarea = select(5, 9);

		await user.click(screen.getByRole("button", { name: "Bold" }));
		expect(textarea).toHaveValue("make **bold** now");
		await waitFor(() => expect(textarea.selectionStart).toBe(7));
		fireEvent.select(textarea);

		await user.click(screen.getByRole("button", { name: "Bold" }));
		expect(textarea).toHaveValue("make bold now");
		expect(textarea).toHaveFocus();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("inserts a link and selects the address", async () => {
		const user = userEvent.setup();
		render(<Editor initial='read docs' />);
		const textarea = select(5, 9);

		await user.click(screen.getByRole("button", { name: "Link" }));

		expect(textarea).toHaveValue("read [docs](https://)");
		await waitFor(() =>
			expect(
				textarea.value.slice(textarea.selectionStart, textarea.selectionEnd),
			).toBe("https://"),
		);
	});

	it("keeps a mention inside the formatted selection", async () => {
		const user = userEvent.setup();
		render(<Editor initial='ask @Lan today' />);
		const textarea = select(0, 8);

		await user.click(screen.getByRole("button", { name: "Italic" }));

		expect(textarea).toHaveValue("*ask @Lan* today");
	});

	it("stays hidden without a selection and closes on Escape", () => {
		render(<Editor initial='some text' />);
		const textarea = select(2, 2);
		expect(screen.queryByRole("toolbar")).toBeNull();

		select(0, 4);
		expect(screen.getByRole("toolbar")).toBeInTheDocument();
		fireEvent.keyDown(textarea, { key: "Escape" });
		expect(screen.queryByRole("toolbar")).toBeNull();
	});

	it("does not show for a read only field", () => {
		render(<Editor initial='locked' readOnly />);
		select(0, 4);
		expect(screen.queryByRole("toolbar")).toBeNull();
	});
});
