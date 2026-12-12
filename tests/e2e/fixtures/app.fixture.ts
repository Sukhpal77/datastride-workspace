import { test as base, expect, type Page } from "@playwright/test";
import { LoginPage } from "../pages/LoginPage.js";
import { DocumentsPage } from "../pages/DocumentsPage.js";
import { DocumentDialog } from "../components/DocumentDialog.js";
import { AdminPage } from "../pages/AdminPage.js";
import { PublicPreviewPage } from "../pages/PublicPreviewPage.js";
interface Fixtures {
  login: LoginPage;
  documents: DocumentsPage;
  document: DocumentDialog;
  admin: AdminPage;
  guest: Page;
  preview: PublicPreviewPage;
  browserErrors: void;
}
export const test = base.extend<Fixtures>({
  browserErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await provide();
      expect(
        errors,
        "Workspace should have no unhandled browser errors",
      ).toEqual([]);
    },
    { auto: true },
  ],
  login: async ({ page }, provide) => {
    await provide(new LoginPage(page));
  },
  documents: async ({ page }, provide) => {
    await provide(new DocumentsPage(page));
  },
  document: async ({ page }, provide) => {
    await provide(new DocumentDialog(page));
  },
  admin: async ({ page }, provide) => {
    await provide(new AdminPage(page));
  },
  guest: async ({ browser }, provide) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await provide(page);
    await context.close();
    expect(
      errors,
      "Anonymous preview should have no unhandled browser errors",
    ).toEqual([]);
  },
  preview: async ({ guest }, provide) => {
    await provide(new PublicPreviewPage(guest));
  },
});
test.beforeEach(async ({ request }) => {
  const response = await request.post("/__test/reset");
  expect(response.status()).toBe(204);
});
export { expect };
