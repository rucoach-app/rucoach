import { describe, expect, it } from "vitest";
import {
  fromCanonicalKg,
  toCanonicalKg,
  formatWeightNumber,
  formatPreviousMeta,
  getWeightStep,
  parseWeightInput,
  parseRepsInput,
} from "./weight-units";

describe("weight-units", () => {
  it("converts lb to canonical kg with 2-decimal precision", () => {
    expect(toCanonicalKg(100, "lb")).toBe(45.36);
    expect(toCanonicalKg(45, "lb")).toBe(20.41);
    expect(toCanonicalKg(225, "lb")).toBe(102.06);
    expect(toCanonicalKg(60, "kg")).toBe(60);
    expect(toCanonicalKg(0, "lb")).toBe(0);
    expect(toCanonicalKg(-10, "kg")).toBe(0);
  });

  it("converts canonical kg to display unit cleanly", () => {
    expect(fromCanonicalKg(45.36, "lb")).toBe(100);
    expect(fromCanonicalKg(20, "lb")).toBe(44.1);
    expect(fromCanonicalKg(60, "kg")).toBe(60);
  });

  it("returns gym-appropriate stepper increments", () => {
    expect(getWeightStep("kg")).toBe(1);
    expect(getWeightStep("lb")).toBe(2.5);
  });

  it("parses editable weight & reps strings without forcing 0 on empty", () => {
    expect(parseWeightInput("")).toBeNull();
    expect(parseWeightInput("   ")).toBeNull();
    expect(parseWeightInput("0")).toBe(0);
    expect(parseWeightInput("12.5")).toBe(12.5);
    expect(parseWeightInput("12,5")).toBe(12.5);
    expect(parseWeightInput("abc")).toBeNull();

    expect(parseRepsInput("")).toBeNull();
    expect(parseRepsInput("0")).toBe(0);
    expect(parseRepsInput("12")).toBe(12);
    expect(parseRepsInput("12.5")).toBeNull();
  });

  it("formats previous meta with dual units when logged in lb or switched to lb", () => {
    expect(
      formatPreviousMeta(
        { weight_kg: 45.36, reps: 10, input_unit: "lb", input_weight: 100 },
        undefined,
        "lb",
      ),
    ).toEqual({
      primary: "100 lb × 10",
      equivalent: "≈ 45.4 kg",
    });

    // Logged in lb, now user is at a kg gym (activeUnit = 'kg') -> still shows exact lb + kg equiv
    expect(
      formatPreviousMeta(
        { weight_kg: 45.36, reps: 10, input_unit: "lb", input_weight: 100 },
        undefined,
        "kg",
      ),
    ).toEqual({
      primary: "100 lb × 10",
      equivalent: "≈ 45.4 kg",
    });

    // Logged in kg, now user switched to lb gym -> shows lb equivalent + original kg
    expect(
      formatPreviousMeta(
        { weight_kg: 40, reps: 12, input_unit: "kg", input_weight: 40 },
        undefined,
        "lb",
      ),
    ).toEqual({
      primary: "88.2 lb × 12",
      equivalent: "(40 kg)",
    });

    // Logged in kg and activeUnit = kg -> clean single line
    expect(
      formatPreviousMeta(
        { weight_kg: 40, reps: 12, input_unit: "kg", input_weight: 40 },
        undefined,
        "kg",
      ),
    ).toEqual({
      primary: "40 kg × 12",
      equivalent: null,
    });
  });

  it("formats numbers without trailing .0", () => {
    expect(formatWeightNumber(45.0)).toBe("45");
    expect(formatWeightNumber(45.36, 1)).toBe("45.4");
    expect(formatWeightNumber(12.5, 1)).toBe("12.5");
  });
});
