import ToggleTheme from "@/shared/components/ToggleTheme";
import { NotificationBell } from "@/shared/notification";
import { AuditHistoryButton } from "@/shared/components/layout/AuditHistoryButton";
import { MediaQueuePopover } from "@/features/coursemanagement/components/online-course-studio/SlideQueueFloatingWidget";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/shared/components/ui/badge.tsx";
import type { RootState } from "@/shared/auth/store/store";
import { useSelector } from "react-redux";
import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { ChevronDown, ShieldCheck, GraduationCap, User } from "lucide-react";
import {
  ADMIN_ROLE,
  formatRoleLabel,
  getHomePathByRole,
  normalizePermission,
  normalizeRole,
  resolveEffectivePermissions,
  STUDENT_ROLE,
  TRAINEE_ROLE,
  uniqueRoles,
} from "@/shared/utils/rbac.utils";
import { useNavigate } from "react-router-dom";

export default function HeaderRight() {
  const { role, roles, permissions, rolePermissions } = useSelector(
    (state: RootState) => state.auth,
  );
  const { activeRole, availableRoles, isPreviewMode, setViewRole } =
    useRoleSwitch();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const primaryRole = normalizeRole(role);
  const assignedRoles = uniqueRoles(roles, primaryRole);
  const canSwitchRole = availableRoles.length > 1;
  const currentRole = activeRole ?? primaryRole;
  const isAdminRole = currentRole === ADMIN_ROLE;
  const isStudentRole =
    currentRole === TRAINEE_ROLE || currentRole === STUDENT_ROLE;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!role) {
    return (
      <div className="flex items-center gap-1 sm:gap-3">
        <ToggleTheme />
      </div>
    );
  }

  if (!canSwitchRole) {
    return (
      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <Badge
          variant="secondary"
          className="text-sm text-blue-500 bg-blue-100"
        >
          {formatRoleLabel(currentRole)}
        </Badge>

        <button
          onClick={() => navigate("/profile")}
          className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-2 py-1.5 text-sm font-medium transition-colors cursor-pointer hover:bg-muted sm:min-w-0 sm:justify-start sm:px-3"
          title="My Profile"
        >
          <User size={14} className="text-muted-foreground" />
          <span className="hidden sm:inline text-xs font-medium">Profile</span>
        </button>

        {isAdminRole && <AuditHistoryButton />}
        <MediaQueuePopover />
        <NotificationBell />
        <ToggleTheme className="size-11 sm:size-9" />
      </div>
    );
  }

  const switchRole = (nextRole: string) => {
    const normalizedRole = normalizeRole(nextRole);
    const nextPermissions = resolveEffectivePermissions(
      normalizedRole,
      rolePermissions,
      permissions,
    );
    setViewRole(normalizedRole === primaryRole ? null : normalizedRole);
    setOpen(false);
    navigate(
      getHomePathByRole(normalizedRole, (perm) =>
        nextPermissions.includes(normalizePermission(perm)),
      ),
    );
  };

  return (
    
    <div
      className="flex shrink-0 items-center gap-1 sm:gap-3"
      ref={dropdownRef}
    >
      <MediaQueuePopover />
      <div className="relative">
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label={`${formatRoleLabel(currentRole)} View, switch role`}
          className={`flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-2 py-1.5 text-sm font-medium transition-colors cursor-pointer sm:min-w-0 sm:justify-start sm:px-3 ${
            isStudentRole
              ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
              : "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
          }`}
        >
          {isStudentRole ? (
            <GraduationCap size={14} />
          ) : (
            <ShieldCheck size={14} />
          )}
          <span className="hidden sm:inline">
            {formatRoleLabel(currentRole)} View
          </span>
          <ChevronDown
            size={13}
            className={`hidden transition-transform duration-200 sm:block ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <div className="absolute right-0 top-full mt-1.5 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
            {availableRoles.map((availableRole) => {
              const selected = normalizeRole(availableRole) === currentRole;
              const isAssignedRole = assignedRoles.includes(
                normalizeRole(availableRole),
              );
              const studentRow =
                normalizeRole(availableRole) === TRAINEE_ROLE ||
                normalizeRole(availableRole) === STUDENT_ROLE;

              return (
                <button
                  key={availableRole}
                  onClick={() => switchRole(availableRole)}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors cursor-pointer ${
                    selected
                      ? studentRow
                        ? "text-green-700 font-medium bg-green-50"
                        : "text-blue-700 font-medium bg-blue-50"
                      : "text-gray-700"
                  }`}
                >
                  {studentRow ? (
                    <GraduationCap size={15} />
                  ) : (
                    <ShieldCheck size={15} />
                  )}
                  {formatRoleLabel(availableRole)} View
                  {(selected || !isAssignedRole) && (
                    <span className="ml-auto flex items-center gap-2">
                      {selected && (
                        <span
                          className={`text-xs ${studentRow ? "text-green-500" : "text-blue-500"}`}
                        >
                          ●
                        </span>
                      )}
                      {!isAssignedRole && (
                        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          Preview
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      
      {isPreviewMode && (
        <Badge
          variant="secondary"
          className="text-[11px] uppercase tracking-wide"
        >
          Preview
        </Badge>
      )}

      <button
        onClick={() => navigate("/profile")}
        className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-2 py-1.5 text-sm font-medium transition-colors cursor-pointer hover:bg-muted sm:min-w-0 sm:justify-start sm:px-3"
        title="My Profile"
      >
        <User size={14} className="text-muted-foreground" />
        <span className="hidden sm:inline text-xs font-medium">Profile</span>
      </button>

      {isAdminRole && <AuditHistoryButton />}

      <NotificationBell />
      <ToggleTheme className="size-11 sm:size-9" />
    </div>
  );
}
