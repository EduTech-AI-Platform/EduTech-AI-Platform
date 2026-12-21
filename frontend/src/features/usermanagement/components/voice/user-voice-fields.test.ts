import { describe, expect, it } from "vitest";
import { getSmartUserVoiceFields, getUserVoiceFields, validateVoiceFieldValue } from "./user-voice-fields";

const names = (mode: "create" | "edit", userType: "STAFF" | "TRAINEE" | "INSTRUCTOR", canEditSubtypeProfile?: boolean) =>
  getUserVoiceFields({ mode, userType, canEditSubtypeProfile }).map((field) => field.name);

describe("user voice field registry", () => {
  it("returns only fields available for the mode, user type, and edit permissions", () => {
    expect(names("create", "INSTRUCTOR")).toEqual(["firstName", "lastName", "specialization", "degree", "contractType", "bio"]);
    expect(names("create", "TRAINEE")).toEqual(["firstName", "lastName", "university", "major"]);
    expect(names("create", "STAFF")).toEqual(["firstName", "lastName"]);
    expect(names("edit", "INSTRUCTOR", true)).toEqual(["firstName", "lastName", "address", "specialization", "degree", "contractType", "bio"]);
    expect(names("edit", "INSTRUCTOR", false)).toEqual(["firstName", "lastName", "address"]);
    expect(names("edit", "STAFF", true)).toEqual(["firstName", "lastName", "address"]);
  });

  it("reuses the user form validation rules and address limit", () => {
    expect(validateVoiceFieldValue("firstName", "", "STAFF")).toBe("First name is required.");
    expect(validateVoiceFieldValue("bio", "a".repeat(2001), "INSTRUCTOR")).toContain("must not exceed 2000 characters.");
    expect(validateVoiceFieldValue("address", "a".repeat(501), "STAFF")).toBe("Address must not exceed 500 characters.");
    expect(validateVoiceFieldValue("bio", "Senior Java instructor", "INSTRUCTOR")).toBeNull();
  });
});

it("restricts create fields to server contract and experience to 80", () => {
  const create = getSmartUserVoiceFields({mode:"create",userType:"INSTRUCTOR",canReadSkills:true,skills:[{id:1,name:"Java"}]});
  expect(create.map(field => field.name)).not.toContain("gender");
  expect(create.map(field => field.name)).not.toContain("skillIds");
  expect(create.find(field => field.name === "experienceYears")?.max).toBe(80);
  const edit = getSmartUserVoiceFields({mode:"edit",userType:"INSTRUCTOR",canEditSubtypeProfile:true,canReadSkills:true});
  expect(edit.map(field => field.name)).toEqual(expect.arrayContaining(["gender","skillIds"]));
});
