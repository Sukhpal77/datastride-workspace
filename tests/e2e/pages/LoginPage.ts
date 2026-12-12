import { expect, type Page } from "@playwright/test";
export class LoginPage {
  constructor(private page: Page) {}
  async signIn(name: string) {
    await this.page.goto("/");
    await this.page
      .getByLabel("Email", { exact: true })
      .fill(`${name}@datastride.local`);
    await this.page
      .getByLabel("Password", { exact: true })
      .fill("DemoPass123!");
    await this.page.getByRole("button", { name: "Sign in →" }).click();
    await expect(
      this.page.getByRole("heading", { name: "Documents", exact: true }),
    ).toBeVisible();
  }
}
