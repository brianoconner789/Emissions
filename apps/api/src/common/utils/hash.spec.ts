import { hashRequestBody } from "./hash";

describe("hashRequestBody", () => {
  it("produces stable hash regardless of key order", () => {
    const a = { site_id: "abc", readings: [{ methane_ppm: 1 }] };
    const b = { readings: [{ methane_ppm: 1 }], site_id: "abc" };
    expect(hashRequestBody(a)).toBe(hashRequestBody(b));
  });

  it("differs when payload changes", () => {
    const a = { site_id: "abc", readings: [] };
    const b = { site_id: "xyz", readings: [] };
    expect(hashRequestBody(a)).not.toBe(hashRequestBody(b));
  });
});
