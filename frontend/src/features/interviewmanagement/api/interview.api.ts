import { INTERVIEW_API_MODE } from "../constants/interview.constants";
import type { InterviewApi } from "../types/interview.types";
import { demoInterviewApi } from "./demo/interview.demo.api";
import { httpInterviewApi } from "./interview.http.api";

export const interviewApi: InterviewApi = INTERVIEW_API_MODE === "http" ? httpInterviewApi : demoInterviewApi;
export const isDemoMode = INTERVIEW_API_MODE === "demo";
