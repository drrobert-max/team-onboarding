import { describe, it, expect } from "vitest";
import { CA_SOP_READINGS, pickMilestone, readingModuleTitle } from "./ensureCaSopReadings";

describe("CA SOP reading schedule", () => {
  it("uses each Google Doc and each module title once", () => {
    const ids = CA_SOP_READINGS.map((r) => r.docId);
    expect(new Set(ids).size).toBe(ids.length);
    const titles = CA_SOP_READINGS.map((r) => readingModuleTitle(r).toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("gives every training week 1-12 two or three readings", () => {
    for (let w = 1; w <= 12; w++) {
      const n = CA_SOP_READINGS.filter((r) => r.week === w).length;
      expect(n, `week ${w}`).toBeGreaterThanOrEqual(2);
      expect(n, `week ${w}`).toBeLessThanOrEqual(3);
    }
  });

  it("leaves out SOPs the CA track already carries", () => {
    const already = [
      "1vUXlEwUE15bNvdZ11kiYnOAetVXUuYfnuUh7LUJ72s4", // Care Plan Objections (week 7)
      "1UFhHccLSC1pWTVhUbjXPmZ5jSCYoRQC9b25sMjb2dXU", // Core Values & MVP
    ];
    for (const id of already) expect(CA_SOP_READINGS.some((r) => r.docId === id)).toBe(false);
  });
});

describe("pickMilestone", () => {
  const ms = [
    { title: "Week One", weekNumber: 1 },
    { title: "Week 1 Test Out — Orientation", weekNumber: 1 },
    { title: "Week Seven", weekNumber: 7 },
    { title: "Stretch Goals", weekNumber: 13 },
    { title: "AMPED Modules", weekNumber: 14 },
  ];

  it("picks the training week, never its test-out", () => {
    expect(pickMilestone([ms[1], ms[0]], 1)?.title).toBe("Week One");
  });

  it("routes stretch readings to Stretch Goals", () => {
    expect(pickMilestone(ms, "stretch")?.title).toBe("Stretch Goals");
  });

  it("returns nothing for a week the track doesn't have", () => {
    expect(pickMilestone(ms, 9)).toBeUndefined();
  });
});
