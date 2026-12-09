import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	type DatabaseProperty,
	PropertyType,
} from "@/entities/database/model/database.types";
import { DatabaseCell } from "@/widgets/database-view/ui/database-cell";

const mutate = vi.fn();
const toastError = vi.fn();

vi.mock("@/entities/database/model/database.mutations", () => ({
	useSetDatabaseRowValue: () => ({ mutate, isPending: false }),
}));

vi.mock("sonner", () => ({ toast: { error: (message: string) => toastError(message) } }));

const property = (type: PropertyType, name: string): DatabaseProperty => ({
	id: `p-${type}`,
	name,
	type,
	isDefault: false,
	isHideable: true,
	position: "1",
	options: [],
});

const renderCell = (type: PropertyType, name: string, value: string | null = null) =>
	render(
		<DatabaseCell
			databaseId='db-1'
			pageId='page-1'
			rowId='row-1'
			property={property(type, name)}
			value={value}
			mode='editable'
		/>,
	);

describe("DatabaseCell contact values", () => {
	beforeEach(() => {
		mutate.mockReset();
		toastError.mockReset();
	});

	it("keeps the old email and warns when the new one is not valid", async () => {
		renderCell(PropertyType.EMAIL, "Email", "lan@test.dev");
		const input = screen.getByLabelText("Email");

		await userEvent.clear(input);
		await userEvent.type(input, "abc{Enter}");

		expect(mutate).not.toHaveBeenCalled();
		expect(toastError).toHaveBeenCalledWith("Invalid email");
		expect(input).toHaveValue("lan@test.dev");
	});

	it("saves a link without a scheme and opens it over https", async () => {
		renderCell(PropertyType.URL, "Website");
		const input = screen.getByLabelText("Website");

		await userEvent.type(input, "example.com/docs{Enter}");

		expect(mutate).toHaveBeenCalledWith({ rowId: "row-1", propertyId: "p-URL", value: "example.com/docs" });
		expect(screen.getByRole("link", { name: "Open example.com/docs" })).toHaveAttribute(
			"href",
			"https://example.com/docs",
		);
	});

	it("drops letters typed or pasted into a phone cell", async () => {
		renderCell(PropertyType.PHONE, "Phone");
		const input = screen.getByLabelText("Phone");

		await userEvent.type(input, "âs09a12");
		expect(input).toHaveValue("0912");

		await userEvent.clear(input);
		await userEvent.click(input);
		await userEvent.paste("Hotline: +84 (28) 3823-4567");
		expect(input).toHaveValue(" +84 (28) 3823-4567");
	});

	it("keeps letters in email cells", async () => {
		renderCell(PropertyType.EMAIL, "Email");
		const input = screen.getByLabelText("Email");

		await userEvent.type(input, "lan@test.dev");

		expect(input).toHaveValue("lan@test.dev");
	});

	it("offers mailto and tel links for valid values only", () => {
		renderCell(PropertyType.EMAIL, "Email", "lan@test.dev");
		renderCell(PropertyType.PHONE, "Phone", "+84 912 345 678");
		renderCell(PropertyType.EMAIL, "Old email", "abc");

		expect(screen.getByRole("link", { name: "Open lan@test.dev" })).toHaveAttribute("href", "mailto:lan@test.dev");
		expect(screen.getByRole("link", { name: "Open +84 912 345 678" })).toHaveAttribute("href", "tel:+84912345678");
		expect(screen.queryByRole("link", { name: "Open abc" })).toBeNull();
	});

	it("keeps typing in a focused cell when another user saves it, then saves on blur", async () => {
		const view = renderCell(PropertyType.TEXT, "Notes", "Old");
		const input = screen.getByLabelText("Notes");

		await userEvent.click(input);
		await userEvent.type(input, " mine");
		view.rerender(
			<DatabaseCell
				databaseId='db-1'
				pageId='page-1'
				rowId='row-1'
				property={property(PropertyType.TEXT, "Notes")}
				value='Remote'
				mode='editable'
			/>,
		);
		expect(input).toHaveValue("Old mine");

		await userEvent.tab();
		expect(mutate).toHaveBeenCalledWith({ rowId: "row-1", propertyId: "p-TEXT", value: "Old mine" });
	});

	it("shows another user's save in a focused cell that has no typing", async () => {
		const view = renderCell(PropertyType.TEXT, "Notes", "Old");
		const input = screen.getByLabelText("Notes");

		await userEvent.click(input);
		view.rerender(
			<DatabaseCell
				databaseId='db-1'
				pageId='page-1'
				rowId='row-1'
				property={property(PropertyType.TEXT, "Notes")}
				value='Remote'
				mode='editable'
			/>,
		);
		expect(input).toHaveValue("Remote");

		await userEvent.tab();
		expect(mutate).not.toHaveBeenCalled();
	});
});
