import { describe, expect, it } from "vitest";
import { COPILOT_ACTIONS } from "./copilot-actions";
import { formatFieldValue, getFieldLabel } from "./copilot-display";

const user = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_USER");

describe("Copilot display formatting", () => {
  it.each([
    ["firstName", "First name"],
    ["lastName", "Last name"],
    ["dateOfBirth", "Date of birth"],
    ["email", "Work email"],
    ["departmentIds", "Departments"],
    ["roleIds", "Roles"],
    ["categoryId", "Category"],
    ["locationId", "Location"],
    ["nationalId", "National ID"],
    ["trainingProgramId", "Training program"],
    ["durationHours", "Duration hours"],
  ])("labels %s as %s", (key, label) => {
    expect(getFieldLabel(user, key)).toBe(label);
  });

  it.each([
    ["departmentIds", [12, 15], "2 selected"],
    ["categoryId", 3, "Selected"],
    ["trainingProgramId", "41", "Selected"],
    ["sectionIds", [], "0 selected"],
    ["nationalId", "123456789", "123456789"],
    ["userType", "INSTRUCTOR", "Instructor"],
    ["userType", "TRAINEE", "Trainee"],
    ["userType", "STAFF", "Staff"],
    ["academicStatus", "GRADUATED", "Graduated"],
    ["isActive", true, "Active"],
    ["isActive", false, "Inactive"],
    ["code", "QA_TEAM", "QA_TEAM"],
    ["details", { id: 42, targetRoute: "/roles" }, "Provided"],
    ["durationHours", 3, "3"],
    ["query", '{"targetRoute":"/roles","roleIds":[12]}', "Provided"],
    ["description", '  [12, {"roleIds":[15]}]', "Provided"],
    ["description", '{"roleIds":[12', "Provided"],
    ["query", 'Filter: {"roleIds":[12]}', "Provided"],
    ["query", "[2026] workshop", "Provided"],
    ["description", 'Partial: {"hidden":42', "Provided"],
    ["query", "Options [12, 13", "Provided"],
    ["query", "locationCode=HN", "Provided"],
    ["description", "Visit https://example.com/roles", "Provided"],
    ["description", "Action CREATE_USER", "Provided"],
    ["description", "Dropped unknown catalog value for account", "Provided"],
    ["description", "name=private", "Provided"],
    ["description", "categoryId=3", "Provided"],
    ["description", "Unscoped roleIds were dropped.", "Provided"],
    ["description", "Please provide firstName and dateOfBirth", "Provided"],
    ["query", "Internal catalog failure.", "Provided"],
    ["query", "https://example.com/docs?name=CI-CD", "https://example.com/docs?name=CI-CD"],
    ["query", "ID: 42", "Provided"],
    ["query", "Assigned to department #12", "Provided"],
    ["description", "Matched category #3 and role #2", "Provided"],
    ["query", "Open https://example.com/users/create", "Provided"],
    ["query", "See /location-department", "Provided"],
    ["description", "https://example.com/docs/CI-CD?year=2026", "https://example.com/docs/CI-CD?year=2026"],
    ["query", "/roles", "Provided"],
    ["query", "Search in (/users/create?from=copilot)", "Provided"],
    ["query", "open /courses/42 after saving", "Provided"],
    ["description", "CI/CD and https://example.com/docs", "CI/CD and https://example.com/docs"],
    ["dateOfBirth", "12/02/1990", "12/02/1990"],
  ])("formats %s value %j as %s", (key, value, display) => {
    expect(formatFieldValue(key, value)).toBe(display);
  });
});
