import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/shared/lib/utils";
import type { TrainingClassDetailDTO } from "../types/training-class.types";
import {
  formatClassBoolean,
  formatClassDate,
  formatClassRevenue,
  formatClassText,
} from "../utils/training-class.utils";

interface TrainingClassGeneralInfoSectionProps {
  trainingClass: TrainingClassDetailDTO;
}

export function TrainingClassGeneralInfoSection({
  trainingClass: item,
}: TrainingClassGeneralInfoSectionProps) {
  const fields: { label: string; value: ReactNode; fullWidth?: boolean }[] = [
    { label: "Class Name", value: formatClassText(item.name) },
    { label: "Delivery Type", value: formatClassText(item.deliveryTypeName || item.deliveryTypeCode) },
    { label: "Trainee Type", value: formatClassText(item.traineeTypeName || item.traineeTypeCode) },
    { label: "Format Type", value: formatClassText(item.trainingFormatName || item.trainingFormatCode) },
    { label: "Skills", value: formatClassText(item.skillName || item.skillCode) },
    {
      label: "Training Program",
      value: item.programId ? (
        <Link
          to={`/training-programs/${item.programId}/detail`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 font-medium focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {item.programName || item.programCode}
          {item.programVersion ? ` (${item.programVersion})` : ""}
        </Link>
      ) : (
        formatClassText(
          (item.programName || item.programCode)
            ? `${item.programName || item.programCode}${item.programVersion ? ` (${item.programVersion})` : ""}`
            : null
        )
      ),
    },
    { label: "Site", value: formatClassText(item.academyBrandName || item.academyBrandCode) },
    { label: "Location", value: formatClassText(item.location) },
    { label: "Expected Start Date", value: formatClassDate(item.expectedStartDate) },
    { label: "Expected End Date", value: formatClassDate(item.expectedEndDate) },
    { label: "Planned Trainee No.", value: item.plannedTraineeCount ?? "—" },
    { label: "Subject Type", value: formatClassText(item.subjectType) },
    { label: "Planned Revenue", value: formatClassRevenue(item.plannedRevenue) },
    { label: "Scope", value: formatClassText(item.scope) },
    { label: "Supplier/Partner", value: formatClassText(item.departmentName || item.departmentCode) },
    { label: "Key Program", value: formatClassText(item.keyProgram) },
    { label: "Global SE", value: formatClassBoolean(item.globalSe) },
    { label: "Job Recommendation", value: formatClassBoolean(item.jobRecommendation) },
    { label: "Salary Paid", value: formatClassBoolean(item.salaryPaid), fullWidth: true },
    { label: "Note", value: formatClassText(item.note), fullWidth: true },
  ];

  return (
    <section aria-label="Class general information" className="min-w-0 rounded-lg border bg-card shadow-xs">
      <dl className="grid grid-cols-1 overflow-hidden rounded-lg lg:grid-cols-3">
        {fields.map((field) => (
          <div
            key={field.label}
            className={cn(
              "grid min-w-0 grid-cols-1 border-b last:border-b-0 sm:grid-cols-[minmax(0,40%)_minmax(0,60%)] lg:border-r",
              field.fullWidth && "lg:col-span-3 lg:grid-cols-[minmax(0,13.333%)_minmax(0,86.667%)] lg:border-r-0"
            )}
          >
            <dt className="flex items-center bg-muted/40 px-4 py-3 text-sm font-medium text-muted-foreground sm:border-r">
              {field.label}
            </dt>
            <dd className="min-w-0 space-y-1 px-4 py-3 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
              <div>{field.value}</div>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
