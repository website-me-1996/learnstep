import { describe, expect, it } from "vitest";
import { ConfirmationService } from "./confirmation.service";

describe("ConfirmationService", () => {
  it("does not replace a pending question or confirm a second operation", async () => {
    const dialog = new ConfirmationService();
    const first = dialog.ask("Remove task?", "Read", "Remove");
    expect(await dialog.ask("Leave?", "Unsaved", "Leave")).toBe(false);
    expect(dialog.pending()?.description).toBe("Read");
    dialog.answer(true);
    expect(await first).toBe(true);
    expect(dialog.pending()).toBeNull();
  });

  it("cancels without carrying a previous decision into a new request", async () => {
    const dialog = new ConfirmationService();
    const first = dialog.ask("Remove?", "Task", "Remove");
    dialog.answer(false);
    dialog.answer(true);
    expect(await first).toBe(false);
    const next = dialog.ask("Unlink?", "Device", "Unlink");
    expect(dialog.pending()?.title).toBe("Unlink?");
    dialog.answer(false);
    expect(await next).toBe(false);
  });
});
