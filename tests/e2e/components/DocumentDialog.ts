import { expect, type Page } from "@playwright/test";
export class DocumentDialog {
  constructor(private page: Page) {}
  get root() {
    return this.page.getByRole("dialog");
  }
  version(number: number) {
    return this.root.getByText(`Version ${number}`, { exact: true });
  }
  get trashButton() {
    return this.root.getByRole("button", { name: "Move to trash" });
  }
  get download() {
    return this.root.getByRole("link", { name: "↓ Download", exact: true });
  }
  async addVersion(name: string, buffer: Buffer) {
    await this.root
      .getByLabel("New version")
      .setInputFiles({ name, mimeType: "text/plain", buffer });
    await this.root
      .getByRole("button", { name: "Add version", exact: true })
      .click();
  }
  async shareWith(label: string) {
    await this.root.getByLabel("Sharing recipient").selectOption({ label });
    await this.root.getByRole("button", { name: "Share", exact: true }).click();
    await expect(
      this.root.getByText("Can view", { exact: false }).first(),
    ).toBeVisible();
  }
  async createLink() {
    await this.root.getByRole("button", { name: "Create view link" }).click();
    return this.root.getByLabel("New share link").inputValue();
  }
  async revokeLink() {
    await this.root
      .getByRole("button", { name: "Revoke", exact: true })
      .click();
  }
  async trash() {
    this.page.once("dialog", (dialog) => dialog.accept());
    await this.trashButton.click();
    await expect(this.root).not.toBeVisible();
  }
  async restore() {
    await this.root
      .getByRole("button", { name: "Restore", exact: true })
      .click();
    await expect(this.root).not.toBeVisible();
  }
  get restoreButton() {
    return this.root.getByRole("button", { name: "Restore", exact: true });
  }
}
