import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	DatabaseViewType,
	PropertyType,
	type Database,
	type DatabaseRow,
	type DatabaseView,
	type DatabaseViewDetail,
} from "@/entities/database/model/database.types";
import { DatabaseViewRenderer } from "@/widgets/database-view/ui/database-view-renderer";
import { ListView } from "@/widgets/database-view/ui/list-view";
import { TableView } from "@/widgets/database-view/ui/table-view";
import { renderWithClient } from "../utils/test-utils";

const mocks = vi.hoisted(() => ({ focusRowId: null as string | null }));

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/widgets/database-view/model/use-quick-add-row", () => ({
	useQuickAddRow: () => ({
		addRow: vi.fn(),
		focusRowId: mocks.focusRowId,
		isPending: false,
	}),
}));
vi.mock("@/widgets/database-view/ui/row-title", () => ({
	RowTitle: ({ row }: { row: DatabaseRow }) => <span>{row.id}</span>,
	RenameRowButton: () => null,
}));
vi.mock("@/widgets/database-view/ui/database-cell", () => ({
	DatabaseCell: () => null,
}));
vi.mock("@/widgets/database-view/ui/row-property-summary", () => ({
	RowPropertySummary: () => null,
}));
vi.mock("@/widgets/database-view/ui/row-actions-menu", () => ({
	RowActionsMenu: () => null,
}));
vi.mock("@/widgets/database-view/ui/row-detail-sheet", () => ({
	RowDetailSheet: () => null,
}));

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;
let observers: ObserverCallback[] = [];

class FakeIntersectionObserver {
	constructor(private readonly callback: ObserverCallback) {}
	observe() {
		observers.push(this.callback);
	}
	disconnect() {
		observers = observers.filter((callback) => callback !== this.callback);
	}
}

const scrollToEnd = () =>
	act(() => {
		[...observers].forEach((callback) => callback([{ isIntersecting: true }]));
	});

const statusProperty = {
	id: "status",
	name: "Status",
	type: PropertyType.STATUS,
	isDefault: false,
	isHideable: true,
	position: "1",
	options: [
		{ id: "todo", name: "Todo", position: "1", color: null },
		{ id: "done", name: "Done", position: "2", color: null },
	],
};

const database = {
	id: "db-1",
	pageId: "page-1",
	properties: [statusProperty],
} as unknown as Database;

const viewDetail = (id = "view-1", groupBy: string | null = null) =>
	({ id, properties: [], groupBy }) as unknown as DatabaseViewDetail;

const makeRows = (count: number, status = "todo", prefix = "row") =>
	Array.from({ length: count }, (_, index) => ({
		id: `${prefix}-${index + 1}`,
		parentRowId: null,
		values: [{ id: `v-${prefix}-${index}`, propertyId: "status", value: status }],
	})) as unknown as DatabaseRow[];

const renderList = (rows: DatabaseRow[], readOnly = true) =>
	renderWithClient(
		<ListView
			database={database}
			viewDetail={viewDetail()}
			rows={rows}
			onOpenRow={vi.fn()}
			readOnly={readOnly}
		/>,
	);

beforeEach(() => {
	observers = [];
	mocks.focusRowId = null;
	vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => vi.unstubAllGlobals());

describe("list view renders rows as the user scrolls", () => {
	it("renders 50 rows, then 50 more each time the end is reached", () => {
		renderList(makeRows(120));
		expect(screen.getAllByRole("listitem")).toHaveLength(50);

		scrollToEnd();
		expect(screen.getAllByRole("listitem")).toHaveLength(100);

		scrollToEnd();
		expect(screen.getAllByRole("listitem")).toHaveLength(120);
		expect(screen.queryByTestId("load-more-rows")).not.toBeInTheDocument();
	});

	it.each([30, 50])("renders all %i rows without a trigger", (count) => {
		renderList(makeRows(count));
		expect(screen.getAllByRole("listitem")).toHaveLength(count);
		expect(screen.queryByTestId("load-more-rows")).not.toBeInTheDocument();
	});

	it("shows a Load more button when the browser cannot observe scrolling", async () => {
		vi.stubGlobal("IntersectionObserver", undefined);
		const user = userEvent.setup();
		renderList(makeRows(120));

		await user.click(screen.getByRole("button", { name: "Load more" }));
		expect(screen.getAllByRole("listitem")).toHaveLength(100);
	});

	it("shows a just-added row that sits past the limit", () => {
		mocks.focusRowId = "row-120";
		renderList(makeRows(120), false);
		expect(screen.getAllByRole("listitem")).toHaveLength(120);
		expect(screen.getByText("row-120")).toBeInTheDocument();
	});
});

describe("table view renders rows as the user scrolls", () => {
	it("renders 50 body rows, then 50 more at the end", () => {
		const { container } = renderWithClient(
			<TableView
				database={database}
				viewId='view-1'
				viewDetail={viewDetail()}
				rows={makeRows(120)}
				mode='readonly'
			/>,
		);
		const bodyRows = () => container.querySelectorAll("tbody tr");
		expect(bodyRows()).toHaveLength(50);

		scrollToEnd();
		expect(bodyRows()).toHaveLength(100);
	});
});

describe("grouped list view", () => {
	it("limits each group on its own", () => {
		const rows = [...makeRows(80, "done", "done"), ...makeRows(10, "todo", "todo")];
		renderWithClient(
			<DatabaseViewRenderer
				database={database}
				view={{ id: "view-1", type: DatabaseViewType.LIST } as unknown as DatabaseView}
				viewDetail={viewDetail("view-1", "status")}
				rows={rows}
				readOnly
			/>,
		);

		const done = screen.getByRole("region", { name: "Done" });
		const todo = screen.getByRole("region", { name: "Todo" });
		expect(within(done).getAllByRole("listitem")).toHaveLength(50);
		expect(within(done).getByTestId("load-more-rows")).toBeInTheDocument();
		expect(within(todo).getAllByRole("listitem")).toHaveLength(10);
		expect(within(todo).queryByTestId("load-more-rows")).not.toBeInTheDocument();
	});
});
