import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DatabaseViewType } from "@/entities/database/model/database.types";
import {
	useCreateDatabaseBlock,
	useTransformToDatabaseBlock,
} from "@/entities/page-block/model/page-block.mutations";
import { renderWithClient } from "../utils/test-utils";

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock("@/shared/api/api-client", () => ({ default: http, refreshAccessToken: vi.fn() }));

function Create({ viewType }: { viewType: DatabaseViewType }) {
	const create = useCreateDatabaseBlock();
	return <button type='button' onClick={() => create.mutate({ pageId: "page-1", viewType })}>{create.status}</button>;
}

function Transform({ viewType }: { viewType: DatabaseViewType }) {
	const transform = useTransformToDatabaseBlock();
	return <button type='button' onClick={() => transform.mutate({ pageId: "page-1", blockId: "block-1", viewType })}>{transform.status}</button>;
}

const STATUS = ["/databases/db-1/properties", { name: "Status", type: "STATUS" }];

beforeEach(() => {
	vi.resetAllMocks();
	http.post.mockImplementation(async (url: string) => ({
		data: { data: { id: url.endsWith("/databases") ? "db-1" : url.endsWith("/views") ? "view-1" : "block-1" } },
	}));
	http.patch.mockResolvedValue({ data: { data: { id: "block-1" } } });
});

it("opens the database made from a block that was collapsed before", async () => {
	renderWithClient(<Transform viewType={DatabaseViewType.TABLE} />);
	await userEvent.click(screen.getByRole("button"));
	await waitFor(() => expect(http.patch).toHaveBeenCalledWith("/pageBlock/block-1", expect.objectContaining({ is_open: true }), expect.anything()));
});

describe.each([["a new block", Create], ["a text block turned into a database", Transform]])("%s", (_name, Block) => {
	async function run(viewType: DatabaseViewType) {
		renderWithClient(<Block viewType={viewType} />);
		await userEvent.click(screen.getByRole("button"));
		await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("success"));
		return http.post.mock.calls.map(([url, body]) => [url, body]);
	}

	it("gives a board its Status before the view that lists its properties", async () => {
		const calls = await run(DatabaseViewType.BOARD);
		expect(calls.slice(1, 3)).toEqual([STATUS, ["/databases/db-1/views", { name: "Board", type: "BOARD" }]]);
	});

	it.each([DatabaseViewType.TABLE, DatabaseViewType.LIST, DatabaseViewType.CALENDAR])("adds no Status to a %s", async (viewType) => {
		const calls = await run(viewType);
		expect(calls[1][0]).toBe("/databases/db-1/views");
		expect(calls).not.toContainEqual(STATUS);
	});
});
