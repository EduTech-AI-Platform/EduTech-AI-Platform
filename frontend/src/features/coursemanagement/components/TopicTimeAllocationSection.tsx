import { useId } from "react";
import type { TopicTimeAllocationItem } from "../types/topic-activity.types";
import {
  formatDuration,
  getDeliveryTypeColor,
} from "../utils/topic-activity.utils";
import { Badge } from "@/shared/components/ui/badge";

interface TopicTimeAllocationSectionProps {
  allocation: TopicTimeAllocationItem[];
  totalDurationMinutes: number;
}

export function TopicTimeAllocationSection({
  allocation,
  totalDurationMinutes,
}: TopicTimeAllocationSectionProps) {
  const titleId = useId();
  const descriptionId = useId();
  const items = allocation.filter((item) => item.durationMinutes > 0);
  const hasData = items.length > 0 && totalDurationMinutes > 0;
  let elapsedMinutes = 0;

  const slices = hasData
    ? items.map((item) => {
        const startAngle =
          (elapsedMinutes / totalDurationMinutes) * Math.PI * 2 - Math.PI / 2;
        elapsedMinutes += item.durationMinutes;
        const endAngle =
          (elapsedMinutes / totalDurationMinutes) * Math.PI * 2 - Math.PI / 2;
        const middleAngle = (startAngle + endAngle) / 2;
        const percentage = (item.durationMinutes / totalDurationMinutes) * 100;
        const startX = 110 + 100 * Math.cos(startAngle);
        const startY = 110 + 100 * Math.sin(startAngle);
        const endX = 110 + 100 * Math.cos(endAngle);
        const endY = 110 + 100 * Math.sin(endAngle);

        return {
          ...item,
          percentage,
          color: getDeliveryTypeColor(item.deliveryTypeCode),
          path: `M 110 110 L ${startX} ${startY} A 100 100 0 ${percentage > 50 ? 1 : 0} 1 ${endX} ${endY} Z`,
          labelX: 110 + 65 * Math.cos(middleAngle),
          labelY: 110 + 65 * Math.sin(middleAngle),
        };
      })
    : [];

  return (
    <div className="w-full min-w-0 h-full flex flex-col space-y-3">
      <h3 className="text-base font-bold tracking-tight text-foreground">
        2. Time Allocation
      </h3>

      {hasData ? (
        <div className="flex-1 flex min-w-0 flex-col items-center justify-center gap-4 sm:flex-row sm:items-center sm:gap-6">
          <svg
            viewBox="0 0 220 220"
            role="img"
            aria-labelledby={`${titleId} ${descriptionId}`}
            className="aspect-square w-[240px] h-[240px] sm:w-[280px] sm:h-[280px] max-w-[280px] max-h-[280px] shrink-0"
          >
            <title id={titleId}>Time allocation by delivery type</title>
            <desc id={descriptionId}>
              {slices.map((slice) =>
                `${slice.deliveryTypeName}: ${formatDuration(slice.durationMinutes)} (${slice.percentage.toFixed(1)}%)`,
              ).join("; ")}. Total: {formatDuration(totalDurationMinutes)}.
            </desc>
            <g aria-hidden="true">
              {slices.map((slice) => (
                <g key={slice.deliveryTypeId}>
                  {slices.length === 1 ? (
                    <circle
                      cx="110"
                      cy="110"
                      r="100"
                      fill={slice.color}
                      className="stroke-background"
                      strokeWidth="1"
                    />
                  ) : (
                    <path
                      d={slice.path}
                      fill={slice.color}
                      className="stroke-background"
                      strokeWidth="1"
                    />
                  )}
                  {slice.percentage >= 5 && (
                    <text
                      x={slice.labelX}
                      y={slice.labelY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-white text-[9px] font-semibold"
                      style={{
                        paintOrder: "stroke",
                        stroke: "rgba(0, 0, 0, 0.3)",
                        strokeWidth: 2,
                      }}
                    >
                      {slice.percentage.toFixed(1)}%
                    </text>
                  )}
                </g>
              ))}
            </g>
          </svg>

          <ul aria-label="Time allocation legend" className="space-y-2.5 text-xs sm:text-sm shrink-0">
            {slices.map((slice) => (
              <li key={slice.deliveryTypeId} className="flex items-center gap-2 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="font-medium text-foreground">
                  {slice.deliveryTypeName}: {formatDuration(slice.durationMinutes)} ({slice.percentage.toFixed(1)}%)
                </span>
              </li>
            ))}
            <li className="pt-2 whitespace-nowrap">
              <Badge
                variant="outline"
                className="px-3.5 py-1.5 text-sm font-bold bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-700 shadow-xs"
              >
                Total: {formatDuration(totalDurationMinutes)}
              </Badge>
            </li>
          </ul>
        </div>
      ) : (
        <div className="flex-1 rounded-lg border bg-card p-6 flex flex-col items-center justify-center text-sm text-muted-foreground">
          <p>No time allocation data.</p>
          <Badge
            variant="outline"
            className="mt-3 px-3.5 py-1.5 text-sm font-bold bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-700 shadow-xs"
          >
            Total: {formatDuration(totalDurationMinutes)}
          </Badge>
        </div>
      )}
    </div>
  );
}
