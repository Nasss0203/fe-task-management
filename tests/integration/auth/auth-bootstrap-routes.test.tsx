import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  refreshAccessToken: vi.fn(),
}));

let pathname = "/";
let segments: string[] = [];

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSelectedLayoutSegments: () => segments,
}));

vi.mock("@/shared/api/api-client", () => ({
  refreshAccessToken: mocks.refreshAccessToken,
}));

vi.mock("@/features/auth/api/auth.api", () => ({
  getMeApi: mocks.getCurrentUser,
}));

vi.mock("@/features/auth/lib/auth-storage", () => ({
  clearStoredAccessToken: vi.fn(),
  clearStoredUser: vi.fn(),
  setStoredAccessToken: vi.fn(),
  setStoredUser: vi.fn(),
}));

const landingRoutes = [
  ["(landing)", "(home)"],
  ["(landing)", "features"],
  ["(landing)", "pricing"],
  ["(landing)", "publish"],
  ["(landing)", "ai"],
  ["(landing)", "contact"],
];

const gatedRoutes: { path: string; route: string[] }[] = [
  { path: "/templates", route: ["(landing)", "templates"] },
  { path: "/templates/t1", route: ["(landing)", "templates", "t1"] },
  { path: "/creators/c1", route: ["(landing)", "creators", "c1"] },
  {
    path: "/marketplace/checkout/success",
    route: ["(landing)", "marketplace", "checkout", "success"],
  },
  { path: "/dashboard", route: ["(dashboard)", "dashboard"] },
  { path: "/creator", route: ["(creator)", "creator"] },
  { path: "/sign-in", route: ["(auth)", "sign-in"] },
  { path: "/", route: ["(public)", "public", "foo"] },
  { path: "/pricing", route: ["(public)", "public", "foo", "pricing"] },
  { path: "/templates/t1/preview", route: ["(preview)", "templates", "t1"] },
  {
    path: "/internal/template-render",
    route: ["internal", "template-render"],
  },
  { path: "/missing", route: ["/_not-found"] },
  { path: "/", route: [] },
];

async function loadAuthBootstrap() {
  vi.resetModules();
  const { AuthBootstrap } = await import("@/features/auth/ui/auth-bootstrap");
  return AuthBootstrap;
}

function holdRefresh() {
  let reject: (error: Error) => void = () => {};
  mocks.refreshAccessToken.mockImplementation(
    () =>
      new Promise<string>((_, rejectPromise) => {
        reject = rejectPromise;
      }),
  );
  return { fail: () => act(async () => reject(new Error("refresh failed"))) };
}

function Probe({ onMount }: { onMount: () => void }) {
  useEffect(() => {
    onMount();
  }, [onMount]);
  return <main>Page content</main>;
}

describe("AuthBootstrap routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pathname = "/";
    segments = [];
  });

  it.each(landingRoutes)(
    "renders %s/%s into the server HTML",
    async (...route) => {
      segments = route;
      const AuthBootstrap = await loadAuthBootstrap();

      expect(
        renderToString(
          <AuthBootstrap>
            <main>Page content</main>
          </AuthBootstrap>,
        ),
      ).toContain("<main>Page content</main>");
    },
  );

  it.each(gatedRoutes)(
    "keeps $path ($route) waiting for the session",
    async ({ path, route }) => {
      pathname = path;
      segments = route;
      const onMount = vi.fn();
      const refresh = holdRefresh();
      const AuthBootstrap = await loadAuthBootstrap();
      const tree = (
        <AuthBootstrap>
          <Probe onMount={onMount} />
        </AuthBootstrap>
      );

      expect(renderToString(tree)).toBe("");

      render(tree);
      expect(screen.queryByText("Page content")).not.toBeInTheDocument();
      expect(onMount).not.toHaveBeenCalled();

      await refresh.fail();
      expect(screen.getByText("Page content")).toBeInTheDocument();
      expect(onMount).toHaveBeenCalledTimes(1);
    },
  );

  it.each(landingRoutes)(
    "keeps %s/%s visible while the refresh runs and after it fails",
    async (...route) => {
      segments = route;
      const onMount = vi.fn();
      const refresh = holdRefresh();
      const AuthBootstrap = await loadAuthBootstrap();

      render(
        <AuthBootstrap>
          <Probe onMount={onMount} />
        </AuthBootstrap>,
      );
      expect(screen.getByText("Page content")).toBeInTheDocument();
      expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(1);

      await refresh.fail();
      expect(screen.getByText("Page content")).toBeInTheDocument();
      expect(onMount).toHaveBeenCalledTimes(1);
      expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(1);
    },
  );

  it("holds a template page opened from landing until the only bootstrap ends", async () => {
    segments = ["(landing)", "(home)"];
    const onTemplateMount = vi.fn();
    const refresh = holdRefresh();
    const AuthBootstrap = await loadAuthBootstrap();

    const { rerender } = render(
      <AuthBootstrap>
        <main>Landing</main>
      </AuthBootstrap>,
    );
    expect(screen.getByText("Landing")).toBeInTheDocument();

    pathname = "/templates/t1";
    segments = ["(landing)", "templates", "t1"];
    rerender(
      <AuthBootstrap>
        <Probe onMount={onTemplateMount} />
      </AuthBootstrap>,
    );
    expect(screen.queryByText("Page content")).not.toBeInTheDocument();
    expect(onTemplateMount).not.toHaveBeenCalled();

    await refresh.fail();
    expect(screen.getByText("Page content")).toBeInTheDocument();
    expect(onTemplateMount).toHaveBeenCalledTimes(1);
    expect(mocks.refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it("renders the Google callback without starting the root bootstrap", async () => {
    pathname = "/callback";
    segments = ["(auth)", "callback"];
    const AuthBootstrap = await loadAuthBootstrap();

    render(
      <AuthBootstrap>
        <main>Callback</main>
      </AuthBootstrap>,
    );

    expect(screen.getByText("Callback")).toBeInTheDocument();
    expect(mocks.refreshAccessToken).not.toHaveBeenCalled();
  });
});
