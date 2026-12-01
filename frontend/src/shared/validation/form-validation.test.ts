import { describe, expect, it } from "vitest";
import { getServerFieldErrors, validateForm } from "./form-validation";

describe("Shared opt-in form validation", () => {
  it("rejects blank trimmed required fields without rewriting values", () => {
    const input = { name: "   ", optional: "", active: false, count: 0 };
    expect(validateForm(input, { name: { required: true }, active: { required: true }, count: { required: true }, optional: { email: true } })).toEqual({ name: ["Name is required."] });
    expect(input.name).toBe("   ");
    expect(validateForm(input, {})).toEqual({});
  });
  it("validates length, email, finite numbers, ranges, integer and required arrays", () => {
    expect(Object.keys(validateForm({ code: "123456", email: "bad-email", gpa: "NaN", age: "1.5", roleIds: [] }, {
      code: { maxLength: 5 }, email: { email: true }, gpa: { min: 0, max: 4 }, age: { integer: true }, roleIds: { required: true, minItems: 1 },
    }))).toEqual(["code", "email", "gpa", "age", "roleIds"]);
    expect(validateForm({ value: "Infinity" }, { value: { min: 0 } })).toHaveProperty("value");
    expect(validateForm({ value: -1 }, { value: { min: 0 } })).toHaveProperty("value");
    expect(validateForm({ value: 5 }, { value: { max: 4 } })).toHaveProperty("value");
    expect(validateForm({ value: 4 }, { value: { min: 0, max: 4 } })).toEqual({});
  });
  it("supports optional rules and conditional cross-field checks", () => {
    expect(validateForm({ min: 10, max: 5 }, { max: { validate: (value, data) => Number(value) < Number(data.min) ? "Invalid bounds" : undefined } })).toEqual({ max: ["Invalid bounds"] });
    expect(validateForm({ scope: "OTHER" }, { scope: { allowedValues: ["GLOBAL", "DEPARTMENT"] } })).toHaveProperty("scope");
  });
  it.each([400, 422])("maps both backend validation response envelopes at %i", status => {
    const error = { isAxiosError: true, response: { status, data: { data: { email: ["Already used"], name: "Required", bad: 5, list: [1, null] } } } };
    expect(getServerFieldErrors(error)).toEqual({ email: ["Already used"], name: ["Required"] });
    expect(getServerFieldErrors({ ...error, response: { status, data: { errors: { code: ["Invalid"] } } } })).toEqual({ code: ["Invalid"] });
  });
  it("does not turn network errors or internal server data into field errors", () => {
    expect(getServerFieldErrors(new Error("network"))).toEqual({});
    expect(getServerFieldErrors({ isAxiosError: true, response: { status: 500, data: { data: { sql: "Internal details" } } } })).toEqual({});
  });
});
