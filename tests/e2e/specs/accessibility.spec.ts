import { test, expect } from "../fixtures/app.fixture.js";
test("document dialog traps focus, shows validation errors, and closes with Escape", async ({
  page,
  login,
  documents,
  document,
}) => {
  await login.signIn("alice");
  await documents.upload("keyboard.txt", Buffer.from("Keyboard accessible"));
  await documents.closeDetails();
  await documents.open("keyboard.txt");
  const dialog = document.root,
    close = dialog.getByRole("button", { name: "Close details" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "Create view link" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await dialog
    .getByLabel("Sharing recipient")
    .selectOption({ label: "David (viewer)" });
  await dialog.getByLabel("Permission").selectOption("edit");
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Viewers cannot receive edit access",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  expect(
    await page
      .locator("#root")
      .evaluate((element) => element.hasAttribute("inert")),
  ).toBe(false);
  await expect(
    page
      .getByRole("button")
      .filter({ has: page.getByText("keyboard.txt", { exact: true }) }),
  ).toBeFocused();
});
