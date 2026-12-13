import { describe, expect, it } from "vitest";
import { b64urlDecode, b64urlEncode, canonical } from "../lib/canonical";

describe("canonical", () => {
  it("sorts keys at every level and drops undefined", () => {
    expect(canonical({ b: 1, a: { d: null, c: [2, "x"] }, z: undefined })).toBe('{"a":{"c":[2,"x"],"d":null},"b":1}');
  });
  it("rejects non-integers so money is always paise", () => {
    expect(() => canonical({ rate: 5.5 })).toThrow();
  });
  it("is stable for Hindi text", () => {
    expect(canonical({ n: "राठौर जी" })).toBe('{"n":"राठौर जी"}');
  });
});

describe("base64url", () => {
  it("round-trips bytes without padding", () => {
    const bytes = Uint8Array.from([0, 251, 255, 62, 63, 1]);
    const s = b64urlEncode(bytes);
    expect(s).not.toMatch(/[+/=]/);
    expect([...b64urlDecode(s)]).toEqual([...bytes]);
  });
});
