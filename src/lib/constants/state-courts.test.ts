import { describe, expect, test } from "bun:test";
import { getAllStates } from "./locations";
import { getStateCourtInfo, STATE_COURTS } from "./state-courts";

describe("state court & bar committee metadata", () => {
  test("covers all 16 Malaysian states and federal territories", () => {
    const states = getAllStates();
    expect(states).toHaveLength(16);
    for (const state of states) {
      const info = getStateCourtInfo(state.slug);
      expect(info).toBeDefined();
      expect(info?.stateName).toBe(state.name);
      expect(info?.highCourt.name.length).toBeGreaterThan(5);
      expect(info?.highCourt.website).toMatch(/^https:\/\//);
      expect(info?.barBody.name.length).toBeGreaterThan(5);
      expect(info?.barBody.website).toMatch(/^https:\/\//);
      expect(info?.syariahCourt.name.length).toBeGreaterThan(5);
    }
    expect(Object.keys(STATE_COURTS)).toHaveLength(16);
  });

  test("distinguishes Sabah & Sarawak statutory bars from Peninsular Malaysian Bar", () => {
    expect(getStateCourtInfo("sabah")?.barBody.name).toBe("Sabah Law Society");
    expect(getStateCourtInfo("sarawak")?.barBody.name).toBe("Advocates Association of Sarawak");
    expect(getStateCourtInfo("selangor")?.barBody.statute).toBe("Legal Profession Act 1976");
    expect(getStateCourtInfo("unknown-state")).toBeUndefined();
  });
});
