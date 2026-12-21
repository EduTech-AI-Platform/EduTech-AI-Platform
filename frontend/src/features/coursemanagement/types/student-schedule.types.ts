export type StudentScheduleStatus = "NO_TRAINEE_PROFILE" | "NO_ELIGIBLE_CLASSES" | "READY";

export interface StudentScheduleClass {
  id: number;
  code: string;
  name: string;
  published: boolean;
}

export interface StudentScheduleItem {
  id: number;
  classId: number;
  classCode: string;
  className: string;
  topicTitle: string;
  sessionName: string;
  activityName: string;
  date: string;
  fromTime: string | null;
  toTime: string | null;
  venue: string | null;
  picName: string | null;
  trainerNames: string[];
  trainingFormatName: string | null;
}

export interface StudentScheduleClasses {
  status: StudentScheduleStatus;
  classes: StudentScheduleClass[];
}

export interface StudentSchedule extends StudentScheduleClasses {
  items: StudentScheduleItem[];
}
