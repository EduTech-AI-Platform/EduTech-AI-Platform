import {
  BookOpen,
  Calendar,
  CreditCard,
  FileBadge,
  GitBranch,
  Globe,
  GraduationCap,
  Home,
  IdCard,
  Mail,
  Phone,
  School,
  User,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { TraineeProfile } from "@/features/coursemanagement/types/trainee.types";

interface Props {
  trainee: TraineeProfile;
}

export function TraineeGeneralInfoTab({ trainee }: Props) {
  return (
    <div className="space-y-6">
      {/* 1. Personal & Identity Information */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            <span>Personal & Identity Details</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <IdCard className="h-3.5 w-3.5" /> Full Name
            </span>
            <p className="font-medium text-foreground">{trainee.fullName || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <FileBadge className="h-3.5 w-3.5" /> Trainee Code
            </span>
            <p className="font-semibold text-primary">{trainee.traineeCode || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> FPT Corporate Account
            </span>
            <p className="font-medium text-foreground">{trainee.fptAccount || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> Personal Email
            </span>
            <p className="font-medium text-foreground">{trainee.personalEmail || trainee.email || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" /> Phone Number
            </span>
            <p className="font-medium text-foreground">{trainee.phone || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Date of Birth
            </span>
            <p className="font-medium text-foreground">{trainee.dateOfBirth || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" /> Gender
            </span>
            <p className="font-medium text-foreground">{trainee.gender || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5" /> National ID (CCCD)
            </span>
            <p className="font-medium font-mono text-foreground">{trainee.nationalId || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5" /> Employee / Card ID
            </span>
            <p className="font-medium font-mono text-foreground">{trainee.cardId || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <GitBranch className="h-3.5 w-3.5" /> Gitlab Username
            </span>
            <p className="font-medium text-foreground">{trainee.gitlabUsername || "—"}</p>
          </div>

          <div className="space-y-1 md:col-span-2">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Home className="h-3.5 w-3.5" /> Permanent Address
            </span>
            <p className="font-medium text-foreground">{trainee.address || "—"}</p>
          </div>
        </CardContent>
      </Card>

      {/* 2. University & Education Background */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" />
            <span>Academic & University Background</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <School className="h-3.5 w-3.5" /> University / College
            </span>
            <p className="font-semibold text-foreground">{trainee.university || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> Faculty / Department
            </span>
            <p className="font-medium text-foreground">{trainee.faculty || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> Major
            </span>
            <p className="font-medium text-foreground">{trainee.major || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5" /> University GPA
            </span>
            <p className="font-semibold text-primary">
              {trainee.universityGpa != null ? `${trainee.universityGpa} / 4.0` : "—"}
            </p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Graduation Year
            </span>
            <p className="font-medium text-foreground">{trainee.graduationYear || "—"}</p>
          </div>

          <div className="space-y-1">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" /> Foreign Languages
            </span>
            <p className="font-medium text-foreground">{trainee.foreignLanguage || "—"}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
