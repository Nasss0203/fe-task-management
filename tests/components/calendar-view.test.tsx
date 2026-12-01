import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useImperativeHandle, type Ref } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { browserTimeZone } from "@/entities/database/lib/date-value";
import {
	PropertyType,
	type Database,
	type DatabaseProperty,
	type DatabaseRow,
} from "@/entities/database/model/database.types";
import { CalendarView } from "@/widgets/database-view/ui/calendar-view";
import { renderWithClient } from "../utils/test-utils";

interface CalendarProps {
	events: {
		id: string;
		title: string;
		start: string;
		end?: string;
		allDay: boolean;
		extendedProps: { timeZone?: string; meta: Record<string, unknown> };
	}[];
	editable: boolean;
	droppable: boolean;
	selectable: boolean;
	datesSet: (info: unknown) => void;
	select: (info: unknown) => void;
	eventChange: (info: unknown) => void;
	eventDragStart: () => void;
	eventDragStop: (info: unknown) => void;
	drop: (info: unknown) => void;
	eventClick: (info: unknown) => void;
}

const mocks = vi.hoisted(() => ({
	toastError: vi.fn(),
	calendar: { today: vi.fn(), prev: vi.fn(), next: vi.fn(), unselect: vi.fn() },
	draggable: vi.fn(),
	destroyDraggable: vi.fn(),
	api: {
		getPeople: vi.fn(),
		createRow: vi.fn(),
		setRowValue: vi.fn(),
		clearRowValue: vi.fn(),
		addProperty: vi.fn(),
	},
}));
let calendar: CalendarProps;

vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
	usePathname: () => "/",
	useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/entities/database/api/database.api", () => ({
	databaseApi: mocks.api,
}));
vi.mock("@fullcalendar/react", () => ({
	default: function FullCalendar({
		ref,
		...props
	}: CalendarProps & { ref: Ref<unknown> }) {
		useImperativeHandle(ref, () => ({ getApi: () => mocks.calendar }));
		calendar = props;
		return <div data-date='2026-12-10'>Calendar grid</div>;
	},
}));
vi.mock("@fullcalendar/react/interaction", () => ({
	default: {},
	Draggable: class {
		constructor(...args: unknown[]) {
			mocks.draggable(...args);
		}
		destroy = mocks.destroyDraggable;
	},
}));

const property = (
	id: string,
	type: PropertyType,
	options: string[] = [],
): DatabaseProperty => ({
	id,
	name: id[0].toUpperCase() + id.slice(1),
	type,
	isDefault: false,
	isHideable: true,
	position: "1",
	options: options.map((option, index) => ({
		id: option,
		name: option,
		position: String(index),
		color: null,
	})),
});

const title = property("title", PropertyType.TITLE);
const due = property("due", PropertyType.DATE);
const start = property("start", PropertyType.DATE);

const row = (id: string, values: Record<string, unknown>): DatabaseRow => ({
	id,
	databaseId: "db-1",
	values: Object.entries(values).map(([propertyId, value]) => ({
		id: `${id}-${propertyId}`,
		propertyId,
		value,
	})),
});

const onOpenRow = vi.fn();

function renderCalendar({
	properties = [title, due],
	rows = [],
	readOnly = false,
}: {
	properties?: DatabaseProperty[];
	rows?: DatabaseRow[];
	readOnly?: boolean;
} = {}) {
	const database: Database = {
		id: "db-1",
		pageId: "page-1",
		name: "Plan",
		properties,
	};
	return renderWithClient(
		<CalendarView
			database={database}
			rows={rows}
			onOpenRow={onOpenRow}
			readOnly={readOnly}
		/>,
	);
}

beforeEach(() => {
	vi.resetAllMocks();
	mocks.api.getPeople.mockResolvedValue([]);
	mocks.api.setRowValue.mockResolvedValue({});
	mocks.api.clearRowValue.mockResolvedValue(undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("a calendar without a date property", () => {
	it("adds a Date property with a name that is not used yet", async () => {
		const user = userEvent.setup();
		mocks.api.addProperty.mockRejectedValue(new Error("Forbidden"));
		renderCalendar({
			properties: [title, property("date", PropertyType.TEXT)],
		});
		await user.click(screen.getByRole("button", { name: "Add Date property" }));
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Couldn't add property"),
		);
		const [databaseId, input] = mocks.api.addProperty.mock.calls[0];
		expect(databaseId).toBe("db-1");
		expect(input.type).toBe("DATE");
		expect(input.name).toMatch(/^Date .+/);
	});

	it("only explains the problem to a viewer", () => {
		renderCalendar({ properties: [title], readOnly: true });
		expect(
			screen.getByText("Ask someone who can edit this page to add one."),
		).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});

describe("showing rows", () => {
	it.each([
		["one day", { start: "2026-12-10" }, "2026-12-10", undefined],
		["a range over the new year", { start: "2026-12-30", end: "2026-12-31" }, "2026-12-30", "2027-01-01"],
		["the same start and end", { start: "2026-12-10", end: "2026-12-10" }, "2026-12-10", undefined],
		["an end before the start", { start: "2026-12-10", end: "2026-12-09" }, "2026-12-10", undefined],
	])("shows %s as an all-day event", (_name, value, expectedStart, expectedEnd) => {
		renderCalendar({ rows: [row("a", { title: "Launch", due: value })] });
		expect(calendar.events).toHaveLength(1);
		expect(calendar.events[0]).toMatchObject({
			id: "a",
			title: "Launch",
			start: expectedStart,
			allDay: true,
		});
		expect(calendar.events[0].end).toBe(expectedEnd);
	});

	it.each([
		["a later end", "2026-12-10T10:30", "2026-12-10T10:30"],
		["an earlier end", "2026-12-10T08:00", undefined],
		["an end without a time", "2026-12-11", undefined],
		["no end", undefined, undefined],
	])("keeps the time and time zone for %s", (_name, end, expectedEnd) => {
		renderCalendar({
			rows: [
				row("a", {
					due: { start: "2026-12-10T09:00", end, timeZone: "Asia/Tokyo" },
				}),
			],
		});
		expect(calendar.events[0]).toMatchObject({
			title: "Untitled",
			start: "2026-12-10T09:00",
			allDay: false,
			extendedProps: { timeZone: "Asia/Tokyo" },
		});
		expect(calendar.events[0].end).toBe(expectedEnd);
	});

	it("gives each event its status, people and other filled properties", async () => {
		mocks.api.getPeople.mockResolvedValue([
			{ user_id: "user-1", full_name: "An", avatar_url: null },
			{ user_id: "user-2", full_name: "Bình", avatar_url: null },
		]);
		renderCalendar({
			properties: [
				title,
				due,
				property("status", PropertyType.STATUS, ["todo", "done"]),
				property("owner", PropertyType.PERSON),
				property("reviewer", PropertyType.PERSON),
				property("tags", PropertyType.MULTI_SELECT, ["web", "api"]),
				property("notes", PropertyType.TEXT),
				property("empty", PropertyType.TEXT),
			],
			rows: [
				row("a", {
					title: "Launch",
					due: { start: "2026-12-10" },
					status: "done",
					owner: ["user-2"],
					reviewer: ["user-1"],
					tags: ["api"],
					notes: "Check twice",
				}),
			],
		});
		const meta = () => calendar.events[0].extendedProps.meta;
		await waitFor(() =>
			expect(meta().people).toMatchObject({
				label: "Owner",
				list: [{ full_name: "Bình" }],
			}),
		);
		expect(meta().status).toMatchObject({ option: { id: "done" } });
		expect(meta().fields).toEqual([
			{ id: "reviewer", label: "Reviewer", text: "An" },
			expect.objectContaining({
				id: "tags",
				options: [expect.objectContaining({ id: "api" })],
			}),
			{ id: "notes", label: "Notes", text: "Check twice" },
		]);
	});

	it("can use another date property and saves changes to it", async () => {
		const user = userEvent.setup();
		renderCalendar({
			properties: [title, due, start],
			rows: [
				row("a", {
					due: { start: "2026-12-10" },
					start: { start: "2026-12-01" },
				}),
			],
		});
		expect(calendar.events[0].start).toBe("2026-12-10");
		await user.selectOptions(screen.getByRole("combobox", { name: "By" }), "Start");
		expect(calendar.events[0].start).toBe("2026-12-01");

		const item = document.createElement("button");
		item.dataset.rowId = "a";
		act(() => calendar.drop({ dateStr: "2026-12-05", draggedEl: item }));
		await waitFor(() =>
			expect(mocks.api.setRowValue).toHaveBeenCalledWith("a", "start", {
				start: "2026-12-05",
			}),
		);
	});

	it("shows the month and moves between months", async () => {
		const user = userEvent.setup();
		renderCalendar();
		act(() => calendar.datesSet({ view: { title: "December 2026" } }));
		expect(screen.getByRole("heading", { name: "December 2026" })).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Today" }));
		await user.click(screen.getByRole("button", { name: "Previous month" }));
		await user.click(screen.getByRole("button", { name: "Next month" }));
		expect(mocks.calendar.today).toHaveBeenCalledTimes(1);
		expect(mocks.calendar.prev).toHaveBeenCalledTimes(1);
		expect(mocks.calendar.next).toHaveBeenCalledTimes(1);
	});

	it("opens a clicked event instead of following a link", () => {
		renderCalendar({ rows: [row("a", { due: { start: "2026-12-10" } })] });
		const preventDefault = vi.fn();
		act(() =>
			calendar.eventClick({ event: { id: "a" }, jsEvent: { preventDefault } }),
		);
		expect(preventDefault).toHaveBeenCalled();
		expect(onOpenRow).toHaveBeenCalledWith("a");
	});
});

describe("changing dates", () => {
	const change = (event: Record<string, unknown>, revert = vi.fn()) => {
		act(() =>
			calendar.eventChange({
				event: { id: "a", endStr: "", extendedProps: {}, ...event },
				revert,
			}),
		);
		return revert;
	};

	it.each([
		["one day", "2026-12-10", "", { start: "2026-12-10" }],
		["one day with an exclusive end", "2026-12-10", "2026-12-11", { start: "2026-12-10" }],
		["a range", "2026-12-30", "2027-01-02", { start: "2026-12-30", end: "2027-01-01" }],
	])("saves %s with an inclusive end", async (_name, startStr, endStr, value) => {
		renderCalendar();
		const revert = change({ allDay: true, startStr, endStr });
		await waitFor(() =>
			expect(mocks.api.setRowValue).toHaveBeenCalledWith("a", "due", value),
		);
		expect(revert).not.toHaveBeenCalled();
	});

	it("keeps the event's time zone, or uses the browser's", async () => {
		renderCalendar();
		change({
			allDay: false,
			startStr: "2026-12-10T09:00:00+07:00",
			endStr: "2026-12-10T10:00:00+07:00",
			extendedProps: { timeZone: "Asia/Tokyo" },
		});
		await waitFor(() =>
			expect(mocks.api.setRowValue).toHaveBeenLastCalledWith("a", "due", {
				start: "2026-12-10T09:00",
				end: "2026-12-10T10:00",
				timeZone: "Asia/Tokyo",
			}),
		);
		change({ allDay: false, startStr: "2026-12-11T09:00:00+07:00" });
		await waitFor(() =>
			expect(mocks.api.setRowValue).toHaveBeenLastCalledWith("a", "due", {
				start: "2026-12-11T09:00",
				timeZone: browserTimeZone(),
			}),
		);
	});

	it("puts the event back when saving fails", async () => {
		mocks.api.setRowValue.mockRejectedValue(new Error("Forbidden"));
		renderCalendar();
		const revert = change({ allDay: true, startStr: "2026-12-10" });
		await waitFor(() => expect(revert).toHaveBeenCalledTimes(1));
		expect(mocks.toastError).toHaveBeenCalledWith("Couldn't update date");
	});

	it("clears the date only when the event is dropped on the tray", async () => {
		renderCalendar({ rows: [row("a", { due: { start: "2026-12-10" } })] });
		vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
			new DOMRect(0, 100, 200, 40),
		);
		act(() => calendar.eventDragStart());
		act(() =>
			calendar.eventDragStop({
				event: { id: "a" },
				jsEvent: { clientX: 50, clientY: 141 },
			}),
		);
		act(() =>
			calendar.eventDragStop({
				event: { id: "b" },
				jsEvent: { clientX: 50, clientY: 120 },
			}),
		);
		await waitFor(() =>
			expect(mocks.api.clearRowValue).toHaveBeenCalledWith("b", "due"),
		);
		expect(mocks.api.clearRowValue).toHaveBeenCalledTimes(1);
		expect(mocks.api.setRowValue).not.toHaveBeenCalled();
	});

	it("ignores a dropped element that is not a row", async () => {
		renderCalendar();
		const item = document.createElement("div");
		act(() => calendar.drop({ dateStr: "2026-12-05", draggedEl: item }));
		item.dataset.rowId = "a";
		act(() => calendar.drop({ dateStr: "2026-12-06", draggedEl: item }));
		await waitFor(() =>
			expect(mocks.api.setRowValue).toHaveBeenCalledWith("a", "due", {
				start: "2026-12-06",
			}),
		);
		expect(mocks.api.setRowValue).toHaveBeenCalledTimes(1);
	});
});

describe("rows without a date", () => {
	const undated = Array.from({ length: 10 }, (_, index) =>
		row(`row-${index + 1}`, { title: `Idea ${index + 1}`, due: null }),
	);

	it("shows eight rows first, then all of them", async () => {
		const user = userEvent.setup();
		renderCalendar({ rows: undated });
		expect(calendar.events).toEqual([]);
		expect(screen.getAllByRole("button", { name: /^Idea/ })).toHaveLength(8);
		await user.click(screen.getByRole("button", { name: "+2 more" }));
		expect(screen.getAllByRole("button", { name: /^Idea/ })).toHaveLength(10);
		await user.click(screen.getByRole("button", { name: /^No date/ }));
		expect(screen.getAllByRole("button", { name: /^Idea/ })).toHaveLength(8);
		await user.click(screen.getByRole("button", { name: "Idea 2" }));
		expect(onOpenRow).toHaveBeenCalledWith("row-2");
	});

	it("lets editors drag rows without creating extra events", () => {
		const { unmount } = renderCalendar({ rows: undated });
		expect(mocks.draggable).toHaveBeenCalledTimes(1);
		const [, options] = mocks.draggable.mock.calls[0];
		expect(
			options.eventData(screen.getByRole("button", { name: "Idea 1" })),
		).toEqual({ title: "Idea 1", create: false });
		unmount();
		expect(mocks.destroyDraggable).toHaveBeenCalledTimes(1);
	});

	it("does not let a viewer change or create anything", () => {
		renderCalendar({ rows: undated, readOnly: true });
		expect(calendar).toMatchObject({
			editable: false,
			droppable: false,
			selectable: false,
		});
		expect(mocks.draggable).not.toHaveBeenCalled();
	});

	it("says when a viewer has no rows without a date", () => {
		renderCalendar({ readOnly: true });
		expect(screen.getByText("No undated rows")).toBeInTheDocument();
	});
});

describe("creating a row from the calendar", () => {
	const select = (startStr: string, endStr: string) =>
		act(() => calendar.select({ startStr, endStr }));

	it("creates nothing until the name and dates are confirmed", async () => {
		const user = userEvent.setup();
		mocks.api.createRow.mockResolvedValue(row("new", {}));
		renderCalendar();
		select("2026-12-10", "2026-12-12");
		expect(mocks.api.createRow).not.toHaveBeenCalled();

		await user.type(await screen.findByRole("textbox", { name: "Name" }), " Launch {Enter}");
		await waitFor(() =>
			expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument(),
		);
		expect(mocks.api.createRow).toHaveBeenCalledWith("db-1", null);
		expect(mocks.api.setRowValue.mock.calls).toEqual([
			["new", "due", { start: "2026-12-10", end: "2026-12-11" }],
			["new", "title", "Launch"],
		]);
		expect(mocks.calendar.unselect).toHaveBeenCalled();
	});

	it("does not save a blank name", async () => {
		const user = userEvent.setup();
		mocks.api.createRow.mockResolvedValue(row("new", {}));
		renderCalendar();
		select("2026-12-10", "2026-12-11");
		await user.type(await screen.findByRole("textbox", { name: "Name" }), "   ");
		await user.click(screen.getByRole("button", { name: "Create" }));
		await waitFor(() =>
			expect(mocks.api.setRowValue.mock.calls).toEqual([
				["new", "due", { start: "2026-12-10" }],
			]),
		);
	});

	it("keeps the form and its text when creating fails", async () => {
		const user = userEvent.setup();
		mocks.api.createRow.mockRejectedValue(new Error("Forbidden"));
		renderCalendar();
		select("2026-12-10", "2026-12-11");
		await user.type(await screen.findByRole("textbox", { name: "Name" }), "Launch{Enter}");
		await waitFor(() =>
			expect(mocks.toastError).toHaveBeenCalledWith("Couldn't add row"),
		);
		expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Launch");
	});

	it("closes without creating a row on Cancel", async () => {
		const user = userEvent.setup();
		renderCalendar();
		select("2026-12-10", "2026-12-11");
		await user.click(await screen.findByRole("button", { name: "Cancel" }));
		await waitFor(() =>
			expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument(),
		);
		expect(mocks.api.createRow).not.toHaveBeenCalled();
	});

	it("does not open the form for a day outside the grid", () => {
		renderCalendar();
		select("2027-02-01", "2027-02-02");
		expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
	});
});
