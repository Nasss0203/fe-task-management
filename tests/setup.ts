import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import type { RenderHookOptions, RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";

vi.mock("@testing-library/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@testing-library/react")>();

  const { withIntl } = await import("./utils/intl-wrapper");

  return {
    ...actual,
    render: ((ui: ReactElement, options?: RenderOptions) =>
      actual.render(ui, { ...options, wrapper: withIntl(options?.wrapper) })) as typeof actual.render,
    renderHook: (<Result, Props>(
      callback: (props: Props) => Result,
      options?: RenderHookOptions<Props>,
    ) =>
      actual.renderHook(callback, {
        ...options,
        wrapper: withIntl(options?.wrapper),
      })) as typeof actual.renderHook,
  };
});

process.env.NEXT_PUBLIC_API_URL = "http://localhost:3000/api";

// Automatically cleanup after each test
afterEach(() => {
  cleanup();
});

if (typeof window !== "undefined") {
  window.HTMLElement.prototype.hasPointerCapture = vi.fn();
  window.HTMLElement.prototype.setPointerCapture = vi.fn();
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
}
