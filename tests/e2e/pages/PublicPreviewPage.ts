import type { Page } from "@playwright/test";
export class PublicPreviewPage {
  constructor(readonly page: Page) {}
  open(url: string) {
    return this.page.goto(url);
  }
  text(value: string) {
    return this.page.getByText(value, { exact: true });
  }
  heading(value: string) {
    return this.page.getByRole("heading", { name: value });
  }
  get canvases() {
    return this.page.locator("canvas");
  }
  get textContent() {
    return this.page.locator("pre");
  }
}
