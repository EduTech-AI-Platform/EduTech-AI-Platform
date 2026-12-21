import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import type { TrainingClassDetailDTO } from "../types/training-class.types";

export interface ClassPermissions {
  canViewGeneral: boolean;
  canEditGeneral: boolean;
  canChangeStatus: boolean;
  canManageStaff: boolean;
  canViewTrainees: boolean;
  canManageTrainees: boolean;
  canViewCalendar: boolean;
  canManageCalendar: boolean;
  canViewAttendance: boolean;
  canEditAttendance: boolean;
  canViewActivities: boolean;
  canEditMarks: boolean;
  isClosedClass: boolean;
  effectiveRole: string;
}

export function useClassPermission(
  trainingClass?: TrainingClassDetailDTO | null
): ClassPermissions {
  const { role: systemRole } = useSelector((state: RootState) => state.auth);
  const { activeRole } = useRoleSwitch();

  const isClosedClass =
    trainingClass?.status === "COMPLETED" ||
    trainingClass?.status === "CANCELLED";

  // When active role is ADMIN (either real admin or preview mode):
  // Admin has global access to all actions unless the class is closed
  if (activeRole === "ADMIN") {
    return {
      canViewGeneral: true,
      canEditGeneral: !isClosedClass,
      canChangeStatus: true,
      canManageStaff: !isClosedClass,
      canViewTrainees: true,
      canManageTrainees: !isClosedClass,
      canViewCalendar: true,
      canManageCalendar: !isClosedClass,
      canViewAttendance: true,
      canEditAttendance: !isClosedClass,
      canViewActivities: true,
      canEditMarks: !isClosedClass,
      isClosedClass,
      effectiveRole: "ADMIN",
    };
  }

  // Determine effective class-scoped roles:
  // 1. If in preview mode (activeRole != systemRole and activeRole is set) or Admin simulating role:
  //    activeRole determines the persona: "CLASS_ADMIN", "MASTER_TRAINER", "TRAINER"
  // 2. Otherwise for real non-admin user:
  //    Read trainingClass.myClassRoles (from backend)
  const isPreview = systemRole === "ADMIN" && activeRole && activeRole !== "ADMIN";
  const myRoles: string[] = isPreview
    ? [activeRole]
    : trainingClass?.myClassRoles && trainingClass.myClassRoles.length > 0
    ? trainingClass.myClassRoles
    : [];

  const isClassAdmin = myRoles.some((r) => r.toUpperCase() === "CLASS_ADMIN");
  const isMasterTrainer = myRoles.some((r) => r.toUpperCase() === "MASTER_TRAINER");
  const isTrainer = myRoles.some((r) => r.toUpperCase() === "TRAINER");

  const effectiveRole = isClassAdmin
    ? "CLASS_ADMIN"
    : isMasterTrainer
    ? "MASTER_TRAINER"
    : isTrainer
    ? "TRAINER"
    : activeRole || systemRole || "GUEST";

  if (isClassAdmin) {
    return {
      canViewGeneral: true,
      canEditGeneral: !isClosedClass,
      canChangeStatus: true, // Class admin can change status even if closed
      canManageStaff: !isClosedClass,
      canViewTrainees: true,
      canManageTrainees: !isClosedClass,
      canViewCalendar: true,
      canManageCalendar: !isClosedClass,
      canViewAttendance: true,
      canEditAttendance: !isClosedClass,
      canViewActivities: true,
      canEditMarks: !isClosedClass,
      isClosedClass,
      effectiveRole,
    };
  }

  if (isMasterTrainer) {
    return {
      canViewGeneral: true,
      canEditGeneral: false,
      canChangeStatus: false,
      canManageStaff: false,
      canViewTrainees: true,
      canManageTrainees: false,
      canViewCalendar: true,
      canManageCalendar: !isClosedClass,
      canViewAttendance: true,
      canEditAttendance: !isClosedClass,
      canViewActivities: true,
      canEditMarks: !isClosedClass,
      isClosedClass,
      effectiveRole,
    };
  }

  if (isTrainer) {
    return {
      canViewGeneral: true,
      canEditGeneral: false,
      canChangeStatus: false,
      canManageStaff: false,
      canViewTrainees: true,
      canManageTrainees: false,
      canViewCalendar: true,
      canManageCalendar: false,
      canViewAttendance: true,
      canEditAttendance: !isClosedClass,
      canViewActivities: false, // Trainer has no access to Activities
      canEditMarks: !isClosedClass,
      isClosedClass,
      effectiveRole,
    };
  }

  // Default / unassigned
  return {
    canViewGeneral: false,
    canEditGeneral: false,
    canChangeStatus: false,
    canManageStaff: false,
    canViewTrainees: false,
    canManageTrainees: false,
    canViewCalendar: false,
    canManageCalendar: false,
    canViewAttendance: false,
    canEditAttendance: false,
    canViewActivities: false,
    canEditMarks: false,
    isClosedClass,
    effectiveRole,
  };
}
