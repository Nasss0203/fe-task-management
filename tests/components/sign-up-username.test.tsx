import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SignUp from "@/features/auth/ui/sign-up-page";
import { renderWithIntl } from "../utils/render-with-intl";

const { register } = vi.hoisted(() => ({ register: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/auth/model/use-auth", () => ({
	useRegister: () => ({ mutate: register, isPending: false }),
}));

function submit(username: string) {
	renderWithIntl(<SignUp />, { locale: "vi" });
	fireEvent.change(screen.getByLabelText("Email"), {
		target: { value: "nam@example.test" },
	});
	fireEvent.change(screen.getByLabelText("Tên đăng nhập"), {
		target: { value: username },
	});
	fireEvent.change(screen.getByLabelText("Mật khẩu"), {
		target: { value: "password123" },
	});
	fireEvent.submit(document.getElementById("sign-up-form")!);
}

describe("SignUp username", () => {
	beforeEach(() => {
		register.mockReset();
	});

	it.each(["12345", "123_456"])("rejects %s", async (username) => {
		submit(username);

		expect(
			await screen.findByText("Tên đăng nhập phải có ít nhất một chữ cái."),
		).toBeInTheDocument();
		expect(register).not.toHaveBeenCalled();
	});

	it.each(["nam123", "Nguyễn Nam"])("accepts %s", async (username) => {
		submit(username);

		await waitFor(() => expect(register).toHaveBeenCalledOnce());
		expect(register.mock.calls[0][0]).toMatchObject({ username });
	});
});
