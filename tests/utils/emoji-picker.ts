import { vi } from "vitest";

const ROW_HEIGHT = 36;
const VIEWPORT = { width: 324, height: 300 };

export function stubEmojiPickerLayout() {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
	HTMLElement.prototype.scrollTo = vi.fn();
	vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
		function (this: HTMLElement) {
			return this.hasAttribute("frimousse-viewport")
				? VIEWPORT.height
				: ROW_HEIGHT;
		},
	);
	vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(
		VIEWPORT.width,
	);
}
