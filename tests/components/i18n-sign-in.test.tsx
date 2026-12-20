import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SignIn from "@/features/auth/ui/sign-in-page";
import { renderWithIntl } from "../utils/render-with-intl";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/auth/model/use-auth", () => ({
	useLogin: () => ({ mutate: vi.fn(), isPending: false }),
	useResendVerification: () => ({ mutate: vi.fn() }),
}));

describe("SignIn locale", () => {
	it.each([["en", "Sign in"], ["vi", "Đăng nhập"]] as const)("renders in %s", (locale, title) => {
		renderWithIntl(<SignIn />, { locale });
		expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: title })).toBeInTheDocument();
	});
});
