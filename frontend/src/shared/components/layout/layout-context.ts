import { createContext, type Dispatch, type SetStateAction } from "react";

export type LayoutPathTitles = Record<string, string>;
export const LayoutTitlesContext = createContext<Dispatch<SetStateAction<LayoutPathTitles>> | null>(null);
