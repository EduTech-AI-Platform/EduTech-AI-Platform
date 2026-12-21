import { describe, expect, it } from "vitest";
import { tokenClaims } from "./token_claims";

const encode = (payload: object) => {
  const part = btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `header.${part}.signature`;
};

describe("tokenClaims", () => {
  it("reads the user id and department (departmentId) of the access token", () => {
    expect(tokenClaims(encode({ uid: "5", departmentId: 3 }))).toEqual({ userId: 5, departmentId: 3 });
  });

  it("leaves the department empty when the token has none", () => {
    expect(tokenClaims(encode({ uid: "1" }))).toEqual({ userId: 1, departmentId: undefined });
  });

  it("returns no claims for a missing or malformed token", () => {
    expect(tokenClaims(undefined)).toEqual({});
    expect(tokenClaims("not-a-jwt")).toEqual({});
  });
});
