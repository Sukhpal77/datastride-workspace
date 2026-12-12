import userEvent from "@testing-library/user-event";
// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { Modal } from "../../../apps/web/src/components/ui/Modal";
afterEach(cleanup);
it("labels its dialog and closes with Escape or its close button", async () => {
  const close = vi.fn();
  const screen = render(
    <Modal onClose={close}>
      <h2>Details</h2>
    </Modal>,
  );
  expect(screen.getByRole("dialog", { name: "Document details" })).toBeTruthy();
  await userEvent.setup().keyboard("{Escape}");
  expect(close).toHaveBeenCalledTimes(1);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Close details" }));
  expect(close).toHaveBeenCalledTimes(2);
});
