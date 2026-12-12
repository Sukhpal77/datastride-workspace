import { test, expect } from "../fixtures/app.fixture.js";
import { samplePdf } from "../../fixtures/files.js";
test("PDF preview renders controlled canvases and clears on early revocation", async ({
  login,
  documents,
  document,
  preview,
}) => {
  await login.signIn("bob");
  await documents.upload("preview.pdf", samplePdf(), "application/pdf");
  await preview.open(await document.createLink());
  await expect(preview.canvases).toBeVisible();
  await preview.page.screenshot({
    path: "test-results/demo-pdf-preview.png",
    fullPage: true,
  });
  await document.revokeLink();
  await expect(preview.heading("Link revoked")).toBeVisible({ timeout: 10000 });
  await expect(preview.canvases).toHaveCount(0);
});
test("known expiry clears an open preview using its local deadline", async ({
  login,
  documents,
  document,
  preview,
}) => {
  await login.signIn("bob");
  await documents.upload(
    "timer.txt",
    Buffer.from("Expires without a new request"),
  );
  const url = await document.createLink();
  await preview.page.clock.install();
  await preview.open(url);
  await expect(preview.text("Expires without a new request")).toBeVisible();
  await preview.page.clock.fastForward(900001);
  await expect(preview.heading("Link expired")).toBeVisible();
  await expect(preview.textContent).toHaveCount(0);
});
