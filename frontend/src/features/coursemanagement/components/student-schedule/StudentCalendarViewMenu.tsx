import { CalendarDays, Check, ChevronDown, Columns3, List, PanelTop } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

const views = [
  { value: "day", label: "Day", Icon: PanelTop },
  { value: "week", label: "Week", Icon: Columns3 },
  { value: "month", label: "Month", Icon: CalendarDays },
  { value: "agenda", label: "Agenda", Icon: List },
] as const;

export function StudentCalendarViewMenu({ view, onViewChange }: { view: string; onViewChange: (view: string) => void }) {
  const activeView = views.find(item => item.value === view) ?? views[2];
  const ActiveIcon = activeView.Icon;

  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button type="button" className="student-calendar-view-picker" aria-label="Calendar view">
        <ActiveIcon size={19} /><span>{activeView.label}</span><ChevronDown size={14} />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" sideOffset={5} className="student-calendar-view-menu" aria-label="Calendar view options">
      <DropdownMenuRadioGroup value={view} onValueChange={onViewChange}>
        {views.map(({ value, label, Icon }) => <div key={value}>
          {value === "agenda" && <DropdownMenuSeparator className="student-view-menu-separator" />}
          <DropdownMenuRadioItem value={value} className="student-view-menu-item">
            <span className="student-view-menu-check" aria-hidden="true">{view === value && <Check size={19} />}</span>
            <Icon size={19} className="student-view-menu-icon" /><span>{label}</span>
          </DropdownMenuRadioItem>
        </div>)}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}
