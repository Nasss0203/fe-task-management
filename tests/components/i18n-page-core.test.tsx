import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageUnavailable } from "@/entities/page/ui/page-unavailable";
import { uploadButtonLabel } from "@/widgets/page-block-renderer/ui/upload-progress";
import { renderWithIntl } from "../utils/render-with-intl";

describe("page core translations", () => {
	it.each([
		["en", "Page not found", "Back to home"],
		["vi", "Không tìm thấy page", "Về trang chủ"],
	] as const)("renders the unavailable page in %s", (locale, title, back) => {
		renderWithIntl(<PageUnavailable reason='not-found' />, { locale });
		expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: back })).toBeInTheDocument();
	});

	it("keeps English upload labels when no translations are given", () => {
		expect(uploadButtonLabel(true, 40)).toBe("Uploading 40%");
	});
});
