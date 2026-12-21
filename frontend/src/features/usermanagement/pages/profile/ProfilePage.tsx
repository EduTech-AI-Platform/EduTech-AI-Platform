import { validateForm as validateValues, getServerFieldErrors } from "@/shared/validation/form-validation";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { passwordChangeRules } from "../../validation/security.validation";
import { auditApi, profileApi, skillApi, passwordPolicyApi } from "@/features/usermanagement/api";
import { PwnedPasswordAlert } from "@/features/usermanagement/components/password";
import { entityConfig as auditConfig } from "@/features/usermanagement/crud-configs/audit.config";
import { TwoFactorSettings } from "@/features/usermanagement/pages/profile/TwoFactorSettings";
import { ProfileCvPanel } from "./ProfileCvPanel";
import type { UserProfileDTO, UserSessionDTO } from "@/features/usermanagement/types";
import { setLogout } from "@/shared/auth/store/authSlice";
import type { RootState } from "@/shared/auth/store/store";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import "@/shared/components/form/form-layout.css";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Modal } from "@/shared/components/ui/modal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import type { Pagination } from "@/shared/types";
import { formatRoleLabel } from "@/shared/utils/rbac.utils";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Camera, Check, Clock, Cloud, Code, Database, Globe, History, Laptop, Layers, Layout, Lock, LogOut, Monitor, Plus, RefreshCw, Search, Server, Shield, ShieldAlert, Smartphone, Sparkles, Upload, User, X, } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const GENDER_LABEL: Record<string, string> = {
  MALE: "Male",
  FEMALE: "Female",
  OTHER: "Other",
};

function InfoRow({
  label,
  wide,
  colSpan,
  children,
}: {
  label: string;
  wide?: boolean;
  colSpan?: 2 | 3;
  children: React.ReactNode;
}) {
  const spanClass =
    colSpan === 3
      ? "sm:col-span-3"
      : colSpan === 2 || wide
        ? "sm:col-span-2"
        : undefined;
  return (
    <div className={spanClass}>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium text-foreground break-words">
        {children || "—"}
      </dd>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  helpText,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  helpText?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {helpText && <p className="text-xs text-muted-foreground">{helpText}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

interface SkillItem {
  id: number;
  name: string;
  code?: string;
  categoryId?: number;
  categoryName?: string;
}

interface ProfileResponsePayload extends Omit<UserProfileDTO, "skillIds"> {
  skillNames?: string[];
  skillIds?: Array<number | string>;
}

interface RawSkillRecord {
  id?: number | string;
  name?: string;
  code?: string;
  categoryId?: number | string;
  categoryName?: string;
}

interface SkillPageShape {
  items?: RawSkillRecord[];
  content?: RawSkillRecord[];
}

const getCategoryIcon = (categoryName?: string) => {
  const cat = (categoryName || "").toLowerCase();
  if (cat.includes("front") || cat.includes("ui") || cat.includes("web")) {
    return <Layout className="size-3.5 text-blue-500 shrink-0" />;
  }
  if (cat.includes("back") || cat.includes("api") || cat.includes("server")) {
    return <Server className="size-3.5 text-emerald-500 shrink-0" />;
  }
  if (cat.includes("data") || cat.includes("sql") || cat.includes("db")) {
    return <Database className="size-3.5 text-amber-500 shrink-0" />;
  }
  if (cat.includes("cloud") || cat.includes("devops") || cat.includes("infra")) {
    return <Cloud className="size-3.5 text-sky-500 shrink-0" />;
  }
  if (cat.includes("soft") || cat.includes("lang") || cat.includes("process")) {
    return <Sparkles className="size-3.5 text-purple-500 shrink-0" />;
  }
  return <Code className="size-3.5 text-muted-foreground shrink-0" />;
};

export default function ProfilePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { roles } = useSelector((state: RootState) => state.auth);

  const [profile, setProfile] = useState<UserProfileDTO | null>(null);
  const [formData, setFormData] = useState<UserProfileDTO>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingPolicy, setCheckingPolicy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [activePageTab, setActivePageTab] = useState<string>("overview");
  const [errorMap, setErrorMap] = useState<Record<string, string>>({});

  // Categorized skill management backed by real Skill & SkillCategory database records
  const [availableSkills, setAvailableSkills] = useState<SkillItem[]>([]);
  const [selectedSkillId, setSelectedSkillId] = useState<string>("");
  const [skillSearchQuery, setSkillSearchQuery] = useState<string>("");
  const [activeCategoryTab, setActiveCategoryTab] = useState<string>("ALL");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Sessions management modal (UFR-SYS-003)
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [sessions, setSessions] = useState<UserSessionDTO[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionActionDialog, setSessionActionDialog] = useState<{
    open: boolean;
    type: "revoke-all" | "revoke-others" | "revoke-one";
    sessionId?: number;
    title: string;
    description: string;
    confirmLabel: string;
  }>({
    open: false,
    type: "revoke-others",
    title: "",
    description: "",
    confirmLabel: "Confirm",
  });
  const [sessionActionLoading, setSessionActionLoading] = useState(false);

  // Password change revoke-others modal
  const [passwordChangeDialog, setPasswordChangeDialog] = useState(false);

  // User-scoped Audit API mapped to project's standard audits schema
  const profileAuditApi = useMemo(
    () => ({
      ...auditApi,
      getPage: async (pagination: Pagination, search?: string) => {
        const data = await profileApi.getAuditLogs();
        let list = Array.isArray(data) ? [...data] : [];
        if (search && search.trim()) {
          const q = search.trim().toLowerCase();
          list = list.filter(
            (item) =>
              item.action?.toLowerCase().includes(q) ||
              item.object?.toLowerCase().includes(q) ||
              item.description?.toLowerCase().includes(q) ||
              item.actor?.toLowerCase().includes(q)
          );
        }
        const page = pagination?.page ?? 0;
        const size = pagination?.size ?? 10;
        const start = page * size;
        const content = list.slice(start, start + size);
        return {
          content,
          items: content,
          page,
          size,
          totalPages: Math.ceil(list.length / size) || 1,
          totalElements: list.length,
          hasNext: start + size < list.length,
          hasPrevious: page > 0,
        };
      },
    }),
    []
  );

  // Use the project's standard audits datatable hook
  const auditTable = useProTable(profileAuditApi, auditConfig.schema, {
    permissionOverrides: {
      canRead: true,
      canCreate: false,
      canUpdate: false,
      canDelete: false,
      canImport: false,
      canExport: false,
    },
  });

  useEffect(() => {
    loadProfile();
    loadAvailableSkills();
    loadSessions();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data: ProfileResponsePayload = await profileApi.getProfile();

      const rawSkills = data.skillNames ?? data.skills ?? [];
      const rawSkillIds = (data.skillIds ?? []).map(Number);
      const normalizedData: UserProfileDTO = { ...data, skills: rawSkills, skillIds: rawSkillIds };

      if (Array.isArray(rawSkills) && Array.isArray(rawSkillIds) && rawSkills.length === rawSkillIds.length) {
        setAvailableSkills((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          rawSkills.forEach((name: string, i: number) => {
            const id = rawSkillIds[i];
            if (!map.has(id)) {
              map.set(id, { id, name, categoryName: "General" });
            }
          });
          return Array.from(map.values());
        });
      }

      setProfile(normalizedData);
      setFormData({ ...normalizedData, password: "" });
      setErrorMap({});
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to load user profile"));
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableSkills = async () => {
    try {
      const res = (await skillApi.getPage({ page: 0, size: 500 })) as SkillPageShape | RawSkillRecord[];
      const items = Array.isArray(res) ? res : res?.items || res?.content || [];
      if (Array.isArray(items)) {
        setAvailableSkills((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          items
            .filter((s): s is RawSkillRecord & { name: string } => Boolean(s && s.name))
            .forEach((s) => {
              map.set(Number(s.id), {
                id: Number(s.id),
                name: s.name,
                code: s.code,
                categoryId: s.categoryId ? Number(s.categoryId) : undefined,
                categoryName: s.categoryName || "Other Skills",
              });
            });
          return Array.from(map.values());
        });
      }
    } catch {
      // Optional load
    }
  };

  const loadSessions = async () => {
    try {
      setLoadingSessions(true);
      const data = await profileApi.getSessions();
      setSessions(Array.isArray(data) ? data : []);
    } catch {
      // Sessions load
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleInputChange = <K extends keyof UserProfileDTO>(field: K, value: UserProfileDTO[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMap[field]) {
      setErrorMap((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleStartEdit = () => {
    if (profile) {
      const profilePayload = profile as ProfileResponsePayload;
      const currentSkills = profilePayload.skillNames ?? profile.skills ?? [];
      const currentSkillIds = (profilePayload.skillIds ?? []).map(Number);
      setFormData({
        ...profile,
        password: "",
        skills: [...currentSkills],
        skillIds: [...currentSkillIds],
      });
    }
    setErrorMap({});
    setSelectedSkillId("");
    setSkillSearchQuery("");
    setActiveCategoryTab("ALL");
    setActivePageTab("overview");
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (profile) {
      const profilePayload = profile as ProfileResponsePayload;
      const currentSkills = profilePayload.skillNames ?? profile.skills ?? [];
      const currentSkillIds = (profilePayload.skillIds ?? []).map(Number);
      setFormData({
        ...profile,
        password: "",
        skills: [...currentSkills],
        skillIds: [...currentSkillIds],
      });
    }
    setErrorMap({});
    setSelectedSkillId("");
    setSkillSearchQuery("");
    setActiveCategoryTab("ALL");
    setIsEditing(false);
  };

  const handleAddSkillFromSelect = () => {
    if (!selectedSkillId) return;
    const skill = availableSkills.find((s) => String(s.id) === selectedSkillId);
    if (!skill) return;

    const currentSkills = formData.skills || [];
    if (currentSkills.some((s) => s.toLowerCase() === skill.name.toLowerCase())) {
      toast.info("Skill already added");
      return;
    }

    setFormData((prev) => ({
      ...prev,
      skills: [...(prev.skills || []), skill.name],
      skillIds: [...(prev.skillIds || []), skill.id],
    }));
    setSelectedSkillId("");
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    const idx = (formData.skills || []).findIndex(
      (s) => s.toLowerCase() === skillToRemove.toLowerCase()
    );
    const skillObj = availableSkills.find(
      (s) => s.name.toLowerCase() === skillToRemove.toLowerCase()
    );
    const idToRemove =
      skillObj?.id ??
      (idx >= 0 && formData.skillIds && formData.skillIds[idx] !== undefined
        ? formData.skillIds[idx]
        : undefined);

    setFormData((prev) => ({
      ...prev,
      skills: (prev.skills || []).filter((s) => s.toLowerCase() !== skillToRemove.toLowerCase()),
      skillIds:
        idToRemove !== undefined
          ? (prev.skillIds || []).filter((id) => id !== idToRemove)
          : prev.skillIds,
    }));
  };

  const handleToggleSkill = (skill: SkillItem) => {
    const currentSkills = formData.skills || [];
    const isSelected = currentSkills.some((s) => s.toLowerCase() === skill.name.toLowerCase());
    if (isSelected) {
      handleRemoveSkill(skill.name);
    } else {
      setFormData((prev) => ({
        ...prev,
        skills: [...(prev.skills || []), skill.name],
        skillIds: [...(prev.skillIds || []), skill.id],
      }));
    }
  };

  const handleSelectAllCategory = (categorySkills: SkillItem[]) => {
    const currentSkills = [...(formData.skills || [])];
    const currentSkillIds = [...(formData.skillIds || [])];

    categorySkills.forEach((skill) => {
      if (!currentSkills.some((s) => s.toLowerCase() === skill.name.toLowerCase())) {
        currentSkills.push(skill.name);
        currentSkillIds.push(skill.id);
      }
    });

    setFormData((prev) => ({
      ...prev,
      skills: currentSkills,
      skillIds: currentSkillIds,
    }));
  };

  const handleClearCategory = (categorySkills: SkillItem[]) => {
    const toRemoveNames = new Set(categorySkills.map((s) => s.name.toLowerCase()));
    const toRemoveIds = new Set(categorySkills.map((s) => s.id));

    setFormData((prev) => ({
      ...prev,
      skills: (prev.skills || []).filter((s) => !toRemoveNames.has(s.toLowerCase())),
      skillIds: (prev.skillIds || []).filter((id) => !toRemoveIds.has(id)),
    }));
  };

  // Group available skills by parent category
  const groupedSkills = useMemo(() => {
    const groups: Record<string, SkillItem[]> = {};
    availableSkills.forEach((skill) => {
      const cat = skill.categoryName?.trim() || "Other Skills";
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(skill);
    });

    const preferredOrder = [
      "Frontend",
      "Backend",
      "Database",
      "Cloud/DevOps",
      "DevOps & Cloud",
      "Soft Skills",
      "Technical",
    ];

    const sortedCategories = Object.keys(groups).sort((a, b) => {
      const idxA = preferredOrder.indexOf(a);
      const idxB = preferredOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });

    return sortedCategories.map((catName) => ({
      categoryName: catName,
      skills: groups[catName].sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }, [availableSkills]);

  // Group user's current skills by their parent category for view mode
  const userGroupedSkills = useMemo(() => {
    const userSkills = profile?.skills || [];
    if (userSkills.length === 0) return [];

    const skillCategoryMap = new Map<string, string>();
    availableSkills.forEach((s) => {
      skillCategoryMap.set(s.name.toLowerCase(), s.categoryName || "General");
    });

    const groups: Record<string, string[]> = {};
    userSkills.forEach((skillName) => {
      const cat = skillCategoryMap.get(skillName.toLowerCase()) || "General";
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(skillName);
    });

    const preferredOrder = [
      "Frontend",
      "Backend",
      "Database",
      "Cloud/DevOps",
      "DevOps & Cloud",
      "Soft Skills",
      "Technical",
      "General",
    ];

    return Object.keys(groups)
      .sort((a, b) => {
        const idxA = preferredOrder.indexOf(a);
        const idxB = preferredOrder.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.localeCompare(b);
      })
      .map((catName) => ({
        categoryName: catName,
        skills: groups[catName].sort((a, b) => a.localeCompare(b)),
      }));
  }, [profile?.skills, availableSkills]);

  // List of category tabs in edit mode
  const categoryTabList = useMemo(() => {
    return ["ALL", ...groupedSkills.map((g) => g.categoryName)];
  }, [groupedSkills]);

  // Filtered grouped skills based on search term & active category tab
  const filteredGroupedSkills = useMemo(() => {
    const q = skillSearchQuery.trim().toLowerCase();
    return groupedSkills
      .filter((group) => activeCategoryTab === "ALL" || group.categoryName === activeCategoryTab)
      .map((group) => ({
        ...group,
        skills: group.skills.filter(
          (s) =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            group.categoryName.toLowerCase().includes(q)
        ),
      }))
      .filter((group) => group.skills.length > 0);
  }, [groupedSkills, skillSearchQuery, activeCategoryTab]);

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, WebP, GIF)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Avatar image size must not exceed 5MB");
      return;
    }

    try {
      setUploadingAvatar(true);
      const res = await profileApi.uploadAvatar(file);
      const newAvatarUrl = res.avatarUrl;

      setProfile((prev) => (prev ? { ...prev, avatarUrl: newAvatarUrl } : null));
      setFormData((prev) => ({ ...prev, avatarUrl: newAvatarUrl }));
      toast.success("Avatar uploaded successfully to Supabase Storage");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to upload avatar"));
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const validateForm = (): boolean => {
    const fieldErrors = validateValues({ phone: formData.phone, address: formData.address }, { phone: { maxLength: 20 }, address: { maxLength: 500 } });
    const errors = Object.fromEntries(Object.entries(fieldErrors).map(([field, messages]) => [field, messages.join(" ")]));

    if (Object.keys(errors).length > 0) {
      setErrorMap(errors);
      requestAnimationFrame(() => { const field = document.getElementById(Object.keys(errors)[0]); field?.focus(); field?.scrollIntoView?.({ block: "nearest" }); });
      toast.error("Please correct the form errors before saving");
      return false;
    }
    setErrorMap({});
    return true;
  };

  const handleSaveClick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || checkingPolicy || !validateForm()) return;

    // If user changed password, prompt whether to revoke other sessions (UFR-SYS-003)
    if (formData.password && formData.password.trim().length > 0) {
      setCheckingPolicy(true);
      try {
        const policy = await passwordPolicyApi.getPublic();
        const errors = validateValues({ password: formData.password.trim() }, passwordChangeRules(policy));
        setErrorMap(Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, messages.join(" ")])));
        if (Object.keys(errors).length) return;
      } catch {
        toast.error("Could not load password policy. Please retry before saving.");
        return;
      } finally { setCheckingPolicy(false); }
      setPasswordChangeDialog(true);
      return;
    }

    executeSave(false);
  };

  const executeSave = async (revokeOtherSessions: boolean) => {
    if (saving || checkingPolicy) return;
    setPasswordChangeDialog(false);
    try {
      setSaving(true);
      const payload: Partial<UserProfileDTO> = {
        phone: formData.phone,
        address: formData.address,
        avatarUrl: formData.avatarUrl,
        skills: formData.skills,
        skillIds: formData.skillIds,
        revokeOtherSessions,
      };

      if (formData.password && formData.password.trim().length > 0) {
        payload.password = formData.password.trim();
      }

      const updated = (await profileApi.updateProfile(payload)) as ProfileResponsePayload;

      const rawSkills = updated.skillNames ?? updated.skills ?? formData.skills ?? [];
      const rawSkillIds = (updated.skillIds ?? formData.skillIds ?? []).map(Number);
      const normalizedUpdated: UserProfileDTO = {
        ...updated,
        skills: rawSkills,
        skillIds: rawSkillIds,
      };

      setProfile(normalizedUpdated);
      setFormData({ ...normalizedUpdated, password: "" });
      setIsEditing(false);
      toast.success(
        revokeOtherSessions
          ? "Profile and password updated. Logged out of other devices."
          : "Profile updated successfully"
      );
      loadSessions();
      queryClient.invalidateQueries({ queryKey: ["entities", auditConfig.schema.entityName] });
    } catch (err: unknown) {
      const backendErrors = getServerFieldErrors(err);
      if (backendErrors && typeof backendErrors === "object") {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(backendErrors)) {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        }
        setErrorMap(mapped);
      }
      toast.error(getApiErrorMessage(err, "Failed to update profile"));
    } finally {
      setSaving(false);
    }
  };

  // Session revoke actions
  const handleConfirmSessionAction = async () => {
    try {
      setSessionActionLoading(true);
      if (sessionActionDialog.type === "revoke-all") {
        await profileApi.revokeAllSessions();
        toast.success("All sessions have been revoked. Logging out...");
        setSessionActionDialog((prev) => ({ ...prev, open: false }));
        setSessionsModalOpen(false);
        // Clear access token 'token' in localStorage and reset auth state
        dispatch(setLogout());
        navigate("/login", { replace: true });
        return;
      } else if (sessionActionDialog.type === "revoke-others") {
        await profileApi.revokeOtherSessions();
        toast.success("All other active sessions have been logged out.");
      } else if (sessionActionDialog.type === "revoke-one" && sessionActionDialog.sessionId) {
        const isCurrentSession = sessions.find((s) => s.id === sessionActionDialog.sessionId)?.isCurrent;
        await profileApi.revokeSession(sessionActionDialog.sessionId);
        if (isCurrentSession) {
          toast.success("Current session terminated. Logging out...");
          setSessionActionDialog((prev) => ({ ...prev, open: false }));
          setSessionsModalOpen(false);
          // Clear access token 'token' in localStorage and reset auth state
          dispatch(setLogout());
          navigate("/login", { replace: true });
          return;
        } else {
          toast.success("Session terminated successfully.");
        }
      }
      setSessionActionDialog((prev) => ({ ...prev, open: false }));
      loadSessions();
      queryClient.invalidateQueries({ queryKey: ["entities", auditConfig.schema.entityName] });
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to revoke session"));
    } finally {
      setSessionActionLoading(false);
    }
  };

  if (loading) {
    return (
      <MainLayout pathName={{ profile: "Profile" }}>
        <div className="flex h-64 items-center justify-center">
          <RefreshCw className="size-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Loading profile…</span>
        </div>
      </MainLayout>
    );
  }

  if (!profile) {
    return (
      <MainLayout pathName={{ profile: "Profile" }}>
        <div className="flex h-64 flex-col items-center justify-center gap-3">
          <p className="text-sm text-muted-foreground">Unable to load user profile.</p>
          <Button variant="outline" size="sm" onClick={loadProfile}>
            Retry
          </Button>
        </div>
      </MainLayout>
    );
  }

  const initials =
    `${profile?.firstName?.[0] || ""}${profile?.lastName?.[0] || ""}`.toUpperCase() || "U";
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
  const departmentDisplay = profile?.departmentName || profile?.departmentNames?.join(", ");
  const hasTraineeDetails = Boolean(
    profile?.major ||
      profile?.university ||
      profile?.gpa !== undefined ||
      profile?.academicStatus ||
      profile?.enrollmentDate
  );
  const hasInstructorDetails = Boolean(
    profile?.specialization ||
      profile?.degree ||
      profile?.experienceYears !== undefined ||
      profile?.contractType ||
      profile?.bio
  );

  return (
    <MainLayout pathName={{ profile: "Profile" }}>
      <div className="flex flex-1 min-h-0 w-full flex-col gap-3.5">
        {/* Compact Top Identity & Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative group size-13 sm:size-14 shrink-0">
              {profile?.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.firstName || "Avatar"}
                  className="size-13 sm:size-14 rounded-full border object-cover shadow-xs"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              ) : (
                <div className="flex size-13 sm:size-14 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                  {initials}
                </div>
              )}

              <label
                htmlFor="header-avatar-file-input"
                className="absolute inset-0 flex flex-col items-center justify-center rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                title="Upload avatar to Supabase"
              >
                {uploadingAvatar ? (
                  <RefreshCw className="size-4 animate-spin" />
                ) : (
                  <>
                    <Camera className="size-3.5" />
                    <span className="mt-0.5 text-[9px] font-medium">Change</span>
                  </>
                )}
                <input
                  id="header-avatar-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                  className="hidden"
                  onChange={handleAvatarFileSelect}
                  disabled={uploadingAvatar}
                />
              </label>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight leading-tight">
                  {fullName || "Profile"}
                </h1>
                {profile?.account && (
                  <Badge variant="outline" className="font-mono text-[11px] px-2 py-0">
                    {profile.account}
                  </Badge>
                )}
                {profile?.userType && (
                  <Badge variant="secondary" className="text-[11px] px-2 py-0">
                    {profile.userType}
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                <span className="truncate">{profile?.email || "—"}</span>
                {departmentDisplay && (
                  <>
                    <span aria-hidden="true" className="text-border">•</span>
                    <span className="truncate">{departmentDisplay}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                loadSessions();
                setSessionsModalOpen(true);
              }}
              className="h-8 gap-1.5 text-xs"
            >
              <Shield className="size-3.5 text-primary" />
              <span>Active Sessions</span>
              {sessions.length > 0 && (
                <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                  {sessions.length}
                </Badge>
              )}
            </Button>

            {!isEditing ? (
              <Button type="button" size="sm" onClick={handleStartEdit} className="h-8 text-xs">
                Edit Profile
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEdit}
                  disabled={saving || checkingPolicy}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveClick}
                  disabled={saving || checkingPolicy}
                  className="h-8 text-xs"
                >
                  {checkingPolicy ? "Checking policy..." : saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Page Tabs: Single-Page Overview vs Separated Audit History */}
        <Tabs
          value={activePageTab}
          onValueChange={setActivePageTab}
          className="flex flex-1 min-h-0 flex-col gap-3.5"
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <TabsList className="w-fit max-w-full justify-start overflow-x-auto">
              <TabsTrigger value="overview" className="cursor-pointer gap-1.5 px-3 text-xs sm:text-sm">
                <User className="size-3.5" />
                <span>Overview</span>
              </TabsTrigger>
              <TabsTrigger value="cv" className="cursor-pointer gap-1.5 px-3 text-xs sm:text-sm">
                <span>CV của tôi</span>
              </TabsTrigger>
              <TabsTrigger value="audit" className="cursor-pointer gap-1.5 px-3 text-xs sm:text-sm">
                <History className="size-3.5" />
                <span>Activity &amp; Audit History</span>
                {auditTable.total > 0 && (
                  <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                    {auditTable.total}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Tab 1: Overview — All Profile Information & 2FA on One Screen */}
          <TabsContent
            value="overview"
            className="mt-0 flex-1 min-h-0 data-[state=inactive]:hidden"
          >
            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-stretch">
              {/* Left Column (7/12): Personal Information + Compact Two-Factor Authentication */}
              <div className="flex flex-col gap-3.5 lg:col-span-7">
                <Card className="flex-1 gap-3 py-3.5 shadow-xs">
                  <CardHeader className="px-4 pb-0 gap-1">
                    <CardTitle className="text-sm font-semibold">Personal Information</CardTitle>
                    <CardDescription className="text-xs">
                      Account identity details and your personal contact information.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1 px-4">
                    {isEditing ? (
                      <form onSubmit={handleSaveClick} className="space-y-4">
                        <fieldset className="contents" disabled={saving || checkingPolicy}>
                          <div className="rounded-lg border bg-muted/40 p-2.5 space-y-2">
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <ShieldAlert className="size-3.5 shrink-0 text-amber-500" />
                              <span>
                                Identity fields are managed by Administrator. Update your contact details and password below.
                              </span>
                            </div>
                            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 pt-0.5">
                              <InfoRow label="First name">{profile?.firstName}</InfoRow>
                              <InfoRow label="Last name">{profile?.lastName}</InfoRow>
                              <InfoRow label="Gender">
                                {profile?.gender ? GENDER_LABEL[profile.gender] ?? profile.gender : ""}
                              </InfoRow>
                              <InfoRow label="Email" colSpan={2}>{profile?.email}</InfoRow>
                              <InfoRow label="Date of birth">{profile?.dateOfBirth}</InfoRow>
                            </dl>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field id="phone" label="Phone" error={errorMap.phone}>
                              <Input
                                id="phone"
                                className="h-8 text-sm"
                                value={formData.phone || ""}
                                onChange={(e) => handleInputChange("phone", e.target.value)}
                              />
                            </Field>

                            <Field
                              id="password"
                              label="New Password"
                              error={errorMap.password}
                              helpText="Leave blank to keep current password"
                            >
                              <div className="relative">
                                <Input
                                  id="password"
                                  type="password"
                                  className="h-8 pr-8 text-sm"
                                  placeholder="Enter new password"
                                  value={formData.password || ""}
                                  onChange={(e) => handleInputChange("password", e.target.value)}
                                  aria-invalid={!!errorMap.password}
                                />
                                <Lock className="pointer-events-none absolute right-2.5 top-2 size-3.5 text-muted-foreground" />
                              </div>
                              <PwnedPasswordAlert password={formData.password || ""} className="mt-1.5" />
                            </Field>

                            <div className="sm:col-span-2">
                              <Field id="address" label="Address" error={errorMap.address}>
                                <Input
                                  id="address"
                                  className="h-8 text-sm"
                                  value={formData.address || ""}
                                  onChange={(e) => handleInputChange("address", e.target.value)}
                                />
                              </Field>
                            </div>

                            <div className="sm:col-span-2">
                              <Field
                                id="avatarUrl"
                                label="Avatar"
                                error={errorMap.avatarUrl}
                                helpText="Upload an image to Supabase Storage or enter an image URL directly"
                              >
                                <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                                  <Input
                                    id="avatarUrl"
                                    placeholder="https://... or upload file"
                                    value={formData.avatarUrl || ""}
                                    onChange={(e) => handleInputChange("avatarUrl", e.target.value)}
                                    className="h-8 flex-1 text-sm"
                                  />
                                  <label
                                    htmlFor="form-avatar-file-input"
                                    className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium shadow-xs hover:bg-accent hover:text-accent-foreground cursor-pointer shrink-0 gap-1.5"
                                  >
                                    {uploadingAvatar ? (
                                      <RefreshCw className="size-3.5 animate-spin" />
                                    ) : (
                                      <Upload className="size-3.5" />
                                    )}
                                    <span>{uploadingAvatar ? "Uploading..." : "Upload File"}</span>
                                    <input
                                      id="form-avatar-file-input"
                                      type="file"
                                      accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                                      className="hidden"
                                      onChange={handleAvatarFileSelect}
                                      disabled={uploadingAvatar}
                                    />
                                  </label>
                                </div>
                              </Field>
                            </div>
                          </div>
                        </fieldset>
                      </form>
                    ) : (
                      <div className="space-y-3.5">
                        <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-3">
                          <InfoRow label="First name">{profile?.firstName}</InfoRow>
                          <InfoRow label="Last name">{profile?.lastName}</InfoRow>
                          <InfoRow label="Gender">
                            {profile?.gender ? GENDER_LABEL[profile.gender] ?? profile.gender : ""}
                          </InfoRow>
                          <InfoRow label="Email">{profile?.email}</InfoRow>
                          <InfoRow label="Phone">{profile?.phone}</InfoRow>
                          <InfoRow label="Date of birth">{profile?.dateOfBirth}</InfoRow>
                          <InfoRow label="Address" colSpan={3}>{profile?.address}</InfoRow>
                        </dl>

                        {hasTraineeDetails && (
                          <div className="border-t pt-3">
                            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Academic Profile
                            </h3>
                            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                              {profile?.academicStatus && (
                                <InfoRow label="Academic Status">{profile.academicStatus}</InfoRow>
                              )}
                              {profile?.university && (
                                <InfoRow label="University">{profile.university}</InfoRow>
                              )}
                              {profile?.major && <InfoRow label="Major">{profile.major}</InfoRow>}
                              {profile?.gpa !== undefined && (
                                <InfoRow label="GPA">{profile.gpa}</InfoRow>
                              )}
                              {profile?.enrollmentDate && (
                                <InfoRow label="Enrollment Date">{profile.enrollmentDate}</InfoRow>
                              )}
                            </dl>
                          </div>
                        )}

                        {hasInstructorDetails && (
                          <div className="border-t pt-3">
                            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Instructor Profile
                            </h3>
                            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                              {profile?.specialization && (
                                <InfoRow label="Specialization">{profile.specialization}</InfoRow>
                              )}
                              {profile?.degree && <InfoRow label="Degree">{profile.degree}</InfoRow>}
                              {profile?.experienceYears !== undefined && (
                                <InfoRow label="Experience">{profile.experienceYears} years</InfoRow>
                              )}
                              {profile?.contractType && (
                                <InfoRow label="Contract Type">{profile.contractType}</InfoRow>
                              )}
                              {profile?.bio && (
                                <InfoRow label="Bio" colSpan={3}>{profile.bio}</InfoRow>
                              )}
                            </dl>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Two-Factor Authentication inline on Overview */}
                <TwoFactorSettings compact />
              </div>

              {/* Right Column (5/12): Account Details + Skills & Competencies */}
              <div className="flex flex-col gap-3.5 lg:col-span-5">
                <Card className="shrink-0 gap-3 py-3.5 shadow-xs">
                  <CardHeader className="px-4 pb-0">
                    <CardTitle className="text-sm font-semibold">Account Details</CardTitle>
                  </CardHeader>
                  <CardContent className="px-4">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                      <InfoRow label="Account">{profile?.account}</InfoRow>
                      <InfoRow label="Department">{departmentDisplay}</InfoRow>
                      <InfoRow label="Levels">
                        {profile?.levelNames && profile.levelNames.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {profile.levelNames.map((name) => (
                              <Badge key={name} variant="secondary" className="text-[11px] px-1.5 py-0">
                                {name}
                              </Badge>
                            ))}
                          </div>
                        ) : profile?.levelCodes && profile.levelCodes.length > 0 ? (
                          profile.levelCodes.join(", ")
                        ) : null}
                      </InfoRow>
                      <InfoRow label="Roles">
                        {roles && roles.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {roles.map((r) => (
                              <Badge key={r} variant="secondary" className="text-[11px] px-1.5 py-0">
                                {formatRoleLabel(r)}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </InfoRow>
                    </dl>
                  </CardContent>
                </Card>

                <Card className="flex-1 flex flex-col min-h-0 gap-2.5 py-3.5 shadow-xs">
                  <CardHeader className="px-4 pb-0 gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                        <Layers className="size-4 text-primary" />
                        <span>Skills &amp; Competencies</span>
                      </CardTitle>
                      {isEditing ? (
                        <Badge variant="outline" className="text-[11px] font-normal px-1.5 py-0">
                          {formData.skills?.length || 0} selected
                        </Badge>
                      ) : (profile?.skills?.length ?? 0) > 0 ? (
                        <Badge variant="secondary" className="text-[11px] font-normal px-1.5 py-0">
                          {profile?.skills?.length}
                        </Badge>
                      ) : null}
                    </div>
                    <CardDescription className="text-xs">
                      {isEditing
                        ? "Select skills by category (Frontend, Backend, Database, Cloud/DevOps, Soft Skills)."
                        : "Verified skills categorized across engineering domains."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col min-h-0 px-4">
                    {isEditing ? (
                      <div className="space-y-2.5">
                        {/* Currently selected skills overview bar */}
                        {formData.skills && formData.skills.length > 0 ? (
                          <div className="rounded-lg border bg-muted/30 p-2 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                                Selected Skills ({formData.skills.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => setFormData((prev) => ({ ...prev, skills: [], skillIds: [] }))}
                                className="text-[11px] text-destructive hover:underline font-medium"
                              >
                                Clear all
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                              {formData.skills.map((skill) => (
                                <Badge
                                  key={skill}
                                  variant="secondary"
                                  className="flex items-center gap-1 py-0.5 px-2 bg-primary/10 text-primary border-primary/20 text-xs"
                                >
                                  <span>{skill}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSkill(skill)}
                                    className="rounded-full p-0.5 hover:bg-primary/20 text-primary/70 hover:text-primary"
                                    title={`Remove ${skill}`}
                                  >
                                    <X className="size-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-dashed p-2 text-center text-xs text-muted-foreground bg-muted/10">
                            No skills selected yet. Click any skill chip below to add.
                          </div>
                        )}

                        {/* Quick search input + Select dropdown with optgroup */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                          <div className="relative flex-1">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                            <Input
                              type="text"
                              placeholder="Search skills..."
                              value={skillSearchQuery}
                              onChange={(e) => setSkillSearchQuery(e.target.value)}
                              className="h-8 pl-8 text-xs"
                            />
                            {skillSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setSkillSearchQuery("")}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground"
                              >
                                <X className="size-3" />
                              </button>
                            )}
                          </div>

                          {/* Dropdown with optgroups for fast keyboard select + test compatibility */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <select
                              value={selectedSkillId}
                              onChange={(e) => setSelectedSkillId(e.target.value)}
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs max-w-[170px]"
                            >
                              <option value="">Select skill from system...</option>
                              {groupedSkills.map((group) => {
                                const availableInGroup = group.skills.filter(
                                  (s) => !(formData.skills || []).some((us) => us.toLowerCase() === s.name.toLowerCase())
                                );
                                if (availableInGroup.length === 0) return null;
                                return (
                                  <optgroup key={group.categoryName} label={group.categoryName}>
                                    {availableInGroup.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                );
                              })}
                            </select>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={handleAddSkillFromSelect}
                              disabled={!selectedSkillId}
                              className="h-8 shrink-0 px-2.5 text-xs"
                            >
                              <Plus className="mr-1 size-3" />
                              Add
                            </Button>
                          </div>
                        </div>

                        {/* Category tabs */}
                        <div className="flex flex-wrap items-center gap-1 border-b pb-1.5">
                          {categoryTabList.map((cat) => {
                            const count =
                              cat === "ALL"
                                ? availableSkills.length
                                : groupedSkills.find((g) => g.categoryName === cat)?.skills.length || 0;
                            const isSelectedTab = activeCategoryTab === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setActiveCategoryTab(cat)}
                                className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-all ${
                                  isSelectedTab
                                    ? "bg-primary text-primary-foreground shadow-xs"
                                    : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
                                }`}
                              >
                                {cat !== "ALL" && getCategoryIcon(cat)}
                                <span>{cat}</span>
                                <span
                                  className={`text-[10px] ${
                                    isSelectedTab ? "text-primary-foreground/80" : "text-muted-foreground/60"
                                  }`}
                                >
                                  ({count})
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Grouped interactive skill chips */}
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {filteredGroupedSkills.length > 0 ? (
                            filteredGroupedSkills.map((group) => {
                              const selectedCountInGroup = group.skills.filter((s) =>
                                (formData.skills || []).some((us) => us.toLowerCase() === s.name.toLowerCase())
                              ).length;
                              const allSelected = selectedCountInGroup === group.skills.length;

                              return (
                                <div key={group.categoryName} className="rounded-lg border bg-card/60 p-2 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                      {getCategoryIcon(group.categoryName)}
                                      <span className="text-xs font-semibold">{group.categoryName}</span>
                                      <span className="text-[10px] text-muted-foreground">
                                        ({selectedCountInGroup}/{group.skills.length})
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[11px]">
                                      {allSelected ? (
                                        <button
                                          type="button"
                                          onClick={() => handleClearCategory(group.skills)}
                                          className="text-muted-foreground hover:text-destructive transition-colors"
                                        >
                                          Deselect all
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleSelectAllCategory(group.skills)}
                                          className="text-primary hover:underline font-medium"
                                        >
                                          Select all
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap gap-1">
                                    {group.skills.map((skill) => {
                                      const isSelected = (formData.skills || []).some(
                                        (s) => s.toLowerCase() === skill.name.toLowerCase()
                                      );
                                      return (
                                        <button
                                          key={skill.id}
                                          type="button"
                                          onClick={() => handleToggleSkill(skill)}
                                          className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs transition-all cursor-pointer select-none ${
                                            isSelected
                                              ? "bg-primary text-primary-foreground font-medium shadow-xs ring-1 ring-primary"
                                              : "bg-background border border-input text-foreground hover:bg-accent hover:border-primary/50"
                                          }`}
                                        >
                                          {isSelected ? (
                                            <Check className="size-3 stroke-[2.5]" />
                                          ) : (
                                            <Plus className="size-3 text-muted-foreground" />
                                          )}
                                          <span>{skill.name}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-center py-3 text-xs text-muted-foreground">
                              No skills found matching "{skillSearchQuery}".
                            </p>
                          )}
                        </div>
                      </div>
                    ) : userGroupedSkills.length > 0 ? (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {userGroupedSkills.map((group) => (
                          <div
                            key={group.categoryName}
                            className="rounded-lg border bg-muted/20 p-2 space-y-1.5 hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                              {getCategoryIcon(group.categoryName)}
                              <span className="text-foreground font-medium">{group.categoryName}</span>
                              <span className="text-[10px] rounded-full bg-muted px-1.5 text-muted-foreground font-normal">
                                {group.skills.length}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {group.skills.map((skill) => (
                                <Badge
                                  key={skill}
                                  variant="secondary"
                                  className="px-2 py-0.5 text-xs font-medium border bg-background/80"
                                >
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-1 flex-col items-center justify-center py-4 text-center space-y-1">
                        <Layers className="size-6 text-muted-foreground/40 mb-0.5" />
                        <p className="text-xs font-medium text-muted-foreground">No skills recorded yet</p>
                        <p className="text-[11px] text-muted-foreground/70">
                          Click &quot;Edit Profile&quot; above to select your engineering &amp; soft skills.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="cv" className="mt-0">
            <ProfileCvPanel accountId={profile.id ?? profile.email ?? ""} />
          </TabsContent>

          {/* Tab 2: Activity & Audit History */}
          <TabsContent
            value="audit"
            className="mt-0 flex-1 min-h-0 flex flex-col data-[state=inactive]:hidden"
          >
            <Card className="flex-1 min-h-0 flex flex-col overflow-hidden gap-3 py-3.5 shadow-xs">
              <CardHeader className="px-4 pb-0 gap-1">
                <CardTitle className="text-sm font-semibold">Activity &amp; Audit History</CardTitle>
                <CardDescription className="text-xs">
                  Recent security events, sign-ins, and profile changes recorded for your account.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 min-h-0 px-4">
                <ProTable
                  table={auditTable}
                  hideActions
                  autoPageSize={false}
                  mode="default"
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Active Login Sessions Modal (UFR-SYS-003) */}
      <Modal
        open={sessionsModalOpen}
        onClose={() => setSessionsModalOpen(false)}
        title={
          <div className="flex items-center gap-2">
            <Shield className="size-5 text-primary" />
            <span>Active Login Sessions</span>
          </div>
        }
        size="md"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <p className="text-xs text-muted-foreground">
              Devices and browsers currently logged into your account.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={loadSessions}
                disabled={loadingSessions}
                className="h-8 text-xs"
              >
                <RefreshCw className={`mr-1 size-3 ${loadingSessions ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setSessionActionDialog({
                    open: true,
                    type: "revoke-others",
                    title: "Log out of all other devices?",
                    description:
                      "All other active browser and mobile sessions will be revoked. You will remain logged in on this device.",
                    confirmLabel: "Log out others",
                  })
                }
                disabled={sessions.length <= 1}
                className="h-8 text-xs"
              >
                <LogOut className="mr-1 size-3" />
                Log out others
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() =>
                  setSessionActionDialog({
                    open: true,
                    type: "revoke-all",
                    title: "Log out of all devices?",
                    description:
                      "This will immediately terminate all active sessions across all devices, including this one. You will need to log in again.",
                    confirmLabel: "Log out all devices",
                  })
                }
                disabled={sessions.length === 0}
                className="h-8 text-xs"
              >
                <ShieldAlert className="mr-1 size-3" />
                Log out all
              </Button>
            </div>
          </div>

          {loadingSessions ? (
            <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
              <RefreshCw className="mr-2 size-4 animate-spin" />
              Loading active sessions…
            </div>
          ) : sessions.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-sm text-muted-foreground">
              <Monitor className="mb-2 size-6 text-muted-foreground/50" />
              No active sessions found.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y rounded-md border">
              {sessions.map((sess) => {
                const isMobile =
                  sess.deviceInfo &&
                  (sess.deviceInfo.includes("iPhone") ||
                    sess.deviceInfo.includes("Android") ||
                    sess.deviceInfo.includes("iPad"));
                const DeviceIcon = isMobile ? Smartphone : sess.isCurrent ? Laptop : Monitor;

                return (
                  <div
                    key={sess.id}
                    className={`flex items-center justify-between p-3 transition-colors ${
                      sess.isCurrent ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex size-9 items-center justify-center rounded-full shrink-0 ${
                          sess.isCurrent ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <DeviceIcon className="size-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold">
                            {sess.deviceInfo || `Session #${sess.id}`}
                          </span>
                          {sess.deviceInfo && (
                            <span className="text-[11px] text-muted-foreground font-normal">
                              (Session #{sess.id})
                            </span>
                          )}
                          {sess.isCurrent ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400 text-[10px] px-1.5 py-0 font-medium">
                              Current Device
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              Active Device
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-1">
                            <Clock className="size-3" />
                            Started: {new Date(sess.createdAt).toLocaleString()}
                          </span>
                          {sess.ipAddress && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Globe className="size-3" />
                                IP: {sess.ipAddress}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span>Expires: {new Date(sess.expiryDate).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive text-xs shrink-0 ml-2"
                      onClick={() =>
                        setSessionActionDialog({
                          open: true,
                          type: "revoke-one",
                          sessionId: sess.id,
                          title: sess.isCurrent
                            ? "Log out of current device?"
                            : `Revoke ${sess.deviceInfo ? `${sess.deviceInfo} (Session #${sess.id})` : `session #${sess.id}`}?`,
                          description: sess.isCurrent
                            ? "This will terminate your current session on this device. You will be logged out and redirected to login."
                            : "This device will be immediately logged out and will require re-authentication.",
                          confirmLabel: sess.isCurrent ? "Log out this device" : "Revoke session",
                        })
                      }
                    >
                      {sess.isCurrent ? "Log out" : "Revoke"}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSessionsModalOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirmation Dialog for Session Actions */}
      <ConfirmDialog
        open={sessionActionDialog.open}
        title={sessionActionDialog.title}
        description={sessionActionDialog.description}
        confirmLabel={sessionActionDialog.confirmLabel}
        onConfirm={handleConfirmSessionAction}
        onCancel={() => setSessionActionDialog((prev) => ({ ...prev, open: false }))}
        loading={sessionActionLoading}
      />

      {/* Confirmation Modal when Password is Changed */}
      {passwordChangeDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Password Change Security</h3>
                <p className="text-xs text-muted-foreground">
                  You are changing your account password.
                </p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground">
              Would you like to log out of all other active devices and sessions to ensure your account security?
            </p>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPasswordChangeDialog(false)}
                disabled={saving || checkingPolicy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => executeSave(false)}
                disabled={saving || checkingPolicy}
              >
                Keep other sessions
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => executeSave(true)}
                disabled={saving || checkingPolicy}
              >
                Log out other devices
              </Button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
