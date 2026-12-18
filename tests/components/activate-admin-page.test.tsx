import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ActivateAdminPage from "@/features/auth/ui/activate-admin-page";

const mocks = vi.hoisted(() => ({
	mutate: vi.fn(),
	push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams({ token: "token-1" }),
	useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
}));

vi.mock("@/features/auth/model/use-auth", () => ({
	useVerifyActivationToken: () => ({
		data: { email: "new.admin@example.test", username: "new.admin" },
		isLoading: false,
		isError: false,
	}),
	useActivateAdmin: () => ({ mutate: mocks.mutate, isPending: false }),
}));

describe("ActivateAdminPage", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.mutate.mockImplementation((_input, options) => options.onSuccess());
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	const activate = async () => {
		render(<ActivateAdminPage />);
		fireEvent.change(await screen.findByLabelText("New password"), {
			target: { value: "Admin#2026" },
		});
		fireEvent.change(screen.getByLabelText("Confirm password"), {
			target: { value: "Admin#2026" },
		});
		fireEvent.click(screen.getByRole("button", { name: /Activate/ }));
		await waitFor(() =>
			expect(screen.getByText("Activation successful!")).toBeInTheDocument(),
		);
	};

	it("sends the activated admin to the admin console instead of the app", async () => {
		vi.stubEnv("NEXT_PUBLIC_ADMIN_URL", "https://admin.example.test/");

		await activate();

		expect(mocks.mutate).toHaveBeenCalledWith(
			{ token: "token-1", password: "Admin#2026" },
			expect.any(Object),
		);
		expect(
			screen.getByRole("link", { name: "Open admin console" }),
		).toHaveAttribute("href", "https://admin.example.test/login");
		expect(mocks.push).not.toHaveBeenCalled();
	});

	it("falls back to the sign-in page when the admin console address is not set", async () => {
		vi.stubEnv("NEXT_PUBLIC_ADMIN_URL", "");

		await activate();

		expect(
			screen.getByRole("link", { name: "Open admin console" }),
		).toHaveAttribute("href", "/sign-in");
	});
});
