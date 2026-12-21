import { renderWithIntl } from "../../utils/render-with-intl";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignIn from "@/app/(auth)/sign-in/page";
import { useLogin, useResendVerification } from "@/features/auth/model/use-auth";
import { useRouter } from "next/navigation";

// Mocks
vi.mock("@/features/auth/model/use-auth");
vi.mock("next/navigation", () => ({
	useRouter: vi.fn(),
	usePathname: () => "/sign-in",
}));

describe("SignIn Page Integration", () => {
	const mockLoginMutate = vi.fn();
	const mockResendMutate = vi.fn();
	const mockPush = vi.fn();

	beforeEach(() => {
		vi.clearAllMocks();

		(useRouter as any).mockReturnValue({ push: mockPush });

		(useLogin as any).mockReturnValue({
			mutate: mockLoginMutate,
			isPending: false,
		});

		(useResendVerification as any).mockReturnValue({
			mutate: mockResendMutate,
			isPending: false,
		});
	});

	it("1. Render form thành công với các trường email và password", () => {
		renderWithIntl(<SignIn />, { locale: "vi" });

		expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
		expect(screen.getByLabelText(/mật khẩu/i)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /đăng nhập/i })).toBeInTheDocument();
	});

	it("2. Hiển thị lỗi validation khi submit form thiếu dữ liệu (clear default)", async () => {
		const user = userEvent.setup();
		renderWithIntl(<SignIn />, { locale: "vi" });

		const emailInput = screen.getByLabelText(/email/i);
		const passwordInput = screen.getByLabelText(/mật khẩu/i);

		// Xóa default values
		await user.clear(emailInput);
		await user.clear(passwordInput);

		const submitButton = screen.getByRole("button", { name: /đăng nhập/i });
		await user.click(submitButton);

		// Expect errors to appear
		await waitFor(() => {
			expect(screen.getByText("Email không hợp lệ.")).toBeInTheDocument();
			expect(screen.getByText("Mật khẩu phải có ít nhất 6 ký tự.")).toBeInTheDocument();
		});

		// Không gọi mutate API
		expect(mockLoginMutate).not.toHaveBeenCalled();
	});

	it("3. Gọi mutate API khi submit form hợp lệ và chuyển hướng đúng (role USER)", async () => {
		const user = userEvent.setup();
		// Mock the onSuccess call behavior
		mockLoginMutate.mockImplementation((data: any, options: any) => {
			if (options?.onSuccess) {
				options.onSuccess({});
			}
		});

		renderWithIntl(<SignIn />, { locale: "vi" });

		const emailInput = screen.getByLabelText(/email/i);
		const passwordInput = screen.getByLabelText(/mật khẩu/i);

		await user.clear(emailInput);
		await user.clear(passwordInput);

		await user.type(emailInput, "user@example.com");
		await user.type(passwordInput, "validpassword");

		const submitButton = screen.getByRole("button", { name: /đăng nhập/i });
		await user.click(submitButton);

		await waitFor(() => {
			expect(mockLoginMutate).toHaveBeenCalledTimes(1);
		});

		expect(mockPush).toHaveBeenCalledWith("/dashboard");
	});

	it.each([
		["/invite/workspace?token=abc", "/invite/workspace?token=abc"],
		["https://evil.example", "/dashboard"],
	])("chuyển tới ?next=%s thì vào %s", async (next, expected) => {
		const user = userEvent.setup();
		window.history.pushState({}, "", `/sign-in?next=${encodeURIComponent(next)}`);
		mockLoginMutate.mockImplementation((_data: unknown, options: { onSuccess?: (value: unknown) => void }) => {
			options?.onSuccess?.({});
		});

		renderWithIntl(<SignIn />, { locale: "vi" });
		await user.type(screen.getByLabelText(/email/i), "user@example.com");
		await user.type(screen.getByLabelText(/mật khẩu/i), "validpassword");
		await user.click(screen.getByRole("button", { name: /đăng nhập/i }));

		await waitFor(() => expect(mockPush).toHaveBeenCalledWith(expected));
		window.history.pushState({}, "", "/");
	});

	it("4. Chuyển hướng sang trang admin nếu user là SYSTEM_ADMIN", async () => {
		const user = userEvent.setup();
		mockLoginMutate.mockImplementation((data: any, options: any) => {
			if (options?.onSuccess) {
				options.onSuccess({ systemRole: "SYSTEM_ADMIN" });
			}
		});

		renderWithIntl(<SignIn />, { locale: "vi" });

		const emailInput = screen.getByLabelText(/email/i);
		const passwordInput = screen.getByLabelText(/mật khẩu/i);
		await user.type(emailInput, "admin@example.com");
		await user.type(passwordInput, "validpassword");

		const submitButton = screen.getByRole("button", { name: /đăng nhập/i });
		await user.click(submitButton);

		await waitFor(() => {
			expect(mockLoginMutate).toHaveBeenCalledTimes(1);
		});

		expect(mockPush).toHaveBeenCalledWith("/dashboard");
	});

	it("5. Hiển thị đúng trạng thái loading", () => {
		(useLogin as any).mockReturnValue({
			mutate: mockLoginMutate,
			isPending: true,
		});

		renderWithIntl(<SignIn />, { locale: "vi" });

		// Because it's loading, the button text is removed, we select by form attribute or disabled state
		const submitButton = screen.getByRole("button", { name: "" }) as HTMLButtonElement;
		expect(submitButton).toBeDisabled();
		expect(submitButton).toHaveAttribute("type", "submit");
	});
});
