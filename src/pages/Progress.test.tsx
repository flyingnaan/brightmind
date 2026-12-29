import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { emptyProgress, progressStore } from "@/lib/progress";
import Progress from "./Progress";

beforeEach(() => {
  progressStore.reset();
  progressStore.update((p) => ({ ...p, days: ["2026-12-29"], levels: { ...p.levels, sudoku: 3 }, finished: { ...p.finished, sudoku: 2 }, owner: "old-owner", notice: { sudoku: "up" }, dirty: ["sudoku"] }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const open = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Progress /></MemoryRouter></QueryClientProvider>);

it("keeps progress until confirmation, cancels safely, then removes the stored key and resets every field", async () => {
  open();
  const saved = progressStore.get();
  fireEvent.click(screen.getByRole("button", { name: /^Delete my data$/ }));
  expect(progressStore.get()).toEqual(saved);
  fireEvent.click(screen.getByRole("button", { name: /^Cancel$/ }));
  expect(progressStore.get()).toEqual(saved);
  fireEvent.click(screen.getByRole("button", { name: /^Delete my data$/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Yes, delete my data$/ }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Your saved progress has been deleted"));
  expect(progressStore.get()).toEqual(emptyProgress());
  expect(localStorage.getItem("brightmind-progress-v1")).toBeNull();
});

it("does not claim deletion or clear visible progress when browser storage refuses deletion", async () => {
  open();
  const saved = progressStore.get();
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("Blocked"); });
  fireEvent.click(screen.getByRole("button", { name: /^Delete my data$/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Yes, delete my data$/ }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Your data could not be cleared"));
  expect(progressStore.get()).toEqual(saved);
  expect(localStorage.getItem("brightmind-progress-v1")).not.toBeNull();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("shows a recorded Memory round even when no games were finished", () => {
  progressStore.update((p) => ({ ...p, rounds: [{ id: "memory-quit", game: "memory", level: 1, startedAt: "2026-12-29T01:00:00Z", endedAt: "2026-12-29T01:01:00Z", outcome: "quit", durationSeconds: 60, hints: 0, mistakes: 1 }] }));
  open();
  const memory = screen.getByRole("link", { name: /Memory Match/ });
  expect(memory).toHaveTextContent("1 round recorded");
  expect(memory).not.toHaveTextContent("Ready to begin");
});