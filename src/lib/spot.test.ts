import { describe, expect, it } from "vitest";
import { makeSpotRound, MIRROR_SAFE_PICTURES, SPOT_LEVELS, TURNABLE_PICTURES, turnedPicture } from "./spot";

// Pictures whose left-to-right mirror image is the same picture, so the odd one would be invisible.
const SYMMETRICAL = ["Bell", "Cat", "Dog", "Umbrella"];

const mirroredLevels = SPOT_LEVELS.map((l, i) => (l.kind === "mirrored" ? i + 1 : 0)).filter(Boolean);

describe("Spot It: faces the other way", () => {
  it("has at least one level that uses the rule", () => {
    expect(mirroredLevels.length).toBeGreaterThan(0);
  });

  it("only lists pictures that look different mirrored", () => {
    MIRROR_SAFE_PICTURES.forEach((p) => expect(SYMMETRICAL).not.toContain(p));
  });

  // Also covers levels above the top one, which play as the top level.
  it.each([...mirroredLevels, SPOT_LEVELS.length + 1, SPOT_LEVELS.length + 5])("level %i never picks a picture that looks the same mirrored", (level) => {
    for (let picture = 0; picture < 1000; picture++) {
      const round = { ...makeSpotRound(level), picture };
      expect(round.kind).toBe("mirrored");
      const shown = turnedPicture(round);
      expect(SYMMETRICAL).not.toContain(shown);
      expect(MIRROR_SAFE_PICTURES).toContain(shown);
    }
  });

  it("keeps the full picture set for upside-down and sideways rounds", () => {
    const used = new Set(Array.from({ length: 40 }, (_, picture) => turnedPicture({ kind: "sideways", picture })));
    expect([...used].sort()).toEqual([...TURNABLE_PICTURES].sort());
  });
});
