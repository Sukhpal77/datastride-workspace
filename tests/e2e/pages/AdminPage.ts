import { expect, type Page } from "@playwright/test";
export class AdminPage {
  constructor(private page: Page) {}
  async createGroup(name: string) {
    await this.page.getByLabel("New group name").fill(name);
    await this.page.getByRole("button", { name: "Create group" }).click();
    await expect(this.page.getByRole("heading", { name })).toBeVisible();
  }
  async addMember(name: string) {
    await this.page.getByLabel(name, { exact: true }).check();
    await expect(this.page.getByLabel(name, { exact: true })).toBeChecked();
  }
  async changeRole(name: string, role: string) {
    await this.page.getByLabel(`${name} role`).selectOption(role);
    await expect(this.page.getByLabel(`${name} role`)).toHaveValue(role);
  }
}
