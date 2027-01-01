import { devices, type Page } from "@playwright/test";
import { APP_URL } from "../support/environment";
import { type Account, expect, readData, test } from "../support/fixtures";

const PNG = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
	"base64",
);
const COVER_URL = `data:image/png;base64,${PNG.toString("base64")}`;

async function replaceImageStorage(page: Page, account: Account) {
	const requests: string[] = [];
	let coverUrl: string | null = null;

	await page.route("**/creators/me/profile**", async (route) => {
		const method = route.request().method();
		const isImage = route.request().url().includes("/images/");
		if (isImage) {
			requests.push(method);
			coverUrl = method === "PUT" ? COVER_URL : null;
		} else if (method !== "GET") {
			return route.continue();
		}
		const profile = await readData<Record<string, unknown>>(
			await account.api.get("creators/me/profile"),
		);
		return route.fulfill({
			headers: {
				"access-control-allow-origin": APP_URL,
				"access-control-allow-credentials": "true",
			},
			json: { data: { ...profile, cover_url: coverUrl } },
		});
	});

	return requests;
}

test("leads a new creator to the profile first, then manages images on the image itself", async ({
	browser,
	outsider,
}) => {
	const page = await outsider.context.newPage();
	const imageRequests = await replaceImageStorage(page, outsider);
	await page.goto("/creator/profile");

	const create = page.getByRole("button", { name: "Create profile" });
	await expect(create).toHaveCount(1);
	await expect(create).toBeInViewport();
	await page.getByLabel("Display name").fill("Nam");

	await page.setViewportSize({ width: 390, height: 500 });
	const lockedCover = page
		.getByRole("button", { name: "Create your profile first to upload images." })
		.last();
	await lockedCover.scrollIntoViewIfNeeded();
	await expect(create).not.toBeInViewport();
	await lockedCover.click();
	await expect(create).toBeFocused();
	await expect(create).toBeInViewport({ ratio: 1 });
	await expect(page.getByRole("status")).toBeInViewport();
	await expect(page.getByLabel("Display name")).toHaveValue("Nam");
	await page.setViewportSize({ width: 1280, height: 720 });

	await create.click();
	await expect(page.getByText("Saved", { exact: true })).toBeInViewport();
	await expect(create).toHaveCount(0);
	expect(imageRequests).toEqual([]);

	const cover = page.locator("div.group\\/tile").last();
	const overlay = cover.locator("> div").last();
	await page.mouse.move(0, 0);
	await expect(overlay).toHaveCSS("opacity", "0");
	await cover.hover();
	await expect(overlay).toHaveCSS("opacity", "1");
	await expect(cover.getByRole("button", { name: "Remove cover image" })).toHaveCount(0);

	const chooser = page.waitForEvent("filechooser");
	await cover.click();
	await (await chooser).setFiles({ name: "cover.png", mimeType: "image/png", buffer: PNG });
	await expect(cover.locator("img")).toHaveAttribute("src", COVER_URL);

	let pickerOpened = false;
	page.on("filechooser", () => {
		pickerOpened = true;
	});
	await cover.hover();
	await cover.getByRole("button", { name: "Remove cover image" }).click();
	await expect(cover.getByText("No cover image")).toBeVisible();
	expect(pickerOpened).toBe(false);
	expect(imageRequests).toEqual(["PUT", "DELETE"]);
	await page.close();

	const touchContext = await browser.newContext({
		...devices["Pixel 7"],
		baseURL: APP_URL,
		locale: "en-US",
		storageState: await outsider.context.storageState(),
	});
	const phone = await touchContext.newPage();
	const phoneRequests = await replaceImageStorage(phone, outsider);
	await phone.goto("/creator/profile");
	const phoneCover = phone.locator("div.group\\/tile").last();
	const firstPick = phone.waitForEvent("filechooser");
	await phoneCover.tap();
	await (await firstPick).setFiles({ name: "cover.png", mimeType: "image/png", buffer: PNG });
	await expect(phoneCover.locator("img")).toHaveAttribute("src", COVER_URL);

	const secondPick = phone.waitForEvent("filechooser");
	const { width } = (await phoneCover.boundingBox())!;
	await phoneCover.tap({ position: { x: width - 22, y: 22 } });
	await secondPick;
	expect(phoneRequests).toEqual(["PUT"]);
	await phone.getByRole("button", { name: "Remove cover image" }).tap();
	await expect(phoneCover.getByText("No cover image")).toBeVisible();
	await outsider.context.addCookies(await touchContext.cookies());
	await touchContext.close();
});
