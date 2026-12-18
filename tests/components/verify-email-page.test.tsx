import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import VerifyEmailPage from "@/features/auth/ui/verify-email-page";

const mocks = vi.hoisted(() => ({
	token: "token-1" as string | null,
	mutate: vi.fn(),
	replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(mocks.token ? { token: mocks.token } : {}),
	useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));

vi.mock("@/features/auth/model/use-auth", () => ({
	useVerifyEmail: () => ({ mutate: mocks.mutate }),
}));

describe("VerifyEmailPage", () => {
	beforeEach(() => {
		vi.resetAllMocks();
		mocks.token = "token-1";
	});

	it("shows success and a link into the app when verifying signs the user in", async () => {
		mocks.mutate.mockImplementation((_input, options) =>
			options.onSuccess({ id: "user-1" }),
		);
		render(<VerifyEmailPage />);

		expect(await screen.findByText("Verification successful!")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Open Taskmanly" })).toHaveAttribute("href", "/");
		expect(mocks.replace).not.toHaveBeenCalled();
		expect(mocks.mutate).toHaveBeenCalledWith({ token: "token-1" }, expect.any(Object));
	});

	it("asks the user to sign in when no session comes back", async () => {
		mocks.mutate.mockImplementation((_input, options) => options.onSuccess(undefined));
		render(<VerifyEmailPage />);

		expect(await screen.findByText("Verification successful!")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Sign in now" })).toHaveAttribute("href", "/sign-in");
	});

	it("keeps the error card for a bad link", async () => {
		mocks.mutate.mockImplementation((_input, options) => options.onError(new Error("expired")));
		render(<VerifyEmailPage />);

		expect(await screen.findByText("Verification failed")).toBeInTheDocument();
	});
});
