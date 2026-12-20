import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import PublicTemplatePreviewPage from "@/app/(preview)/templates/[templateId]/versions/[versionId]/preview/page";
import { PublicSiteView } from "@/app/(public)/public/[subdomain]/[[...path]]/public-site-view";
import { buildPublicSiteMetadata } from "@/entities/public-site/lib/public-site-metadata";
import type { PublicNavigationPage, PublicSitePage } from "@/entities/public-site/model/public-site.types";
import type { Locale } from "@/i18n/config";
import { TemplatesSection } from "@/widgets/landing/templates";
import { PublicEditAccessDialog } from "@/widgets/public-page/ui/PublicEditAccessDialog";
import { renderWithIntl } from "../utils/render-with-intl";

const mocks = vi.hoisted(() => ({
	preview: vi.fn(),
	publicPage: vi.fn(),
	navigation: vi.fn(),
	myRequest: vi.fn(),
	requestAccess: vi.fn(),
	isMobile: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useParams: () => ({ templateId: "t1", versionId: "v1" }),
	useSearchParams: () => new URLSearchParams(),
	usePathname: () => "/templates/t1/versions/v1/preview",
}));
vi.mock("sonner", () => ({
	toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock("@/features/auth", () => ({ useUser: () => ({ user: undefined }) }));
vi.mock("@/features/template-purchase/model/use-buy-template", () => ({
	PurchaseUnderReviewError: class extends Error {},
	useBuyTemplate: () => ({ buy: vi.fn(), isPending: false, error: null }),
}));
vi.mock("@/entities/template/model/template.queries", () => ({
	usePublicTemplatePreview: mocks.preview,
	usePublicTemplate: () => ({
		isPending: false,
		data: { offer_type: "FREE", price_amount: null },
	}),
	useUsableTemplateVersions: () => ({ isPending: false, data: undefined }),
}));
vi.mock("@/features/template-preview/model/sandbox/template-sandbox.store", () => ({
	useTemplateSandboxStore: (select: (state: object) => unknown) =>
		select({ sessionKey: "t1:v1", current: {}, initialize: vi.fn() }),
}));
vi.mock("@/widgets/template-demo-editor/ui/template-demo-editor", () => ({
	TemplateDemoEditor: () => null,
	useResetTemplateDemo: () => vi.fn(),
}));
vi.mock("@/widgets/landing/templates/ui/public-template-gallery", () => ({
	PublicTemplateGallery: () => null,
}));
vi.mock("@/entities/public-site/model/public-site.queries", () => ({
	usePublicPage: mocks.publicPage,
	usePublicSiteNavigation: mocks.navigation,
}));
vi.mock("@/entities/public-site/model/public-site.realtime", () => ({ usePublicPageRealtime: vi.fn() }));
vi.mock("@/shared/hooks/use-mobile", () => ({ useIsMobile: mocks.isMobile }));
vi.mock("@/widgets/page-block/ui/read-only-page-block-renderer", () => ({
	ReadOnlyPageBlockRenderer: () => null,
}));
vi.mock("@/widgets/public-page/ui/PublicPageEditor", () => ({
	PublicPageEditor: () => null,
}));
vi.mock("@/entities/page-access-request/model/page-access-request.queries", () => ({
	useMyPageAccessRequest: mocks.myRequest,
}));
vi.mock("@/entities/page-access-request/model/page-access-request.mutations", () => ({
	useRequestEditAccess: () => ({ mutate: mocks.requestAccess, isPending: false }),
}));

const httpError = (status: number, message?: string) =>
	new AxiosError("private server internals", "ERR_BAD_REQUEST", undefined, undefined, {
		status,
		data: { message },
	} as never);

const site = (overrides: Partial<PublicSitePage> = {}): PublicSitePage => ({
	subdomain: "docs",
	path: "/",
	breadcrumbs: [],
	page: {
		id: "home",
		title: "",
		slug: "home",
		icon: null,
		cover_url: null,
		updated_at: "2026-09-30T23:30:00.000Z",
	},
	blocks: [],
	seo: { title: null, description: null, indexing: false },
	capabilities: { updates_enabled: true, authenticated: true, can_update: true },
	...overrides,
});

const navPage = (
	page_id: string,
	navigation_parent_id: string | null,
	title: string,
	path: string,
): PublicNavigationPage => ({ page_id, navigation_parent_id, title, path, icon: null });

const showSite = (locale: Locale, data = site()) => {
	mocks.publicPage.mockReturnValue({ data });
	return renderWithIntl(<PublicSiteView subdomain='docs' path='/' />, { locale });
};

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
	mocks.isMobile.mockReturnValue(false);
	mocks.navigation.mockReturnValue({ data: { pages: [] } });
	mocks.myRequest.mockReturnValue({ data: null, isLoading: false });
});

afterEach(() => {
	expect(consoleError).not.toHaveBeenCalled();
	consoleError.mockRestore();
	vi.resetAllMocks();
});

describe("templates page hero", () => {
	it.each([
		["en", "Templates for every team and workflow.", "Curated Starter Frameworks"],
		["vi", "Template cho mọi nhóm và quy trình làm việc.", "Bộ khung khởi đầu chọn lọc"],
	] as const)("has one heading in %s", (locale, title, eyebrow) => {
		renderWithIntl(<TemplatesSection />, { locale });
		expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
		expect(screen.getByText(eyebrow)).toBeInTheDocument();
	});
});

describe("template demo", () => {
	const limited = (hiddenContent?: { blocks: number; rows: number }) => ({
		data: { isDemo: true, demoScope: "LIMITED", hiddenContent },
	});

	it.each([
		["en", "Back to template", "Reset demo", "Get template", "You're viewing a demo version of this template."],
		["vi", "Quay lại template", "Đặt lại demo", "Lấy template", "Bạn đang xem bản demo của template này."],
	] as const)("shows the toolbar in %s", (locale, back, reset, get, note) => {
		mocks.preview.mockReturnValue({ data: { isDemo: true, demoScope: "FULL" } });
		renderWithIntl(<PublicTemplatePreviewPage />, { locale });
		expect(screen.getByRole("link", { name: back })).toHaveAttribute("href", "/templates/t1");
		expect(screen.getByRole("button", { name: reset })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: get })).toHaveAttribute("href", "/sign-up");
		expect(screen.getByRole("note")).toHaveTextContent(note);
	});

	it.each([
		["en", { blocks: 1, rows: 2 }, "1 section and 2 rows"],
		["en", { blocks: 2, rows: 0 }, "2 sections"],
		["en", { blocks: 0, rows: 1 }, "1 row"],
		["en", { blocks: 0, rows: 0 }, "some content"],
		["en", undefined, "some content"],
	] as const)("keeps the %s limited note for %j", (locale, hidden, text) => {
		mocks.preview.mockReturnValue(limited(hidden));
		renderWithIntl(<PublicTemplatePreviewPage />, { locale });
		expect(screen.getByRole("note").textContent).toBe(
			`Limited preview · ${text} hidden. Get the template to see everything.`,
		);
	});

	it.each([
		[{ blocks: 1, rows: 2 }, "1 phần và 2 hàng"],
		[{ blocks: 2, rows: 0 }, "2 phần"],
		[{ blocks: 0, rows: 1 }, "1 hàng"],
		[undefined, "một số nội dung"],
	])("translates the limited note for %j", (hidden, text) => {
		mocks.preview.mockReturnValue(limited(hidden));
		renderWithIntl(<PublicTemplatePreviewPage />, { locale: "vi" });
		expect(screen.getByRole("note").textContent).toBe(
			`Bản xem trước giới hạn · đã ẩn ${text}. Lấy template để xem toàn bộ.`,
		);
	});

	it.each([
		["en", 400, "Template preview not found."],
		["en", 404, "Template preview not found."],
		["en", 500, "Unable to load template preview."],
		["vi", 400, "Không tìm thấy bản xem thử của template."],
		["vi", 404, "Không tìm thấy bản xem thử của template."],
		["vi", 500, "Không tải được bản xem thử của template."],
	] as const)("explains in %s that loading failed with %i", (locale, status, text) => {
		mocks.preview.mockReturnValue({ isError: true, error: httpError(status) });
		renderWithIntl(<PublicTemplatePreviewPage />, { locale });
		expect(screen.getByRole("alert")).toHaveTextContent(text);
	});
});

describe("public site", () => {
	it.each([
		["en", "Untitled", "Last updated Sep 30, 2026", "Made with Taskmanly", "Editing", "Open in app", "Pages", "Resize page navigation"],
		["vi", "Không có tiêu đề", "Cập nhật lần cuối 30 thg 9, 2026", "Tạo bằng Taskmanly", "Đang chỉnh sửa", "Mở trong app", "Các page", "Đổi độ rộng danh sách page"],
	] as const)("shows the page frame in %s and keeps the UTC date", (locale, title, updated, made, editing, open, pages, resize) => {
		showSite(locale);
		expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
		for (const text of [updated, made, editing, pages]) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
		expect(screen.getByRole("link", { name: open })).toHaveAttribute("href", "/page/home");
		expect(screen.getByRole("separator", { name: resize })).toBeInTheDocument();
	});

	it("does not parse or translate user titles", async () => {
		const title = "Plan {name} <b>";
		mocks.navigation.mockReturnValue({
			data: {
				pages: [
					navPage("root", null, title, "/"),
					navPage("child", "root", "Child", "/child"),
				],
			},
		});
		const base = site();
		showSite("vi", site({ path: "/other", page: { ...base.page, title } }));
		expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
		expect(screen.getByRole("navigation", { name: "Điều hướng site công khai" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: `Thu gọn ${title}` }));
		expect(screen.getByRole("button", { name: `Mở rộng ${title}` })).toBeInTheDocument();
	});

	it("translates the mobile menu and a navigation failure", async () => {
		mocks.isMobile.mockReturnValue(true);
		mocks.navigation.mockReturnValue({ isError: true });
		showSite("vi");
		await userEvent.click(screen.getByRole("button", { name: "Mở hoặc đóng menu điều hướng" }));
		expect(screen.getByText("Menu điều hướng của site")).toBeInTheDocument();
		expect(screen.getByRole("alert")).toHaveTextContent("Không tải được danh sách page");
	});

	it.each([
		["en", "Loading public page"],
		["vi", "Đang tải page công khai"],
	] as const)("labels the loading state in %s", (locale, label) => {
		mocks.publicPage.mockReturnValue({ isPending: true });
		renderWithIntl(<PublicSiteView subdomain='docs' path='/' />, { locale });
		expect(screen.getByRole("status", { name: label })).toBeInTheDocument();
	});

	it.each([
		["en", "Page not found", "Unable to load page", "Retry"],
		["vi", "Không tìm thấy page", "Không tải được page", "Thử lại"],
	] as const)("separates a missing page from a failure in %s", async (locale, missing, failed, retry) => {
		const refetch = vi.fn();
		mocks.publicPage.mockReturnValue({ isError: true, error: httpError(404) });
		const { unmount } = renderWithIntl(<PublicSiteView subdomain='docs' path='/' />, { locale });
		expect(screen.getByRole("heading", { name: missing })).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		unmount();

		mocks.publicPage.mockReturnValue({ isError: true, error: httpError(500), refetch });
		renderWithIntl(<PublicSiteView subdomain='docs' path='/' />, { locale });
		expect(screen.getByRole("heading", { name: failed })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: retry }));
		expect(refetch).toHaveBeenCalledTimes(1);
	});

	it("only translates the fallback titles in metadata", () => {
		const fallback = { notFound: "Không tìm thấy page", untitled: "Không có tiêu đề" };
		const base = site();
		expect(buildPublicSiteMetadata(null, undefined, fallback)).toMatchObject({
			title: "Không tìm thấy page",
			robots: { index: false, follow: false },
		});
		expect(buildPublicSiteMetadata(base, undefined, fallback).title).toBe("Không có tiêu đề");
		expect(
			buildPublicSiteMetadata({ ...base, page: { ...base.page, title: "Docs" } }, undefined, fallback).title,
		).toBe("Docs");
	});
});

describe("public edit access dialog", () => {
	const open = (locale: Locale, authenticated = true) =>
		renderWithIntl(
			<PublicEditAccessDialog
				pageId='home'
				source={{ subdomain: "docs", path: "/" }}
				authenticated={authenticated}
				open
				onOpenChange={vi.fn()}
			/>,
			{ locale },
		);

	it.each([
		["en", "Sign in to edit", "Sign in", "Cancel"],
		["vi", "Đăng nhập để chỉnh sửa", "Đăng nhập", "Huỷ"],
	] as const)("asks a guest to sign in, in %s", (locale, title, signIn, cancel) => {
		open(locale, false);
		expect(screen.getByRole("dialog", { name: title })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: signIn })).toHaveAttribute(
			"href",
			expect.stringMatching(/^\/sign-in\?next=/),
		);
		expect(screen.getByRole("button", { name: cancel })).toBeInTheDocument();
	});

	it("shows a pending request in Vietnamese", () => {
		mocks.myRequest.mockReturnValue({ data: { id: "r1" }, isLoading: false });
		open("vi");
		expect(screen.getByRole("dialog", { name: "Đã xin quyền chỉnh sửa" })).toBeInTheDocument();
		expect(screen.getByText("Yêu cầu của bạn đang chờ chủ page duyệt.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Đã gửi yêu cầu" })).toBeDisabled();
	});

	it("reports the request result in Vietnamese and keeps the server reason", async () => {
		open("vi");
		await userEvent.click(screen.getByRole("button", { name: "Xin quyền chỉnh sửa" }));
		const { onSuccess, onError } = mocks.requestAccess.mock.calls[0][1];
		onSuccess();
		expect(mocks.toastSuccess).toHaveBeenCalledWith("Đã xin quyền chỉnh sửa");
		onError(new Error("private server internals"));
		expect(mocks.toastError).toHaveBeenLastCalledWith("Không gửi được yêu cầu xin quyền chỉnh sửa.");
		onError(httpError(409, "Already requested"));
		expect(mocks.toastError).toHaveBeenLastCalledWith("Already requested");
	});
});
