import type { CopilotActionDefinition } from "./copilot.types";
import { USER_COPILOT_ACTIONS } from "@/features/usermanagement/copilot/user-copilot.actions";

export function defineCopilotActions<const T extends readonly CopilotActionDefinition[]>(actions: T): T {
  return actions;
}

export const COPILOT_ACTIONS = defineCopilotActions([...USER_COPILOT_ACTIONS]);

export function getAllowedCopilotActions(
  hasPermission: (code: string) => boolean,
  actions: readonly CopilotActionDefinition[] = COPILOT_ACTIONS,
): CopilotActionDefinition[] {
  return actions.filter(({ requiredPermission }) => hasPermission(requiredPermission));
}
