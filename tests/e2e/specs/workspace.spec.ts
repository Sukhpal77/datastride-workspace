import { test, expect } from "../fixtures/app.fixture.js";
test("upload, versions, sharing, anonymous expiry, trash, restore, and role restriction", async ({
  page,
  request,
  login,
  documents,
  document,
  preview,
}) => {
  await login.signIn("bob");
  await documents.upload(
    "assessment-notes.txt",
    Buffer.from("Private assessment notes"),
  );
  await expect(document.version(1)).toBeVisible();
  await document.addVersion(
    "revision.txt",
    Buffer.from("Second version of notes"),
  );
  await expect(document.version(2)).toBeVisible();
  await document.shareWith("David (viewer)");
  await preview.open(await document.createLink());
  await expect(preview.text("Second version of notes")).toBeVisible();
  await preview.page.screenshot({
    path: "test-results/demo-public-preview.png",
    fullPage: true,
  });
  await request.post("/__test/advance", { data: { ms: 900001 } });
  await expect(preview.heading("Link expired")).toBeVisible({ timeout: 10000 });
  await expect(preview.text("Second version of notes")).not.toBeVisible();
  await preview.page.screenshot({
    path: "test-results/demo-link-expired.png",
    fullPage: true,
  });
  await document.trash();
  await documents.open("assessment-notes.txt");
  await expect(document.restoreButton).toBeVisible();
  await page.screenshot({
    path: "test-results/demo-trash.png",
    fullPage: true,
  });
  await document.restore();
  await documents.open("assessment-notes.txt");
  await expect(document.version(2)).toBeVisible();
  await documents.closeDetails();
  await page.screenshot({
    path: "test-results/demo-workspace.png",
    fullPage: true,
  });
  await documents.signOut();
  await login.signIn("david");
  await expect(documents.uploadButton).not.toBeVisible();
  await documents.open("assessment-notes.txt");
  await expect(document.download).toBeVisible();
  await expect(document.trashButton).not.toBeVisible();
  await page.screenshot({
    path: "test-results/demo-viewer-access.png",
    fullPage: true,
  });
});
test("admin manages roles and groups and UI works at mobile width", async ({
  page,
  login,
  documents,
  admin,
}) => {
  await login.signIn("alice");
  await documents.goToAdmin();
  await admin.createGroup("Review team");
  await admin.addMember("Charlie");
  await admin.changeRole("Charlie", "viewer");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/demo-admin-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
