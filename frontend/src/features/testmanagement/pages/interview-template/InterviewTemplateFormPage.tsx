import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import {
  interviewTemplateApi,
  type InterviewTemplateInput,
} from "@/features/testmanagement/api/interview-template.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { profileApi } from "@/features/usermanagement/api/profile.api";
import {
  interviewApi,
  type InterviewSet,
} from "@/features/testmanagement/pages/interview-questions/interview-api";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { usePermissions } from "@/shared/hooks/usePermissions";

const categoryLabels: Record<string, string> = {
  THEORY: "Lý thuyết",
  PROBLEM_SOLVING: "Giải quyết vấn đề",
  CV_PROJECTS: "Dự án trong CV",
  EXPERIENCE: "Kinh nghiệm",
  THINKING: "Tư duy",
};

function errorMessage(error: unknown, fallback = "Không thể lưu mẫu. Vui lòng thử lại."): string {
  if (isAxiosError<{ message?: string }>(error)) {
    if (error.response?.status === 403)
      return "Bạn không có quyền truy cập mẫu hoặc bộ câu hỏi.";
    if (error.response?.status === 404)
      return "Mẫu hoặc bộ câu hỏi không còn tồn tại.";
    if (error.response?.status === 409)
      return "Mẫu hoặc bộ câu hỏi đã thay đổi. Vui lòng tải lại trước khi lưu.";
    if (error.response?.status === 503)
      return "Không thể kết nối dịch vụ bộ câu hỏi. Vui lòng thử lại.";
    return (
      error.response?.data?.message || fallback
    );
  }
  return error instanceof Error
    ? error.message
    : fallback;
}

export default function InterviewTemplateFormPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { hasPermission, user } = usePermissions();
  const editing = Boolean(id && location.pathname.endsWith("/edit"));
  const readOnly = Boolean(id && !editing);
  const canEdit = hasPermission("INTERVIEW_CREATE");
  const {
    tenantOptions,
    departmentsQuery,
    isAccessError,
    refetchAccess,
  } = useAssessmentDepartments("INTERVIEW_CREATE", "tree");
  const { tenantOptions: readableTenants } =
    useAssessmentDepartments("INTERVIEW_READ", "tree");
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [duration, setDuration] = useState("");
  const [pressureId, setPressureId] = useState("");
  const [setId, setSetId] = useState("");
  const [setVersion, setSetVersion] = useState("");
  const [count, setCount] = useState("");
  const [required, setRequired] = useState<number[]>([]);
  const [source, setSource] = useState<InterviewSet | null>(null);
  const [formError, setFormError] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const initializedTemplate = useRef<string | null>(null);

  const template = useQuery({
    queryKey: ["interview-template", id],
    queryFn: () => interviewTemplateApi.get(id!),
    enabled: Boolean(id),
  });
  const profile = useQuery({
    queryKey: ["interview-template-profile", user.email],
    queryFn: profileApi.getProfile,
    enabled: !id && canEdit && Boolean(user.email),
    retry: false,
  });
  const effectiveTenantId = id ? departmentId : String(profile.data?.departmentId ?? "");
  const pressureLevels = useQuery({
    queryKey: ["interview-pressure-profiles"],
    queryFn: interviewTemplateApi.pressureProfiles,
    enabled: canEdit,
    retry: false,
  });
  const sets = useQuery({
    queryKey: ["interview-sets", user.email],
    queryFn: interviewApi.list,
    enabled: !readOnly && canEdit && Boolean(user.email),
    retry: false,
  });

  useEffect(() => {
    if (!template.data || initializedTemplate.current === template.data.id)
      return;
    const item = template.data;
    initializedTemplate.current = item.id;
    // Populate the editable form once when its server record arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(item.name);
    setTopic(item.topic);
    setDepartmentId(String(item.departmentId));
    setDuration(String(item.durationMinutes));
    setPressureId(item.pressureProfileId ?? "");
    setSetId(item.setId);
    setSetVersion(item.setUpdatedAt);
    setCount(String(item.questionCount));
    setRequired(
      item.questions.flatMap((question, index) =>
        question.required ? [index] : [],
      ),
    );
    setSource({
      id: item.setId,
      title: item.setTitle,
      updatedAt: item.setUpdatedAt,
      questions: item.questions,
    });
  }, [template.data]);

  const save = useMutation({
    mutationFn: async () => {
      const durationMinutes = Number(duration);
      const questionCount = Number(count);
      if (!id && (!effectiveTenantId || !tenantOptions.some((tenant) => tenant.id === Number(effectiveTenantId))))
        throw new Error("Không tìm thấy đơn vị chính được phép tạo mẫu cho tài khoản.");
      if (!name.trim() || !topic.trim() || !effectiveTenantId || !source)
        throw new Error("Vui lòng nhập đầy đủ thông tin và chọn bộ câu hỏi.");
      if (!Number.isInteger(durationMinutes) || durationMinutes < 1)
        throw new Error("Thời lượng phải là số phút lớn hơn 0.");
      if (
        !Number.isInteger(questionCount) ||
        questionCount < 1 ||
        questionCount > source.questions.length
      )
        throw new Error("Số câu phải từ 1 đến số câu trong bộ.");
      if (required.length > questionCount)
        throw new Error("Số câu bắt buộc không được vượt tổng số câu.");
      const current = sets.data?.find((item) => item.id === setId);
      if (!current || current.updatedAt !== setVersion)
        throw new Error(
          "Bộ câu hỏi đã thay đổi hoặc không còn khả dụng. Vui lòng chọn lại bộ trước khi lưu.",
        );
      const body: InterviewTemplateInput = {
        name: name.trim(),
        topic: topic.trim(),
        departmentId: Number(effectiveTenantId),
        durationMinutes,
        setId,
        expectedSetUpdatedAt: setVersion,
        questionCount,
        requiredIndexes: required,
        pressureProfileId: pressureId || undefined,
      };
      if (id) body.version = template.data?.version;
      return id
        ? interviewTemplateApi.update(id, body)
        : interviewTemplateApi.create(body);
    },
    onSuccess: async (saved) => {
      setName(saved.name);
      setTopic(saved.topic);
      setDepartmentId(String(saved.departmentId));
      setDuration(String(saved.durationMinutes));
      setPressureId(saved.pressureProfileId ?? "");
      setSetId(saved.setId);
      setSetVersion(saved.setUpdatedAt);
      setCount(String(saved.questionCount));
      setRequired(
        saved.questions.flatMap((question, index) =>
          question.required ? [index] : [],
        ),
      );
      setSource({
        id: saved.setId,
        title: saved.setTitle,
        updatedAt: saved.setUpdatedAt,
        questions: saved.questions,
      });
      initializedTemplate.current = saved.id;
      await cache.invalidateQueries({ queryKey: ["interview-templates"] });
      await cache.invalidateQueries({
        queryKey: ["interview-template", saved.id],
      });
      toast.success(id ? "Đã cập nhật mẫu" : "Đã tạo mẫu phỏng vấn");
      navigate(`/interview-templates/${saved.id}`);
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  function selectSet(nextId: string) {
    const selected = sets.data?.find((item) => item.id === nextId) ?? null;
    setSetId(nextId);
    setSource(selected);
    setSetVersion(selected?.updatedAt ?? "");
    setRequired([]);
    setCount(selected ? String(selected.questions.length) : "");
    setFormError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (step === 1) {
      if (!name.trim() || !topic.trim() || !duration || !effectiveTenantId) {
        setFormError("Vui lòng nhập đầy đủ thông tin mẫu và kiểm tra đơn vị.");
        return;
      }
      setStep(2);
      return;
    }
    save.mutate();
  }

  const currentSet = sets.data?.find((item) => item.id === setId);
  const sourceChanged = Boolean(
    editing &&
    setId &&
    sets.isSuccess &&
    (!currentSet || currentSet.updatedAt !== setVersion),
  );
  const disabled = readOnly || !canEdit || Boolean(template.data?.archived);

  return (
    <MainLayout
      pathName={{
        "interview-templates": "Mẫu phỏng vấn",
        create: "Tạo mẫu",
        edit: "Sửa mẫu",
      }}
    >
      <div className="mx-auto w-full max-w-4xl space-y-5 py-6">
        <Button
          variant="ghost"
          className="-ml-3"
          onClick={() => navigate("/interview-templates")}
        >
          <ArrowLeft className="mr-2 size-4" />
          Quay lại
        </Button>
        <header>
          <h1 className="text-2xl font-semibold">
            {readOnly
              ? "Chi tiết mẫu phỏng vấn"
              : editing
                ? "Chỉnh sửa mẫu phỏng vấn"
                : "Tạo mẫu phỏng vấn"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Thiết lập thời lượng và chọn câu hỏi bắt buộc cho mẫu.
          </p>
        </header>
        {id && template.isLoading ? (
          <p role="status">Đang tải mẫu...</p>
        ) : id && template.isError ? (
          <div role="alert" className="space-y-3">
            <p>Không thể tải mẫu phỏng vấn.</p>
            <Button variant="outline" onClick={() => void template.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            {!disabled && <div aria-label="Các bước tạo mẫu" className="rounded-lg border bg-muted/30 p-4 text-sm">
              <p className="font-medium">Bước {step} / 2 · {step === 1 ? "Thông tin mẫu" : "Bộ câu hỏi"}</p>
              <p className="mt-1 text-muted-foreground">Thông tin chỉ được lưu trên trang cho đến khi bạn lưu mẫu ở bước cuối.</p>
            </div>}
            {(disabled || step === 1) && (
            <Card>
              <CardHeader>
                <CardTitle>Thông tin mẫu</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">
                  Tên mẫu
                  <Input
                    value={name}
                    maxLength={200}
                    required
                    disabled={disabled}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Chủ đề
                  <select
                    value={topic}
                    required
                    disabled={disabled}
                    onChange={(event) => setTopic(event.target.value)}
                    className="h-9 w-full rounded-md border bg-background px-3 font-normal"
                  >
                    <option value="">Chọn chủ đề</option>
                    {template.data?.topic && !["Audit", "BU Interview"].includes(template.data.topic) && <option value={template.data.topic}>{template.data.topic} (chủ đề cũ)</option>}
                    <option value="Audit">Audit</option>
                    <option value="BU Interview">BU Interview</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Đơn vị
                  <span className="font-normal">
                    {profile.isLoading && !id ? "Đang tải đơn vị…" :
                      (id ? readableTenants : tenantOptions).find(
                        (tenant) => tenant.id === Number(effectiveTenantId),
                      )?.name ?? "Không có thông tin đơn vị"}
                  </span>
                  {!id && profile.isError && (
                    <span className="text-xs text-destructive" role="alert">
                      Không thể tải hồ sơ. <button type="button" className="underline" onClick={() => void profile.refetch()}>Thử lại</button>
                    </span>
                  )}
                  {!id && profile.isSuccess && !profile.data.departmentId && (
                    <span className="text-xs text-destructive" role="alert">Tài khoản chưa có đơn vị chính.</span>
                  )}
                  {!readOnly && (isAccessError || departmentsQuery.isError) && (
                    <span className="text-xs text-destructive" role="alert">
                      Không thể tải đơn vị.{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          if (isAccessError) void refetchAccess();
                          else void departmentsQuery.refetch();
                        }}
                      >
                        Thử lại
                      </button>
                    </span>
                  )}
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Thời lượng (phút)
                  <select
                    className="h-9 w-full rounded-md border bg-background px-3 font-normal"
                    required
                    disabled={disabled}
                    value={duration}
                    onChange={(event) => setDuration(event.target.value)}
                  >
                    <option value="">Chọn thời lượng</option>
                    {duration && ![15, 30, 45, 60, 75, 90, 105, 120].includes(Number(duration)) && (
                      <option value={duration}>{duration} phút</option>
                    )}
                    {[15, 30, 45, 60, 75, 90, 105, 120].map((minutes) => (
                      <option key={minutes} value={minutes}>{minutes} phút</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Mức áp lực
                  {disabled ? (
                    <span className="font-normal">{template.data?.pressureProfileName ?? "Standard"}</span>
                  ) : (
                    <select
                      className="h-9 w-full rounded-md border bg-background px-3 font-normal"
                      value={pressureId}
                      onChange={(event) => setPressureId(event.target.value)}
                    >
                      <option value="">Mặc định (Standard)</option>
                      {pressureLevels.data?.map((level) => (
                        <option key={level.id} value={level.id}>
                          {level.name} · chờ {level.silencePromptSeconds} giây · tối đa {level.answerLimitSeconds} giây/câu · nhắc lại {level.maxQuestionRepeats} lần
                        </option>
                      ))}
                    </select>
                  )}
                  <span className="text-xs font-normal text-muted-foreground">
                    Quyết định AI chờ im lặng bao lâu, mỗi câu trả lời kéo dài tối đa bao lâu và được nhắc lại câu hỏi mấy lần.
                  </span>
                </label>
              </CardContent>
            </Card>
            )}
            {(disabled || step === 2) && (
            <Card>
              <CardHeader>
                <CardTitle>Bộ câu hỏi</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {readOnly ? (
                  <p className="text-sm font-medium">
                    {source?.title ?? "Không có thông tin bộ câu hỏi"}
                  </p>
                ) : (
                  <label className="grid gap-1.5 text-sm font-medium">
                    Chọn một bộ câu hỏi
                    <select
                      required
                      value={setId}
                      disabled={disabled || sets.isLoading || sets.isError}
                      onChange={(event) => selectSet(event.target.value)}
                      className="h-9 w-full rounded-md border bg-background px-3 font-normal"
                    >
                      <option value="">Chọn bộ câu hỏi</option>
                      {sets.data?.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                    {sets.isLoading && (
                      <span className="text-xs text-muted-foreground">
                        Đang tải bộ câu hỏi...
                      </span>
                    )}
                    {sets.isError && (
                      <span role="alert" className="text-xs text-destructive">
                        {errorMessage(sets.error, "Không thể tải bộ câu hỏi. Vui lòng thử lại.")}{" "}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void sets.refetch()}
                        >
                          Thử lại
                        </button>
                      </span>
                    )}
                    {sets.isSuccess && !sets.data.length && (
                      <span className="text-xs text-muted-foreground">
                        Bạn chưa có bộ câu hỏi nào.
                      </span>
                    )}
                  </label>
                )}
                {sourceChanged && (
                  <div
                    role="alert"
                    className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
                  >
                    <p>
                      Bộ câu hỏi nguồn đã thay đổi hoặc không còn khả dụng. Bản
                      sao trong mẫu vẫn được hiển thị.
                    </p>
                    {currentSet && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => selectSet(currentSet.id)}
                      >
                        Dùng bộ câu hỏi mới
                      </Button>
                    )}
                  </div>
                )}
                {source && (
                  <>
                    <label className="grid max-w-xs gap-1.5 text-sm font-medium">
                      Tổng số câu cho mỗi phiên
                      <Input
                        type="number"
                        min={1}
                        max={source.questions.length}
                        step={1}
                        required
                        disabled={disabled}
                        value={count}
                        onChange={(event) => setCount(event.target.value)}
                      />
                    </label>
                    <p className="text-sm text-muted-foreground">
                      {required.length} câu bắt buộc ·{" "}
                      {Math.max(0, Number(count) - required.length)} câu chọn
                      ngẫu nhiên
                    </p>
                    <fieldset disabled={disabled} className="space-y-3">
                      <legend className="mb-2 text-sm font-semibold">
                        Câu hỏi trong bộ
                      </legend>
                      {source.questions.map((question, index) => (
                        <div key={index} className="rounded-lg border p-4">
                          <label className="flex items-start gap-3 text-sm">
                            <input
                              type="checkbox"
                              className="mt-1"
                              checked={required.includes(index)}
                              onChange={(event) =>
                                setRequired((current) =>
                                  event.target.checked
                                    ? [...current, index]
                                    : current.filter(
                                        (value) => value !== index,
                                      ),
                                )
                              }
                            />
                            <span>
                              <span className="font-medium">
                                {question.question}
                              </span>
                              <span className="mt-1 block text-xs text-muted-foreground">
                                {categoryLabels[question.category] ??
                                  question.category}{" "}
                                · Bắt buộc
                              </span>
                            </span>
                          </label>
                          <p className="ml-7 mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                            Gợi ý trả lời: {question.suggestedAnswer}
                          </p>
                        </div>
                      ))}
                    </fieldset>
                  </>
                )}
              </CardContent>
            </Card>
            )}
            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!readOnly && step === 2) { setStep(1); setFormError(""); }
                  else navigate("/interview-templates");
                }}
              >
                {!readOnly && step === 2 ? "Bước trước" : "Quay lại"}
              </Button>
              {readOnly && canEdit && !template.data?.archived && (
                <Button
                  type="button"
                  onClick={() => navigate(`/interview-templates/${id}/edit`)}
                >
                  Chỉnh sửa
                </Button>
              )}
              {!disabled && (
                <Button
                  type="submit"
                  disabled={
                    save.isPending ||
                    (step === 2 && (sets.isLoading || sets.isError || sourceChanged))
                  }
                >
                  {save.isPending ? "Đang lưu..." : step === 1 ? "Lưu & tiếp" : "Lưu mẫu"}
                </Button>
              )}
            </div>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
