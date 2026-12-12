import { expect, type Page } from "@playwright/test";
export class DocumentsPage {
  constructor(readonly page: Page) {}
  get uploadButton() {
    return this.page.getByRole("button", { name: "Upload file", exact: true });
  }
  async upload(name: string, buffer: Buffer, mimeType = "text/plain") {
    await this.page
      .getByLabel("Document file")
      .setInputFiles({ name, mimeType, buffer });
    await this.uploadButton.click();
    await expect(this.page.getByRole("dialog")).toBeVisible();
  }
  async open(filename: string) {
    await this.page
      .getByRole("button")
      .filter({ has: this.page.getByText(filename, { exact: true }) })
      .click();
    await expect(this.page.getByRole("dialog")).toBeVisible();
  }
  async closeDetails() {
    await this.page.getByLabel("Close details").click();
  }
  async signOut() {
    await this.page.getByRole("button", { name: "Sign out" }).click();
    await expect(this.page.getByLabel("Email", { exact: true })).toBeVisible();
  }
  async goToAdmin() {
    await this.page.getByRole("button", { name: "Administration" }).click();
  }
}
