import { createContext } from "react";

export const QuestionMediaContext = createContext<{ params?: Record<string, string>; guest?: boolean }>({});
