import { describe, expect, test } from "vitest";
import {
  decodeSelectValue,
  encodeSelectValue,
  selectOptionKey,
} from "./select-value";

describe("select value encoding", () => {
  test("keeps empty and literal __empty__ choices collision-free", () => {
    const options = [
      { value: "" },
      { value: "__empty__" },
      { value: "dinner" },
    ];
    const keys = options.map((option) => encodeSelectValue(option.value, options));
    expect(new Set(keys).size).toBe(options.length);
    expect(keys).toEqual([selectOptionKey(0), selectOptionKey(1), selectOptionKey(2)]);

    for (const option of options) {
      const key = encodeSelectValue(option.value, options);
      expect(decodeSelectValue(key, options)).toBe(option.value);
    }
  });

  test("keeps option values that look like internal keys distinct", () => {
    const options = [
      { value: "select-option:0" },
      { value: "select-raw:x" },
      { value: "" },
    ];
    const keys = options.map((option) => encodeSelectValue(option.value, options));
    expect(new Set(keys).size).toBe(options.length);
    for (const option of options) {
      expect(decodeSelectValue(encodeSelectValue(option.value, options), options)).toBe(
        option.value,
      );
    }
  });

  test("returns null for malformed or out-of-range keys", () => {
    const options = [{ value: "es" }];
    expect(decodeSelectValue("select-option:nope", options)).toBeNull();
    expect(decodeSelectValue("select-option:5", options)).toBeNull();
    expect(decodeSelectValue("unexpected", options)).toBeNull();
    expect(decodeSelectValue("select-raw:custom", options)).toBe("custom");
  });
});
