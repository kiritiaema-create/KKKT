const fs = require("node:fs");
const path = require("node:path");
const { getAdminRouteAccess } = require("../lib/adminRouteAccess");

const source = (relativePath) =>
  fs.readFileSync(path.resolve(__dirname, relativePath), "utf8");

describe("admin route and navigation access", () => {
  test.each([
    [true, false, false, "loading"],
    [false, false, false, "login"],
    [false, true, false, "catalog"],
    [false, true, true, "allowed"],
  ])(
    "resolves route access for loading=%s authenticated=%s admin=%s",
    (loading, authenticated, isAdmin, expected) => {
      expect(
        getAdminRouteAccess(loading, authenticated, isAdmin),
      ).toBe(expected);
    },
  );

  test("admin navigation stays behind the admin claim", () => {
    const layout = source("../components/layout/AppLayout.tsx");
    const desktopNav = layout.slice(layout.indexOf("<nav"), layout.indexOf("</nav>"));

    expect(desktopNav).toMatch(/\{isAdmin && \([\s\S]*?href="\/dashboard"[\s\S]*?href="\/dashboard\/review"/);
    expect(layout).toMatch(/\{isAdmin && \([\s\S]*?href="\/dashboard\/upload"/);
  });

  test.each([
    ["../pages/dashboard/upload.tsx", "Boolean\\(user\\)"],
    ["../pages/dashboard/review.tsx", "Boolean\\(profile\\)"],
  ])("%s redirects unauthorized direct visits and withholds content", (file, identity) => {
    const page = source(file);
    expect(page).toMatch(
      new RegExp(`getAdminRouteAccess\\([\\s\\S]*?${identity}[\\s\\S]*?isAdmin`),
    );
    expect(page).toMatch(/routeAccess === "catalog"\) router\.replace\("\/catalog"\)/);
    expect(page).toMatch(/if \(routeAccess !== "allowed"\) return null/);
  });
});
