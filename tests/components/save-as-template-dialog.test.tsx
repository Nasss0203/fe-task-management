import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, expect, it, vi } from "vitest";

import { SaveAsTemplateDialog } from "@/features/page/save-as-template";
import instance from "@/shared/api/api-client";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
	vi.restoreAllMocks();
	router.push.mockReset();
});

it("opens the new template from the success toast", async () => {
	const post = vi.spyOn(instance, "post").mockResolvedValue({
		data: {
			statusCode: 201,
			message: "Create template",
			data: {
				template: { id: "tpl-1", name: "Roadmap" },
				version: { id: "ver-1", template_id: "tpl-1", version_number: 1 },
			},
		},
	});
	const user = userEvent.setup();

	render(
		<QueryClientProvider client={new QueryClient()}>
			<SaveAsTemplateDialog
				page={{ id: "page-1", title: "Roadmap", icon: null }}
				open
				onOpenChange={vi.fn()}
			/>
			<Toaster />
		</QueryClientProvider>,
	);

	await user.click(screen.getByRole("button", { name: "Save template" }));
	const manage = await screen.findByText("Manage template");
	manage.click();

	expect(post).toHaveBeenCalledWith("/templates/from-page/page-1", {
		name: "Roadmap",
		description: null,
		visibility: "PRIVATE",
	});
	expect(router.push).toHaveBeenCalledWith("/creator/templates/tpl-1");
});
