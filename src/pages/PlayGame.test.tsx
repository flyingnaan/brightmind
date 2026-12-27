import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { GameProps } from "@/components/game/GameParts";
import { GAME_IDS, MAX_LEVEL, progressStore, setLevel } from "@/lib/progress";
import PlayGame from "./PlayGame";

// Exercise the shared finish screen without needing to solve random puzzles.
const { gameScreen } = vi.hoisted(() => ({
  gameScreen: ({ level, onComplete, report }: GameProps) => (
    <div>
      <p>Round level {level}</p>
      <button onClick={() => { report("move"); onComplete(false); }}>Finish round</button>
      <button onClick={() => { report("move"); report("hint"); report("hint"); report("hint"); onComplete(true); }}>Finish hard round</button>
    </div>
  ),
}));
vi.mock("@/components/game/SudokuGame", () => ({ default: gameScreen }));
vi.mock("@/components/game/MemoryGame", () => ({ default: gameScreen }));
vi.mock("@/components/game/MathsGame", () => ({ default: gameScreen }));
vi.mock("@/components/game/SpotGame", () => ({ default: gameScreen }));

beforeEach(() => progressStore.reset());
afterEach(() => cleanup());

describe.each(GAME_IDS)("%s finish screen", (game) => {
  const open = () => render(
    <MemoryRouter initialEntries={[`/play/${game}`]}>
      <Routes><Route path="/play/:gameId" element={<PlayGame />} /></Routes>
    </MemoryRouter>,
  );
  const finish = () => fireEvent.click(screen.getByRole("button", { name: "Finish round" }));

  it("starts one level above the finished round and resets the streak", () => {
    open();
    finish();
    expect(progressStore.get().streaks[game].clean).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Play harder" }));
    expect(screen.getByText("Round level 2")).toBeInTheDocument();
    expect(progressStore.get().streaks[game]).toEqual({ clean: 0, hard: 0 });
    expect(progressStore.get().rounds).toHaveLength(1);
    for (const other of GAME_IDS.filter((id) => id !== game)) {
      expect(progressStore.get().levels[other]).toBe(1);
    }
    finish();
    expect(progressStore.get().rounds[1].level).toBe(2);
  });

  it("does not raise twice after an automatic increase", () => {
    progressStore.update((p) => ({ ...p, streaks: { ...p.streaks, [game]: { clean: 1, hard: 0 } } }));
    open();
    finish();
    expect(progressStore.get().levels[game]).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Play harder" }));
    expect(screen.getByText("Round level 2")).toBeInTheDocument();
    expect(progressStore.get().streaks[game]).toEqual({ clean: 0, hard: 0 });
  });

  it("uses the played level even after an automatic decrease", () => {
    progressStore.update((p) => {
      const next = setLevel(p, game, 3);
      return { ...next, streaks: { ...next.streaks, [game]: { clean: 0, hard: 1 } } };
    });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Finish hard round" }));
    expect(progressStore.get().levels[game]).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Play harder" }));
    expect(screen.getByText("Round level 4")).toBeInTheDocument();
  });

  it("hides Play harder at the highest played level", () => {
    progressStore.update((p) => setLevel(p, game, MAX_LEVEL));
    open();
    finish();
    expect(screen.queryByRole("button", { name: "Play harder" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play again" })).toBeInTheDocument();
  });
});