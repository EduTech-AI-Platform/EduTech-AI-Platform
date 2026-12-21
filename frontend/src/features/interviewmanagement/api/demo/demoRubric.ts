export interface DemoLevel {
    score: number;
    descriptor: string;
}

export interface DemoCriterion {
    code: string;
    name: string;
    weight: number;
    levels: readonly DemoLevel[];
}

export const DEMO_BLUEPRINT_CODE = "TEXT_INTERVIEW_SEED_V1";
export const DEMO_SCALE = { min: 1, max: 5 } as const;

export const DEMO_CRITERIA: readonly DemoCriterion[] = [
    {
        code: "TECHNICAL_ACCURACY",
        name: "Technical accuracy",
        weight: 35,
        levels: [
            { score: 1, descriptor: "States facts that are wrong or confuses basic concepts of the position named in the opening line." },
            { score: 3, descriptor: "Gives correct answers to common cases but misses edge cases or leaves small errors uncorrected." },
            { score: 5, descriptor: "Answers are correct, mention the edge cases and explain why the behaviour is the way it is." },
        ],
    },
    {
        code: "DEPTH_OF_UNDERSTANDING",
        name: "Depth of understanding",
        weight: 25,
        levels: [
            { score: 1, descriptor: "Repeats definitions without being able to say how or why something works." },
            { score: 3, descriptor: "Explains how something works but not the trade-offs against the alternatives." },
            { score: 5, descriptor: "Explains the mechanism, compares alternatives and says when each one is the wrong choice." },
        ],
    },
    {
        code: "PRACTICAL_EXPERIENCE",
        name: "Practical experience",
        weight: 20,
        levels: [
            { score: 1, descriptor: "No example from real work or study projects, only general statements." },
            { score: 3, descriptor: "Refers to a project but stays vague about what the candidate personally did." },
            { score: 5, descriptor: "Describes a concrete situation, the candidate's own decision and what happened afterwards." },
        ],
    },
    {
        code: "COMMUNICATION",
        name: "Clear communication",
        weight: 20,
        levels: [
            { score: 1, descriptor: "Answers are hard to follow or do not address the question that was asked." },
            { score: 3, descriptor: "Answers the question but with missing steps or unexplained jargon." },
            { score: 5, descriptor: "Answers directly, in a sensible order, and defines terms the listener may not know." },
        ],
    },
];
