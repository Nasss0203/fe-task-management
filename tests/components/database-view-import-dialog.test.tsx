import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	PropertyType,
	type Database,
	type ImportDatabaseRowsResult,
} from "@/entities/database/model/database.types";
import type { Page } from "@/entities/page/model/page.types";
import {
	DatabaseViewImportDialog,
	PageCsvImportDialog,
} from "@/widgets/database-view/ui/database-view-import-dialog";

const importRows = vi.fn();
const importCsvAsDatabase = vi.fn();
const push = vi.fn();

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/entities/database/api/database.api", () => ({
	databaseApi: {
		importRows: (...args: unknown[]) => importRows(...args),
		importCsvAsDatabase: (...args: unknown[]) => importCsvAsDatabase(...args),
	},
}));

const property = (
	id: string,
	name: string,
	type: PropertyType,
	options: { id: string; name: string; color: string | null; position: string }[] = [],
) => ({
	id,
	name,
	type,
	isDefault: false,
	isHideable: true,
	position: "0",
	options,
});

const database = {
	id: "db1",
	name: "Release Tasks",
	properties: [
		property("title", "Name", PropertyType.TITLE),
		property("status", "Status", PropertyType.STATUS, [
			{ id: "done", name: "Done", color: "rgb(0, 128, 0)", position: "0" },
		]),
		property("created", "Created", PropertyType.CREATED_TIME),
	],
} as unknown as Database;

const result = (overrides: Partial<ImportDatabaseRowsResult>): ImportDatabaseRowsResult => ({
	headers: ["Task", "Status"],
	mapping: ["title", "status"],
	suggestedTypes: [null, null],
	newProperties: [],
	totalRows: 2,
	validRows: 1,
	skippedRows: 1,
	createdRows: 0,
	preview: [
		["Việc 1", "Done"],
		["Việc 2", "Doing"],
	],
	newOptions: [{ propertyId: "status", name: "Doing", color: null }],
	errors: [{ row: 2, column: "Status", message: "Not allowed" }],
	...overrides,
});

const threeColumns = (overrides: Partial<ImportDatabaseRowsResult> = {}) =>
	result({
		headers: ["Task", "Points", "Team"],
		mapping: ["title", { type: PropertyType.NUMBER }, { type: PropertyType.SELECT }],
		suggestedTypes: [null, PropertyType.NUMBER, PropertyType.SELECT],
		preview: [["Việc 1", "3", "Backend"]],
		newOptions: [],
		errors: [],
		totalRows: 2,
		validRows: 1,
		skippedRows: 1,
		...overrides,
	});

const renderDialog = () => {
	const queryClient = new QueryClient();
	const invalidate = vi.spyOn(queryClient, "invalidateQueries");
	const onOpenChange = vi.fn();
	render(
		<QueryClientProvider client={queryClient}>
			<DatabaseViewImportDialog database={database} open onOpenChange={onOpenChange} />
		</QueryClientProvider>,
	);
	return { invalidate, onOpenChange };
};

const chooseFile = (file = new File(["Task,Status\n"], "tasks.csv", { type: "text/csv" })) => {
	fireEvent.change(screen.getByLabelText("CSV or Excel file"), { target: { files: [file] } });
	return file;
};

const pick = async (user: ReturnType<typeof userEvent.setup>, label: string, option: string) => {
	await user.click(screen.getByLabelText(label));
	await user.click(screen.getByRole("option", { name: option }));
};

describe("DatabaseViewImportDialog", () => {
	beforeEach(() => {
		importRows.mockReset();
		vi.mocked(toast.success).mockReset();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("shows columns and preview together, then imports and refreshes the rows", async () => {
		importRows
			.mockResolvedValueOnce(result({}))
			.mockResolvedValueOnce(result({ createdRows: 1 }));
		const { invalidate, onOpenChange } = renderDialog();

		const file = chooseFile();

		expect(await screen.findByLabelText("Property for Task")).toHaveTextContent("Name");
		expect(screen.getByLabelText("Property for Status")).toHaveTextContent("Status");
		expect(importRows).toHaveBeenLastCalledWith("db1", file, {
			mapping: null,
			dryRun: true,
		});
		expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
		expect(screen.getByText(/1 of 2 rows are ready to import/)).toBeInTheDocument();
		const problems = screen.getByRole("list", { name: "Import problems" });
		expect(within(problems).getByText("Row 2 · Status")).toBeInTheDocument();
		expect(within(problems).getByText("Not allowed")).toBeInTheDocument();
		expect(screen.getByText("Việc 1").closest("tr")).not.toHaveAttribute("data-invalid");
		expect(screen.getByText("Việc 2").closest("tr")).toHaveAttribute("data-invalid");
		const newOptions = screen.getByRole("list", { name: "New options" });
		expect(newOptions).toHaveTextContent("Status");
		expect(newOptions).toHaveTextContent("Doing");

		fireEvent.click(screen.getByRole("button", { name: "Import 1 rows" }));

		await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(importRows).toHaveBeenCalledTimes(2);
		expect(importRows).toHaveBeenLastCalledWith("db1", file, {
			mapping: ["title", "status"],
			dryRun: false,
		});
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ["databases", "db1", "rows"] });
		expect(toast.success).toHaveBeenCalledWith("Imported 1 rows, skipped 1");
	});

	it("renders preview cells by property type", async () => {
		importRows.mockResolvedValueOnce(
			result({
				headers: ["Task", "Status", "Blocked"],
				mapping: ["title", "status", { type: PropertyType.CHECKBOX }],
				suggestedTypes: [null, null, PropertyType.CHECKBOX],
				preview: [["Việc 1", "done", "yes"]],
				newOptions: [],
				errors: [],
			}),
		);
		renderDialog();

		chooseFile();

		const doneBadge = await screen.findByText("done");
		expect(doneBadge.previousElementSibling).toHaveStyle({ backgroundColor: "rgb(0, 128, 0)" });
		expect(screen.getByRole("checkbox", { name: "yes" })).toBeChecked();
	});

	it("colors new options with the color chosen by the server", async () => {
		importRows.mockResolvedValueOnce(
			result({
				headers: ["Task", "Team"],
				mapping: ["title", { type: PropertyType.SELECT }],
				suggestedTypes: [null, PropertyType.SELECT],
				newProperties: [
					{ column: 1, propertyId: "tmp-team", name: "Team", type: PropertyType.SELECT },
				],
				preview: [["Việc 1", "Backend"]],
				newOptions: [{ propertyId: "tmp-team", name: "Backend", color: "#EAB308" }],
				errors: [],
			}),
		);
		renderDialog();

		chooseFile();

		const cell = await screen.findByRole("cell", { name: "Backend" });
		expect(within(cell).getByText("Backend").previousElementSibling).toHaveStyle({
			backgroundColor: "rgb(234, 179, 8)",
		});
		const newOptions = screen.getByRole("list", { name: "New options" });
		expect(within(newOptions).getByText("Backend").previousElementSibling).toHaveStyle({
			backgroundColor: "rgb(234, 179, 8)",
		});
	});

	it("creates a new property for a column with the suggested type", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		importRows
			.mockResolvedValueOnce(
				result({
					headers: ["Task", "Points"],
					mapping: ["title", null],
					suggestedTypes: [null, PropertyType.NUMBER],
					newOptions: [],
					errors: [],
				}),
			)
			.mockResolvedValueOnce(
				result({
					headers: ["Task", "Points"],
					mapping: ["title", { type: PropertyType.NUMBER }],
					suggestedTypes: [null, PropertyType.NUMBER],
					preview: [["Việc 1", "3"]],
					newProperties: [
						{ column: 1, propertyId: "tmp", name: "Points", type: PropertyType.NUMBER },
					],
					newOptions: [],
					errors: [],
					validRows: 1,
					skippedRows: 0,
					totalRows: 1,
				}),
			)
			.mockResolvedValueOnce(result({ createdRows: 1, skippedRows: 0 }));
		const { invalidate } = renderDialog();

		const file = chooseFile();
		expect(await screen.findByLabelText("Property for Points")).toHaveTextContent(
			"Don't import",
		);

		await pick(user, "Property for Points", "+ New property");

		expect(screen.getByLabelText("Type for Points")).toHaveTextContent("Number");
		expect(screen.getByRole("columnheader", { name: "Points" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Checking..." })).toBeDisabled();
		expect(importRows).toHaveBeenCalledTimes(1);

		await act(() => vi.advanceTimersByTimeAsync(800));

		expect(importRows).toHaveBeenCalledTimes(2);
		expect(importRows).toHaveBeenLastCalledWith("db1", file, {
			mapping: ["title", { type: PropertyType.NUMBER }],
			dryRun: true,
		});
		expect(await screen.findByRole("list", { name: "New properties" })).toHaveTextContent(
			"Points · Number",
		);

		await user.click(screen.getByRole("button", { name: "Import 1 rows" }));

		await waitFor(() =>
			expect(invalidate).toHaveBeenCalledWith({ queryKey: ["databases", "db1", "views"] }),
		);
	});

	it("checks once after quick changes and ignores an older answer", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		let answerFirstCheck: (value: ImportDatabaseRowsResult) => void = () => {};
		importRows
			.mockResolvedValueOnce(threeColumns())
			.mockReturnValueOnce(
				new Promise<ImportDatabaseRowsResult>((resolve) => {
					answerFirstCheck = resolve;
				}),
			)
			.mockResolvedValueOnce(threeColumns({ validRows: 2, skippedRows: 0 }));
		renderDialog();

		const file = chooseFile();
		await screen.findByLabelText("Type for Points");

		await pick(user, "Type for Points", "Text");
		await pick(user, "Property for Team", "Don't import");
		await act(() => vi.advanceTimersByTimeAsync(800));

		expect(importRows).toHaveBeenCalledTimes(2);
		expect(importRows).toHaveBeenLastCalledWith("db1", file, {
			mapping: ["title", { type: PropertyType.TEXT }, null],
			dryRun: true,
		});

		await pick(user, "Type for Points", "Number");
		await act(() => vi.advanceTimersByTimeAsync(800));

		expect(importRows).toHaveBeenCalledTimes(3);
		expect(await screen.findByText(/2 of 2 rows are ready to import/)).toBeInTheDocument();

		await act(async () => answerFirstCheck(threeColumns({ validRows: 0, skippedRows: 2 })));

		expect(screen.getByText(/2 of 2 rows are ready to import/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Import 2 rows" })).toBeEnabled();
	});

	it("shows a failed check and keeps the mapping", async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		importRows
			.mockResolvedValueOnce(threeColumns())
			.mockRejectedValueOnce(new Error("Too many requests"));
		renderDialog();

		chooseFile();
		await screen.findByLabelText("Type for Points");

		await pick(user, "Type for Points", "Text");
		await act(() => vi.advanceTimersByTimeAsync(800));

		expect(await screen.findByRole("alert")).toBeInTheDocument();
		expect(screen.getByLabelText("Type for Points")).toHaveTextContent("Text");
		expect(screen.getByRole("button", { name: /^Import \d+ rows$/ })).toBeDisabled();
	});

	it("shows the server error and stays on the file step", async () => {
		importRows.mockRejectedValueOnce(new Error("network"));
		renderDialog();

		chooseFile();

		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't read this file");
		expect(screen.getByLabelText("CSV or Excel file")).toBeInTheDocument();
	});

	it("rejects files over 5 MB without uploading", async () => {
		renderDialog();

		chooseFile(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.csv"));

		expect(await screen.findByRole("alert")).toHaveTextContent("larger than 5 MB");
		expect(importRows).not.toHaveBeenCalled();
	});

	it("disables Import when no row is valid", async () => {
		importRows.mockResolvedValue(result({ validRows: 0, skippedRows: 2 }));
		renderDialog();

		chooseFile();

		expect(await screen.findByRole("button", { name: "Import 0 rows" })).toBeDisabled();
	});
});

describe("PageCsvImportDialog", () => {
	const page = { id: "page-1", title: "Plan", workspace_id: "ws" } as Page;
	const newDatabase = (overrides: Partial<ImportDatabaseRowsResult> = {}) => ({
		...threeColumns({ mapping: ["title", { type: PropertyType.NUMBER }, null], ...overrides }),
		pageId: null,
		databaseId: null,
	});

	const renderPageDialog = (target: "child_page" | "current_page") => {
		const queryClient = new QueryClient();
		const invalidate = vi.spyOn(queryClient, "invalidateQueries");
		render(
			<QueryClientProvider client={queryClient}>
				<PageCsvImportDialog page={page} target={target} open onOpenChange={vi.fn()} />
			</QueryClientProvider>,
		);
		return { invalidate };
	};

	beforeEach(() => {
		importCsvAsDatabase.mockReset();
		push.mockReset();
	});

	it("previews a new database named after the file, then opens the child page", async () => {
		importCsvAsDatabase
			.mockResolvedValueOnce(newDatabase())
			.mockResolvedValueOnce({ ...newDatabase({ createdRows: 1 }), pageId: "page-new", databaseId: "db-new" });
		const { invalidate } = renderPageDialog("child_page");

		const file = chooseFile(new File(["Task,Points,Team"], "tasks.csv", { type: "text/csv" }));

		expect(await screen.findByLabelText("Property for Task")).toHaveTextContent("Task");
		expect(screen.getByRole("heading", { name: "tasks" })).toBeTruthy();
		expect(importCsvAsDatabase).toHaveBeenCalledWith("page-1", file, {
			mapping: null,
			dryRun: true,
			target: "child_page",
		});

		fireEvent.click(screen.getByRole("button", { name: "Import 1 rows" }));

		await waitFor(() => expect(push).toHaveBeenCalledWith("/page/page-new"));
		expect(importCsvAsDatabase).toHaveBeenLastCalledWith("page-1", file, {
			mapping: ["title", { type: PropertyType.NUMBER }, null],
			dryRun: false,
			target: "child_page",
		});
		expect(invalidate).toHaveBeenCalled();
	});

	it("accepts an Excel file and names the new database without .xlsx", async () => {
		importCsvAsDatabase.mockResolvedValueOnce(newDatabase());
		renderPageDialog("child_page");

		expect(screen.getByLabelText("CSV or Excel file")).toHaveAttribute(
			"accept",
			expect.stringContaining(".xlsx"),
		);
		const file = chooseFile(new File(["xlsx"], "Q4 plan.xlsx"));

		expect(await screen.findByRole("heading", { name: "Q4 plan" })).toBeTruthy();
		expect(importCsvAsDatabase).toHaveBeenCalledWith("page-1", file, {
			mapping: null,
			dryRun: true,
			target: "child_page",
		});
	});

	it("stays on the current page when the database is added to it", async () => {
		importCsvAsDatabase
			.mockResolvedValueOnce(newDatabase())
			.mockResolvedValueOnce({ ...newDatabase({ createdRows: 1 }), pageId: "page-1", databaseId: "db-new" });
		renderPageDialog("current_page");

		chooseFile();
		await screen.findByLabelText("Property for Task");
		fireEvent.click(screen.getByRole("button", { name: "Import 1 rows" }));

		await waitFor(() => expect(toast.success).toHaveBeenCalled());
		expect(importCsvAsDatabase.mock.calls[1][2]).toMatchObject({ target: "current_page" });
		expect(push).not.toHaveBeenCalled();
	});
});
