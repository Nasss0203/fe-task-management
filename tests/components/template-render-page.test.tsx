import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import InternalTemplateRenderPage from "@/app/internal/template-render/[templateId]/versions/[versionId]/page";

const renderKey = "render-key";
const requestHeaders = vi.hoisted(() => new Headers());
const notFound = vi.hoisted(() =>
	vi.fn(() => {
		throw new Error("NEXT_NOT_FOUND");
	}),
);

vi.mock("next/headers", () => ({
	headers: () => Promise.resolve(requestHeaders),
}));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/features/template-preview", () => ({
	TemplateSnapshotRenderer: ({ template }: { template: { name: string } }) => (
		<h1>{template.name}</h1>
	),
}));

const params = Promise.resolve({ templateId: "template-1", versionId: "version-1" });

function respondWith(status: number, body: unknown) {
	vi.stubGlobal(
		"fetch",
		vi.fn().mockResolvedValue({
			ok: status >= 200 && status < 300,
			status,
			json: () => Promise.resolve(body),
		}),
	);
}

describe("InternalTemplateRenderPage", () => {
	beforeEach(() => {
		vi.stubEnv("TEMPLATE_RENDER_INTERNAL_KEY", renderKey);
		vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.taskmanly.test/api/v1");
		requestHeaders.set("x-template-render-key", renderKey);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
		requestHeaders.delete("x-template-render-key");
	});

	it("marks the page as ready once the template is rendered", async () => {
		respondWith(200, {
			data: { template: { name: "Sprint Board" }, blocks: [], databases: [] },
		});

		const { container, getByRole } = render(
			await InternalTemplateRenderPage({ params }),
		);

		expect(getByRole("heading", { name: "Sprint Board" })).toBeInTheDocument();
		expect(container.querySelectorAll('[data-template-render="ready"]')).toHaveLength(1);
	});

	it("fails without a ready marker when the preview cannot be loaded", async () => {
		respondWith(500, {});

		await expect(InternalTemplateRenderPage({ params })).rejects.toThrow(
			"Failed to load internal template preview: 500",
		);
	});

	it("fails when the render key is not configured", async () => {
		vi.stubEnv("TEMPLATE_RENDER_INTERNAL_KEY", "");

		await expect(InternalTemplateRenderPage({ params })).rejects.toThrow(
			"TEMPLATE_RENDER_INTERNAL_KEY is not configured",
		);
	});

	it("returns not found for a wrong render key", async () => {
		requestHeaders.set("x-template-render-key", "wrong-key!");

		await expect(InternalTemplateRenderPage({ params })).rejects.toThrow(
			"NEXT_NOT_FOUND",
		);
		expect(notFound).toHaveBeenCalled();
	});
});
