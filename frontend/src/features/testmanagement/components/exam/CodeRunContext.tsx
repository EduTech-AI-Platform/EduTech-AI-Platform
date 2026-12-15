import { createContext, useContext, type ReactNode } from "react";
import type {
  AttemptCodeRunDTO,
  AttemptCodeRunRequest,
} from "@/features/testmanagement/types/attempt";

export type RunCode = (
  questionId: string,
  request: AttemptCodeRunRequest,
) => Promise<AttemptCodeRunDTO>;

const CodeRunContext = createContext<RunCode | null>(null);

export function CodeRunProvider({
  run,
  children,
}: {
  run: RunCode;
  children: ReactNode;
}) {
  return (
    <CodeRunContext.Provider value={run}>{children}</CodeRunContext.Provider>
  );
}

export function useCodeRunner(): RunCode | null {
  return useContext(CodeRunContext);
}
