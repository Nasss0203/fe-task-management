import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SignUp from "@/features/auth/ui/sign-up-page";
import { renderWithIntl } from "../utils/render-with-intl";

const { register } = vi.hoisted(() => ({ register: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/auth/model/use-auth", () => ({
	useRegister: () => ({ mutate: register, isPending: false }),
}));

function submit(email: string) {
	renderWithIntl(<SignUp />, { locale: "en" });
	fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
	fireEvent.change(screen.getByLabelText("Username"), {
		target: { value: "long-email" },
	});
	fireEvent.change(screen.getByLabelText("Password"), {
		target: { value: "password123" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
}

describe("SignUp email limit", () => {
	beforeEach(() => {
		register.mockReset();
	});

	it("submits an email with 255 characters", async () => {
		const email = `${"a".repeat(246)}@test.com`;
		submit(email);

		await waitFor(() => expect(register).toHaveBeenCalledOnce());
		expect(register.mock.calls[0][0]).toMatchObject({ email });
	});

	it("rejects an email with 256 characters", async () => {
		submit(`${"a".repeat(247)}@test.com`);

		expect(
			await screen.findByText("Email must not exceed 255 characters."),
		).toBeInTheDocument();
		expect(register).not.toHaveBeenCalled();
	});
});
