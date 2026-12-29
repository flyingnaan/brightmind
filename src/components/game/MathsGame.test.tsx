import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { makeQuestion, questionText } from "@/lib/maths";
vi.mock("@/lib/maths", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/maths")>();
  return { ...actual, makeRound: (level: number) => Array.from({ length: 5 }, () => actual.makeQuestion(level, () => 0.6)) };
});
import MathsGame from "./MathsGame";
afterEach(() => { cleanup(); vi.useRealTimers(); });
it.each([1, 2, 3, 4, 5])("keypad, keyboard, hints and scoring work at level %i", level => {
  vi.useFakeTimers();
  const report = vi.fn(), onComplete = vi.fn();
  const q = makeQuestion(level, () => 0.6), expression = questionText(q);
  render(<MathsGame level={level} report={report} onComplete={onComplete} levelControls={null} />);
  const keypad = within(screen.getByRole("group", { name: "Answer keypad" }));
  fireEvent.click(keypad.getByRole("button", { name: "9" }));
  fireEvent.keyDown(window, { key: "Backspace" });
  expect(screen.getByLabelText(`${expression} equals blank`)).toBeInTheDocument();
  for (const digit of String(q.answer + 1)) fireEvent.keyDown(window, { key: digit });
  fireEvent.keyDown(window, { key: "Enter" });
  expect(report.mock.calls.filter(([event]) => event === "mistake")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Help Me" }));
  expect(screen.getByText(q.hint)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Help Me" }));
  expect(report.mock.calls.filter(([event]) => event === "hint")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Show me" }));
  expect(screen.getByLabelText(`${expression} equals ${q.answer}`)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
  expect(screen.getByRole("status")).toHaveTextContent(`That's right! ${expression} = ${q.answer}`);
  act(() => vi.advanceTimersByTime(1500));
  for (let index = 1; index < 5; index++) {
    for (const digit of String(q.answer)) {
      if (index % 2) fireEvent.click(keypad.getByRole("button", { name: new RegExp(`^${digit}$`) }));
      else fireEvent.keyDown(window, { key: digit });
    }
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByRole("status")).toHaveTextContent("That's right!");
    act(() => vi.advanceTimersByTime(1500));
  }
  expect(report.mock.calls.filter(([event]) => event === "move")).toHaveLength(6);
  expect(report.mock.calls.filter(([event]) => event === "mistake")).toHaveLength(1);
  expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
});
