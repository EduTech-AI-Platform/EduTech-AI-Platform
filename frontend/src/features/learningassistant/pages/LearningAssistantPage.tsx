import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, ClipboardCheck, MessageSquarePlus, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  createChatSession,
  getChatSession,
  getLatestInsights,
  listChatSessions,
  sendChatMessage,
} from "../api/learningAssistant.api";
import { CourseRecommendationList } from "../components/CourseRecommendationList";
import { SkillGapReportCard } from "../components/SkillGapReportCard";
import "../styles/learning-assistant.css";
import type { ChatMessageDto, ChatQuickAction } from "../types/learningAssistant";

type AssistantTab = "chat" | "report";

function AssistantMessageCard({
  message,
  onQuickAction,
  disabled,
}: {
  message: ChatMessageDto;
  onQuickAction: (action: ChatQuickAction) => void;
  disabled: boolean;
}) {
  const isUser = message.role === "USER";
  const meta = message.metadata;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] space-y-3 rounded-lg px-4 py-3 text-sm ${
          isUser ? "bg-blue-600 text-white" : "border bg-white text-slate-900"
        }`}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>

        {!isUser && meta?.quickActions && meta.quickActions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {meta.quickActions.map((act) => (
              <Button
                key={act.type}
                type="button"
                size="sm"
                variant="secondary"
                disabled={disabled}
                onClick={() => onQuickAction(act)}
              >
                {act.label}
              </Button>
            ))}
          </div>
        )}

        {!isUser && meta?.diagnostic && (
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-slate-900">
            <div className="flex items-center gap-2 font-semibold text-blue-900">
              <ClipboardCheck className="size-4" />
              Bài test chẩn đoán ({meta.diagnostic.totalQuestions} câu QUIZ)
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Ngân hàng câu hỏi: {meta.diagnostic.bankQuestionCount} · AI bổ sung:{" "}
              {meta.diagnostic.aiGeneratedQuestionCount} · Thời lượng ước tính:{" "}
              {meta.diagnostic.estimatedMinutes ?? meta.diagnostic.totalQuestions} phút
            </p>
            <Button asChild size="sm" className="mt-2">
              <Link to={meta.diagnostic.launchPath}>Bắt đầu làm bài test</Link>
            </Button>
          </div>
        )}

        {!isUser && meta?.skillGapReport && (
          <SkillGapReportCard report={meta.skillGapReport.payload} />
        )}

        {!isUser && meta?.courseRecommendation && (
          <CourseRecommendationList recommendation={meta.courseRecommendation.payload} />
        )}

        {!isUser && meta?.recommendation && (
          <CourseRecommendationList recommendation={meta.recommendation} />
        )}
      </div>
    </div>
  );
}

export default function LearningAssistantPage() {
  const queryClient = useQueryClient();
  const baseId = useId();
  const chatTabId = `${baseId}-chat-tab`;
  const reportTabId = `${baseId}-report-tab`;

  const [activeTab, setActiveTab] = useState<AssistantTab>("chat");
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const sessionsQuery = useQuery({
    queryKey: ["assistant-sessions"],
    queryFn: listChatSessions,
  });

  const activeSessionId = selectedSessionId ?? sessionsQuery.data?.[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ["assistant-session", activeSessionId],
    queryFn: () => getChatSession(activeSessionId as string),
    enabled: Boolean(activeSessionId),
  });

  const latestInsightsQuery = useQuery({
    queryKey: ["assistant-latest-insights"],
    queryFn: getLatestInsights,
    enabled: activeTab === "report",
  });

  const createSessionMutation = useMutation({
    mutationFn: () => createChatSession("Phiên tư vấn mới"),
    onSuccess: (created) => {
      setSelectedSessionId(created.id);
      void queryClient.invalidateQueries({ queryKey: ["assistant-sessions"] });
    },
    onError: () => {
      toast.error("Không thể tạo phiên chat mới.");
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (vars: { content: string; action?: ChatQuickAction }) => {
      let sid = activeSessionId;
      if (!sid) {
        const created = await createChatSession("Trợ lý học tập");
        sid = created.id;
        setSelectedSessionId(sid);
        void queryClient.invalidateQueries({ queryKey: ["assistant-sessions"] });
      }
      return sendChatMessage(sid, vars.content, vars.action);
    },
    onSuccess: () => {
      setDraft("");
      void queryClient.invalidateQueries({ queryKey: ["assistant-session"] });
      void queryClient.invalidateQueries({ queryKey: ["assistant-sessions"] });
      void queryClient.invalidateQueries({ queryKey: ["assistant-latest-insights"] });
    },
    onError: () => {
      toast.error("Không thể gửi tin nhắn tới trợ lý.");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sendMutation.isPending) return;
    sendMutation.mutate({ content: trimmed });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Bot className="size-6 text-blue-600" />
            Trợ lý Học tập & Kỹ năng
          </h1>
          <p className="text-sm text-muted-foreground">
            Phân tích skill gap từ bài thi, tạo bài test chẩn đoán nhanh và gợi ý khóa học online phù hợp.
          </p>
        </div>
      </div>

      <div>
        <div role="tablist" aria-label="Chế độ trợ lý học tập" className="la-tablist">
          <button
            type="button"
            id={chatTabId}
            role="tab"
            aria-selected={activeTab === "chat"}
            className="la-tab"
            onClick={() => setActiveTab("chat")}
          >
            Trợ lý Chat
          </button>
          <button
            type="button"
            id={reportTabId}
            role="tab"
            aria-selected={activeTab === "report"}
            className="la-tab"
            onClick={() => setActiveTab("report")}
          >
            Báo cáo kỹ năng gần nhất
          </button>
        </div>

        <div
          role="tabpanel"
          aria-labelledby={chatTabId}
          hidden={activeTab !== "chat"}
          tabIndex={activeTab === "chat" ? 0 : undefined}
          className="pt-4"
        >
          <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
            <Card className="h-fit">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-sm font-semibold">Lịch sử chat</CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={createSessionMutation.isPending}
                  onClick={() => createSessionMutation.mutate()}
                >
                  <MessageSquarePlus className="mr-1 size-4" />
                  Mới
                </Button>
              </CardHeader>
              <CardContent className="space-y-1">
                {sessionsQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">Đang tải…</p>
                ) : (sessionsQuery.data ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Chưa có phiên nào. Gửi tin nhắn để bắt đầu!
                  </p>
                ) : (
                  (sessionsQuery.data ?? []).map((sess) => (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => setSelectedSessionId(sess.id)}
                      className={`w-full rounded-md px-3 py-2 text-left text-sm transition ${
                        sess.id === activeSessionId
                          ? "bg-blue-50 font-semibold text-blue-700"
                          : "hover:bg-slate-100 text-slate-700"
                      }`}
                    >
                      <span className="line-clamp-1">{sess.title}</span>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="flex min-h-[480px] flex-col">
              <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-6">
                <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto pr-1">
                  {detailQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground">Đang tải hội thoại…</p>
                  ) : (detailQuery.data?.messages ?? []).length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                      <p>
                        Thử nhắn: <strong>&ldquo;Tôi không tự tin Spring Security, gợi ý khóa học&rdquo;</strong>{" "}
                        hoặc <strong>&ldquo;Phân tích kỹ năng của tôi&rdquo;</strong>.
                      </p>
                    </div>
                  ) : (
                    (detailQuery.data?.messages ?? []).map((msg) => (
                      <AssistantMessageCard
                        key={msg.id}
                        message={msg}
                        disabled={sendMutation.isPending}
                        onQuickAction={(action) =>
                          sendMutation.mutate({ content: action.label, action })
                        }
                      />
                    ))
                  )}
                </div>

                <form onSubmit={handleSubmit} className="flex gap-2 border-t pt-3">
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Nhập kỹ năng bạn chưa tự tin hoặc câu hỏi..."
                    aria-label="Nội dung tin nhắn"
                    disabled={sendMutation.isPending}
                  />
                  <Button type="submit" disabled={sendMutation.isPending || !draft.trim()}>
                    <Send className="mr-1 size-4" />
                    Gửi
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>

        <div
          role="tabpanel"
          aria-labelledby={reportTabId}
          hidden={activeTab !== "report"}
          tabIndex={activeTab === "report" ? 0 : undefined}
          className="space-y-4 pt-4"
        >
          {latestInsightsQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Đang tải báo cáo gần nhất…</p>
          ) : !latestInsightsQuery.data?.skillGapReport &&
            !latestInsightsQuery.data?.courseRecommendation ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Chưa có báo cáo kỹ năng nào. Hãy hoàn thành một bài thi hoặc trò chuyện với Trợ lý để tạo báo cáo.
              </CardContent>
            </Card>
          ) : (
            <>
              {latestInsightsQuery.data?.skillGapReport && (
                <SkillGapReportCard report={latestInsightsQuery.data.skillGapReport.payload} />
              )}
              {latestInsightsQuery.data?.courseRecommendation && (
                <CourseRecommendationList
                  recommendation={latestInsightsQuery.data.courseRecommendation.payload}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
