import { validateForm, focusFirstError } from "@/shared/validation/form-validation";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { traineeFormRules, traineeErrorTab } from "../../validation/user.validation";
import { traineeApi, traineeQueryKeys } from "@/features/coursemanagement/api/trainee.api";
import type { AcademicStatus, TraineeProfile, TraineeSaveRequest, } from "@/features/coursemanagement/types/trainee.types";
import { FormActions, FormBody, FormFrame } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/shared/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Textarea } from "@/shared/components/ui/textarea";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Award, CheckCircle2, GraduationCap, Loader2, User, UserPlus, } from "lucide-react";
import React, { useEffect, useState } from "react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  traineeToEdit?: TraineeProfile | null;
  onSuccess: (savedTrainee?: TraineeProfile) => void;
}

export function TraineeFormModal({
  open,
  onOpenChange,
  traineeToEdit,
  onSuccess,
}: Props) {
  const validation = useFormValidation();
  const queryClient = useQueryClient();
  const isEditMode = !!traineeToEdit?.id;

  const [activeTab, setActiveTab] = useState<string>("personal");
  const [formError, setFormError] = useState<string | null>(null);

  // Form states
  const [traineeCode, setTraineeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [personalEmail, setPersonalEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [academicStatus, setAcademicStatus] = useState<AcademicStatus>("STUDYING");
  const [gender, setGender] = useState("MALE");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [cardId, setCardId] = useState("");
  const [fptAccount, setFptAccount] = useState("");
  const [address, setAddress] = useState("");
  const [gitlabUsername, setGitlabUsername] = useState("");

  // Academic
  const [university, setUniversity] = useState("");
  const [faculty, setFaculty] = useState("");
  const [major, setMajor] = useState("");
  const [universityGpa, setUniversityGpa] = useState<string>("");
  const [graduationYear, setGraduationYear] = useState<string>("");
  const [foreignLanguage, setForeignLanguage] = useState("");

  // Entry Information (S037)
  const [toeicScore, setToeicScore] = useState<string>("");
  const [englishCommunicationSkill, setEnglishCommunicationSkill] = useState("");
  const [technicalSkill, setTechnicalSkill] = useState("");
  const [interviewResult, setInterviewResult] = useState("");
  const [interviewRank, setInterviewRank] = useState("");

  useEffect(() => {
    if (open) {
      setFormError(null);
      if (traineeToEdit) {
        setTraineeCode(traineeToEdit.traineeCode || "");
        setFullName(traineeToEdit.fullName || "");
        setEmail(traineeToEdit.email || "");
        setPersonalEmail(traineeToEdit.personalEmail || "");
        setPhone(traineeToEdit.phone || "");
        setAcademicStatus(
          (traineeToEdit.academicStatus as AcademicStatus) || "STUDYING"
        );
        setGender(traineeToEdit.gender || "MALE");
        setDateOfBirth(traineeToEdit.dateOfBirth || "");
        setNationalId(traineeToEdit.nationalId || "");
        setCardId(traineeToEdit.cardId || "");
        setFptAccount(traineeToEdit.fptAccount || "");
        setAddress(traineeToEdit.address || "");
        setGitlabUsername(traineeToEdit.gitlabUsername || "");

        setUniversity(traineeToEdit.university || "");
        setFaculty(traineeToEdit.faculty || "");
        setMajor(traineeToEdit.major || "");
        setUniversityGpa(
          traineeToEdit.universityGpa != null
            ? String(traineeToEdit.universityGpa)
            : ""
        );
        setGraduationYear(
          traineeToEdit.graduationYear != null
            ? String(traineeToEdit.graduationYear)
            : ""
        );
        setForeignLanguage(traineeToEdit.foreignLanguage || "");

        setToeicScore(
          traineeToEdit.toeicScore != null ? String(traineeToEdit.toeicScore) : ""
        );
        setEnglishCommunicationSkill(
          traineeToEdit.englishCommunicationSkill || ""
        );
        setTechnicalSkill(traineeToEdit.technicalSkill || "");
        setInterviewResult(traineeToEdit.interviewResult || "");
        setInterviewRank(traineeToEdit.interviewRank || "");
      } else {
        // Reset defaults
        setTraineeCode("");
        setFullName("");
        setEmail("");
        setPersonalEmail("");
        setPhone("");
        setAcademicStatus("STUDYING");
        setGender("MALE");
        setDateOfBirth("");
        setNationalId("");
        setCardId("");
        setFptAccount("");
        setAddress("");
        setGitlabUsername("");

        setUniversity("");
        setFaculty("");
        setMajor("");
        setUniversityGpa("");
        setGraduationYear("");
        setForeignLanguage("");

        setToeicScore("");
        setEnglishCommunicationSkill("");
        setTechnicalSkill("");
        setInterviewResult("");
        setInterviewRank("");
      }
    }
  }, [open, traineeToEdit]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: TraineeSaveRequest = {
        traineeCode: traineeCode.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        personalEmail: personalEmail.trim() || undefined,
        phone: phone.trim() || undefined,
        academicStatus,
        gender,
        dateOfBirth: dateOfBirth || undefined,
        nationalId: nationalId.trim() || undefined,
        cardId: cardId.trim() || undefined,
        fptAccount: fptAccount.trim() || undefined,
        address: address.trim() || undefined,
        gitlabUsername: gitlabUsername.trim() || undefined,

        university: university.trim() || undefined,
        faculty: faculty.trim() || undefined,
        major: major.trim() || undefined,
        universityGpa: universityGpa ? Number(universityGpa) : undefined,
        graduationYear: graduationYear ? Number(graduationYear) : undefined,
        foreignLanguage: foreignLanguage.trim() || undefined,

        // Entry Info fields (S037)
        toeicScore: toeicScore ? Number(toeicScore) : undefined,
        englishCommunicationSkill: englishCommunicationSkill.trim() || undefined,
        technicalSkill: technicalSkill.trim() || undefined,
        interviewResult: interviewResult.trim() || undefined,
        interviewRank: interviewRank.trim() || undefined,
      };

      if (isEditMode && traineeToEdit?.id) {
        return traineeApi.updateTrainee(traineeToEdit.id, payload);
      }
      return traineeApi.createTrainee(payload);
    },
    onSuccess: (saved) => {
      toast.success(
        isEditMode
          ? `Updated profile for trainee ${fullName || traineeCode}.`
          : `Created new trainee ${fullName || traineeCode} successfully.`
      );
      void queryClient.invalidateQueries({ queryKey: traineeQueryKeys.all });
      onSuccess(saved);
      onOpenChange(false);
    },
    onError: (err: any) => {
      const fields = validation.capture(err);
      if (Object.keys(fields).length) setActiveTab(traineeErrorTab(Object.keys(fields)[0]));
      const msg = extractApiErrorMessage(err, "Failed to save trainee record.");
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (saveMutation.isPending) return;
    const errors = validateForm({ traineeCode, fullName, email, personalEmail, phone, nationalId, cardId, fptAccount, address, university, faculty, major, universityGpa, toeicScore, gitlabUsername }, traineeFormRules);
    validation.setErrors(errors);
    if (Object.keys(errors).length) {
      setActiveTab(traineeErrorTab(Object.keys(errors)[0]));
      const root = e.currentTarget as HTMLFormElement;
      requestAnimationFrame(() => focusFirstError(root, errors));
      return;
    }

    if (!traineeCode.trim()) {
      setFormError("Trainee Code is required.");
      setActiveTab("personal");
      return;
    }
    if (!fullName.trim()) {
      setFormError("Full Name is required.");
      setActiveTab("personal");
      return;
    }
    if (!email.trim()) {
      setFormError("Primary Email is required.");
      setActiveTab("personal");
      return;
    }

    saveMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl  flex flex-col p-0  um-form app-form-dialog">
        <FormFrame onSubmit={handleSubmit} ><DialogHeader className="p-6 pb-2">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              <DialogTitle>
                {isEditMode ? "Edit Trainee Profile" : "Add New Trainee"}
              </DialogTitle>
            </div>
            <DialogDescription>
              {isEditMode
                ? "Update personal, academic, and entry evaluation information for this trainee."
                : "Register a new trainee into the Academy system with full personal and entry records."}
            </DialogDescription>
          </DialogHeader><FormBody tabIndex={-1} className="px-1"><FormValidationSummary errors={validation.errors} />

          {formError && (
            <div className="mx-6 mb-2 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex-1  px-6 py-2">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="personal" className="flex items-center gap-1.5 text-xs">
                  <User className="h-3.5 w-3.5" />
                  <span>Personal (S036)</span>
                </TabsTrigger>
                <TabsTrigger value="academic" className="flex items-center gap-1.5 text-xs">
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>Academic</span>
                </TabsTrigger>
                <TabsTrigger value="entry" className="flex items-center gap-1.5 text-xs">
                  <Award className="h-3.5 w-3.5" />
                  <span>Entry Info (S037)</span>
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: PERSONAL INFO */}
              <TabsContent value="personal" className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="trainee-code">Trainee Code *</Label>
                    <Input name="traineeCode" aria-invalid={!!validation.errors["traineeCode"]?.length} aria-describedby={validation.errors["traineeCode"]?.length ? "traineeCode-error" : undefined} maxLength={traineeFormRules["traineeCode"]?.maxLength} min={traineeFormRules["traineeCode"]?.min} max={traineeFormRules["traineeCode"]?.max}
                      id="trainee-code"
                      placeholder="e.g. TRN00123"
                      value={traineeCode}
                      onChange={(e) => { setTraineeCode(e.target.value); validation.clear("traineeCode"); }}
                      required
                    /><FieldError id="traineeCode-error" errors={validation.errors["traineeCode"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="full-name">Full Name *</Label>
                    <Input name="fullName" aria-invalid={!!validation.errors["fullName"]?.length} aria-describedby={validation.errors["fullName"]?.length ? "fullName-error" : undefined} maxLength={traineeFormRules["fullName"]?.maxLength} min={traineeFormRules["fullName"]?.min} max={traineeFormRules["fullName"]?.max}
                      id="full-name"
                      placeholder="e.g. Nguyen Van A"
                      value={fullName}
                      onChange={(e) => { setFullName(e.target.value); validation.clear("fullName"); }}
                      required
                    /><FieldError id="fullName-error" errors={validation.errors["fullName"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="primary-email">Primary Email *</Label>
                    <Input name="email" aria-invalid={!!validation.errors["email"]?.length} aria-describedby={validation.errors["email"]?.length ? "email-error" : undefined} maxLength={traineeFormRules["email"]?.maxLength} min={traineeFormRules["email"]?.min} max={traineeFormRules["email"]?.max}
                      id="primary-email"
                      type="email"
                      placeholder="trainee@fpt.com"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); validation.clear("email"); }}
                      required
                    /><FieldError id="email-error" errors={validation.errors["email"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="personal-email">Personal Email</Label>
                    <Input name="personalEmail" aria-invalid={!!validation.errors["personalEmail"]?.length} aria-describedby={validation.errors["personalEmail"]?.length ? "personalEmail-error" : undefined} maxLength={traineeFormRules["personalEmail"]?.maxLength} min={traineeFormRules["personalEmail"]?.min} max={traineeFormRules["personalEmail"]?.max}
                      id="personal-email"
                      type="email"
                      placeholder="personal@gmail.com"
                      value={personalEmail}
                      onChange={(e) => { setPersonalEmail(e.target.value); validation.clear("personalEmail"); }}
                    /><FieldError id="personalEmail-error" errors={validation.errors["personalEmail"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone-num">Phone Number</Label>
                    <Input name="phone" aria-invalid={!!validation.errors["phone"]?.length} aria-describedby={validation.errors["phone"]?.length ? "phone-error" : undefined} maxLength={traineeFormRules["phone"]?.maxLength} min={traineeFormRules["phone"]?.min} max={traineeFormRules["phone"]?.max}
                      id="phone-num"
                      placeholder="0912345678"
                      value={phone}
                      onChange={(e) => { setPhone(e.target.value); validation.clear("phone"); }}
                    /><FieldError id="phone-error" errors={validation.errors["phone"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="academic-status">Academic Status</Label>
                    <Select
                      value={academicStatus}
                      onValueChange={(val) => setAcademicStatus(val as AcademicStatus)}
                    >
                      <SelectTrigger id="academic-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="STUDYING">Studying</SelectItem>
                        <SelectItem value="RESERVED">Reserved</SelectItem>
                        <SelectItem value="DROPPED_OUT">Dropped Out</SelectItem>
                        <SelectItem value="GRADUATED">Graduated</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="dob">Date of Birth</Label>
                    <Input name="dateOfBirth" aria-invalid={!!validation.errors["dateOfBirth"]?.length} aria-describedby={validation.errors["dateOfBirth"]?.length ? "dateOfBirth-error" : undefined} maxLength={traineeFormRules["dateOfBirth"]?.maxLength} min={traineeFormRules["dateOfBirth"]?.min} max={traineeFormRules["dateOfBirth"]?.max}
                      id="dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => { setDateOfBirth(e.target.value); validation.clear("dateOfBirth"); }}
                    /><FieldError id="dateOfBirth-error" errors={validation.errors["dateOfBirth"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gender-select">Gender</Label>
                    <Select value={gender} onValueChange={setGender}>
                      <SelectTrigger id="gender-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MALE">Male</SelectItem>
                        <SelectItem value="FEMALE">Female</SelectItem>
                        <SelectItem value="OTHER">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="national-id">National ID (CCCD)</Label>
                    <Input name="nationalId" aria-invalid={!!validation.errors["nationalId"]?.length} aria-describedby={validation.errors["nationalId"]?.length ? "nationalId-error" : undefined} maxLength={traineeFormRules["nationalId"]?.maxLength} min={traineeFormRules["nationalId"]?.min} max={traineeFormRules["nationalId"]?.max}
                      id="national-id"
                      placeholder="12 digits"
                      value={nationalId}
                      onChange={(e) => { setNationalId(e.target.value); validation.clear("nationalId"); }}
                    /><FieldError id="nationalId-error" errors={validation.errors["nationalId"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="card-id">Card / Badge ID</Label>
                    <Input name="cardId" aria-invalid={!!validation.errors["cardId"]?.length} aria-describedby={validation.errors["cardId"]?.length ? "cardId-error" : undefined} maxLength={traineeFormRules["cardId"]?.maxLength} min={traineeFormRules["cardId"]?.min} max={traineeFormRules["cardId"]?.max}
                      id="card-id"
                      placeholder="Employee or Card ID"
                      value={cardId}
                      onChange={(e) => { setCardId(e.target.value); validation.clear("cardId"); }}
                    /><FieldError id="cardId-error" errors={validation.errors["cardId"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="fpt-acc">FPT Account</Label>
                    <Input name="fptAccount" aria-invalid={!!validation.errors["fptAccount"]?.length} aria-describedby={validation.errors["fptAccount"]?.length ? "fptAccount-error" : undefined} maxLength={traineeFormRules["fptAccount"]?.maxLength} min={traineeFormRules["fptAccount"]?.min} max={traineeFormRules["fptAccount"]?.max}
                      id="fpt-acc"
                      placeholder="e.g. Anv12"
                      value={fptAccount}
                      onChange={(e) => { setFptAccount(e.target.value); validation.clear("fptAccount"); }}
                    /><FieldError id="fptAccount-error" errors={validation.errors["fptAccount"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gitlab-acc">Gitlab Account</Label>
                    <Input name="gitlabUsername" aria-invalid={!!validation.errors["gitlabUsername"]?.length} aria-describedby={validation.errors["gitlabUsername"]?.length ? "gitlabUsername-error" : undefined} maxLength={traineeFormRules["gitlabUsername"]?.maxLength} min={traineeFormRules["gitlabUsername"]?.min} max={traineeFormRules["gitlabUsername"]?.max}
                      id="gitlab-acc"
                      placeholder="e.g. nguyenva"
                      value={gitlabUsername}
                      onChange={(e) => { setGitlabUsername(e.target.value); validation.clear("gitlabUsername"); }}
                    /><FieldError id="gitlabUsername-error" errors={validation.errors["gitlabUsername"]} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="address-text">Permanent Address</Label>
                  <Input name="address" aria-invalid={!!validation.errors["address"]?.length} aria-describedby={validation.errors["address"]?.length ? "address-error" : undefined} maxLength={traineeFormRules["address"]?.maxLength} min={traineeFormRules["address"]?.min} max={traineeFormRules["address"]?.max}
                    id="address-text"
                    placeholder="Full residential address"
                    value={address}
                    onChange={(e) => { setAddress(e.target.value); validation.clear("address"); }}
                  /><FieldError id="address-error" errors={validation.errors["address"]} />
                </div>
              </TabsContent>

              {/* TAB 2: ACADEMIC INFO */}
              <TabsContent value="academic" className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="univ-name">University / College</Label>
                    <Input name="university" aria-invalid={!!validation.errors["university"]?.length} aria-describedby={validation.errors["university"]?.length ? "university-error" : undefined} maxLength={traineeFormRules["university"]?.maxLength} min={traineeFormRules["university"]?.min} max={traineeFormRules["university"]?.max}
                      id="univ-name"
                      placeholder="e.g. FPT University"
                      value={university}
                      onChange={(e) => { setUniversity(e.target.value); validation.clear("university"); }}
                    /><FieldError id="university-error" errors={validation.errors["university"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="faculty-name">Faculty</Label>
                    <Input name="faculty" aria-invalid={!!validation.errors["faculty"]?.length} aria-describedby={validation.errors["faculty"]?.length ? "faculty-error" : undefined} maxLength={traineeFormRules["faculty"]?.maxLength} min={traineeFormRules["faculty"]?.min} max={traineeFormRules["faculty"]?.max}
                      id="faculty-name"
                      placeholder="e.g. Information Technology"
                      value={faculty}
                      onChange={(e) => { setFaculty(e.target.value); validation.clear("faculty"); }}
                    /><FieldError id="faculty-error" errors={validation.errors["faculty"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="major-name">Major</Label>
                    <Input name="major" aria-invalid={!!validation.errors["major"]?.length} aria-describedby={validation.errors["major"]?.length ? "major-error" : undefined} maxLength={traineeFormRules["major"]?.maxLength} min={traineeFormRules["major"]?.min} max={traineeFormRules["major"]?.max}
                      id="major-name"
                      placeholder="e.g. Software Engineering"
                      value={major}
                      onChange={(e) => { setMajor(e.target.value); validation.clear("major"); }}
                    /><FieldError id="major-error" errors={validation.errors["major"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gpa-val">University GPA (4.0 scale)</Label>
                    <Input name="universityGpa" aria-invalid={!!validation.errors["universityGpa"]?.length} aria-describedby={validation.errors["universityGpa"]?.length ? "universityGpa-error" : undefined} maxLength={traineeFormRules["universityGpa"]?.maxLength}
                      id="gpa-val"
                      type="number"
                      step="0.01"
                      min="0"
                      max="4.0"
                      placeholder="e.g. 3.45"
                      value={universityGpa}
                      onChange={(e) => { setUniversityGpa(e.target.value); validation.clear("universityGpa"); }}
                    /><FieldError id="universityGpa-error" errors={validation.errors["universityGpa"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="grad-year">Graduation Year</Label>
                    <Input name="graduationYear" aria-invalid={!!validation.errors["graduationYear"]?.length} aria-describedby={validation.errors["graduationYear"]?.length ? "graduationYear-error" : undefined} maxLength={traineeFormRules["graduationYear"]?.maxLength} min={traineeFormRules["graduationYear"]?.min} max={traineeFormRules["graduationYear"]?.max}
                      id="grad-year"
                      type="number"
                      placeholder="e.g. 2025"
                      value={graduationYear}
                      onChange={(e) => { setGraduationYear(e.target.value); validation.clear("graduationYear"); }}
                    /><FieldError id="graduationYear-error" errors={validation.errors["graduationYear"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="lang-skills">Foreign Languages</Label>
                    <Input name="foreignLanguage" aria-invalid={!!validation.errors["foreignLanguage"]?.length} aria-describedby={validation.errors["foreignLanguage"]?.length ? "foreignLanguage-error" : undefined} maxLength={traineeFormRules["foreignLanguage"]?.maxLength} min={traineeFormRules["foreignLanguage"]?.min} max={traineeFormRules["foreignLanguage"]?.max}
                      id="lang-skills"
                      placeholder="e.g. English, Japanese N3"
                      value={foreignLanguage}
                      onChange={(e) => { setForeignLanguage(e.target.value); validation.clear("foreignLanguage"); }}
                    /><FieldError id="foreignLanguage-error" errors={validation.errors["foreignLanguage"]} />
                  </div>
                </div>
              </TabsContent>

              {/* TAB 3: ENTRY INFO (S037) */}
              <TabsContent value="entry" className="space-y-4 pt-1">
                <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
                  Record official entry evaluation scores and interview ratings according to FAMS S037 standard.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="toeic-score">TOEIC Score (0 - 990)</Label>
                    <Input name="toeicScore" aria-invalid={!!validation.errors["toeicScore"]?.length} aria-describedby={validation.errors["toeicScore"]?.length ? "toeicScore-error" : undefined} maxLength={traineeFormRules["toeicScore"]?.maxLength}
                      id="toeic-score"
                      type="number"
                      min="0"
                      max="990"
                      placeholder="e.g. 750"
                      value={toeicScore}
                      onChange={(e) => { setToeicScore(e.target.value); validation.clear("toeicScore"); }}
                    /><FieldError id="toeicScore-error" errors={validation.errors["toeicScore"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="interview-rank">Interview Rank</Label>
                    <Select value={interviewRank} onValueChange={setInterviewRank}>
                      <SelectTrigger id="interview-rank">
                        <SelectValue placeholder="Select rank (A/B/C/D)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">Rank A (Excellent)</SelectItem>
                        <SelectItem value="B">Rank B (Good)</SelectItem>
                        <SelectItem value="C">Rank C (Average)</SelectItem>
                        <SelectItem value="D">Rank D (Below Average)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="english-comm">English Communication Skill</Label>
                    <Input name="englishCommunicationSkill" aria-invalid={!!validation.errors["englishCommunicationSkill"]?.length} aria-describedby={validation.errors["englishCommunicationSkill"]?.length ? "englishCommunicationSkill-error" : undefined} maxLength={traineeFormRules["englishCommunicationSkill"]?.maxLength} min={traineeFormRules["englishCommunicationSkill"]?.min} max={traineeFormRules["englishCommunicationSkill"]?.max}
                      id="english-comm"
                      placeholder="e.g. Fluent, Intermediate, Confident"
                      value={englishCommunicationSkill}
                      onChange={(e) => { setEnglishCommunicationSkill(e.target.value); validation.clear("englishCommunicationSkill"); }}
                    /><FieldError id="englishCommunicationSkill-error" errors={validation.errors["englishCommunicationSkill"]} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="interview-res">Interview Result</Label>
                    <Input name="interviewResult" aria-invalid={!!validation.errors["interviewResult"]?.length} aria-describedby={validation.errors["interviewResult"]?.length ? "interviewResult-error" : undefined} maxLength={traineeFormRules["interviewResult"]?.maxLength} min={traineeFormRules["interviewResult"]?.min} max={traineeFormRules["interviewResult"]?.max}
                      id="interview-res"
                      placeholder="e.g. Passed, Conditional Pass"
                      value={interviewResult}
                      onChange={(e) => { setInterviewResult(e.target.value); validation.clear("interviewResult"); }}
                    /><FieldError id="interviewResult-error" errors={validation.errors["interviewResult"]} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tech-skill">Technical Skill Assessment</Label>
                  <Textarea name="technicalSkill" aria-invalid={!!validation.errors["technicalSkill"]?.length} aria-describedby={validation.errors["technicalSkill"]?.length ? "technicalSkill-error" : undefined} maxLength={traineeFormRules["technicalSkill"]?.maxLength}
                    id="tech-skill"
                    placeholder="Enter assessed technologies or notes (e.g. Java Core, OOP, Spring Boot, MySQL, RESTful API)..."
                    value={technicalSkill}
                    onChange={(e) => { setTechnicalSkill(e.target.value); validation.clear("technicalSkill"); }}
                    rows={3}
                  /><FieldError id="technicalSkill-error" errors={validation.errors["technicalSkill"]} />
                </div>
              </TabsContent>
            </Tabs>
          </div>

          </FormBody><FormActions className="p-6 pt-3 border-t bg-muted/10 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {isEditMode ? "Save Changes" : "Create Trainee"}
                </>
              )}
            </Button>
          </FormActions></FormFrame>
      </DialogContent>
    </Dialog>
  );
}
