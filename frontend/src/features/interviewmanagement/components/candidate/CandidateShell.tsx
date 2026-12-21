import type { ReactNode } from "react";
import { DemoNotice } from "../DemoNotice";
import { InterviewBrand } from "./InterviewBrand";
import "./prejoin.css";
import "./candidate-flow.css";
import "./room-layout.css";

interface CandidateShellProps {
    children: ReactNode;
    wide?: boolean;
    setup?: boolean;
    registration?: boolean;
}

export function CandidateShell({ children, wide, setup, registration }: CandidateShellProps) {
    const variant = setup ? "prejoin-shell" : wide ? "call-shell" : "candidate-entry";
    return (
        <div className={`interview-public ${variant}`}>
            <main>
                {setup || wide ? children : (
                    <>
                        <InterviewBrand />
                        <div className="candidate-card">{children}</div>
                    </>
                )}
            </main>
            {!registration && <DemoNotice compact />}
        </div>
    );
}
