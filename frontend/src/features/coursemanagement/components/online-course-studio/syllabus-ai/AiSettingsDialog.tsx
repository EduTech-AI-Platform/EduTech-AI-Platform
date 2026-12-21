import {
  useActivateAiKeyMutation,
  useAiSettingsQuery,
  useClearAiSettingsMutation,
  useDeleteAiKeyMutation,
  useUpdateAiSettingsMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourseSyllabusAi";
import type { AiKeySource } from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface AiSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AiSettingsDialog({ open, onOpenChange }: AiSettingsDialogProps) {
  const { activeRole } = usePermissions();
  const isAdmin = normalizeRole(activeRole) === ADMIN_ROLE;

  const { data: settings, isLoading } = useAiSettingsQuery();
  const updateMutation = useUpdateAiSettingsMutation();
  const clearMutation = useClearAiSettingsMutation();
  const activateMutation = useActivateAiKeyMutation();
  const deleteMutation = useDeleteAiKeyMutation();

  const [labelInput, setLabelInput] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("");
  const [showKey, setShowKey] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setLabelInput("");
      setApiKeyInput("");
      setModelInput("");
      setShowKey(false);
    }
    onOpenChange(nextOpen);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedKey = apiKeyInput.trim();
    if (!trimmedKey) {
      toast.error("Please enter a Gemini API key.");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        apiKey: trimmedKey,
        model: modelInput.trim() || undefined,
        label: labelInput.trim() || undefined,
      });
      setLabelInput("");
      setApiKeyInput("");
      setShowKey(false);
      toast.success("Gemini API key added and activated.");
    } catch {
      toast.error("Failed to save Gemini API key.");
    }
  };

  const handleActivateKey = async (keyId: number) => {
    try {
      await activateMutation.mutateAsync(keyId);
      toast.success("Active Gemini API key switched.");
    } catch {
      toast.error("Failed to switch active Gemini API key.");
    }
  };

  const handleDeleteKey = async (keyId: number) => {
    try {
      await deleteMutation.mutateAsync(keyId);
      toast.success("Gemini API key removed.");
    } catch {
      toast.error("Failed to remove Gemini API key.");
    }
  };

  const handleResetToEnv = async () => {
    try {
      await clearMutation.mutateAsync();
      setLabelInput("");
      setApiKeyInput("");
      setModelInput("");
      toast.success("Database keys cleared. Reverted to server environment configuration.");
    } catch {
      toast.error("Failed to reset Gemini API keys.");
    }
  };

  const source: AiKeySource = settings?.source ?? "NONE";
  const savedKeys = settings?.keys ?? [];
  const isBusy =
    updateMutation.isPending ||
    clearMutation.isPending ||
    activateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-700" />
            Gemini AI Settings
          </DialogTitle>
          <DialogDescription>
            System-wide Gemini configuration shared across the Online Course Studio.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isAdmin ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Saved Gemini Keys ({savedKeys.length})
                  </Label>
                  {isLoading ? (
                    <Badge variant="outline">Loading...</Badge>
                  ) : null}
                </div>

                {savedKeys.length > 0 ? (
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                    {savedKeys.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-slate-900">
                              {item.label || `Key #${item.id}`}
                            </span>
                            {item.active ? (
                              <Badge className="bg-emerald-600 text-[10px] text-white">
                                <CheckCircle2 className="h-3 w-3" />
                                Active
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600">
                            <span>{item.maskedKey}</span>
                            <span>•</span>
                            <span>{item.model}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {!item.active ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleActivateKey(item.id)}
                              className="h-7 px-2 text-xs"
                            >
                              Use
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${item.label || item.maskedKey}`}
                            disabled={isBusy}
                            onClick={() => handleDeleteKey(item.id)}
                            className="h-7 w-7 p-0 text-slate-500 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-2.5 text-xs text-muted-foreground">
                    No Gemini keys saved in PostgreSQL yet. Add one below to store it encrypted.
                  </p>
                )}
              </div>

              <form onSubmit={handleSave} className="space-y-3 border-t border-slate-200 pt-3">
                <div className="space-y-1.5">
                  <Label htmlFor="gemini-key-label">
                    Key Label <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="gemini-key-label"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    placeholder="e.g. Primary Key, Backup Key"
                    className="text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="gemini-api-key">New Gemini API Key</Label>
                  <div className="relative">
                    <Input
                      id="gemini-api-key"
                      type={showKey ? "text" : "password"}
                      autoComplete="off"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="AIza..."
                      className="pr-10 font-mono text-sm"
                    />
                    <button
                      type="button"
                      aria-label={showKey ? "Hide API key" : "Show API key"}
                      onClick={() => setShowKey((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                    >
                      {showKey ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Stored encrypted with AES-256-GCM in PostgreSQL. Plaintext keys are never returned after saving.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="gemini-model-override">
                    Model Override <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="gemini-model-override"
                    value={modelInput}
                    onChange={(e) => setModelInput(e.target.value)}
                    placeholder={settings?.model || "gemini-3.5-flash"}
                    className="font-mono text-sm"
                  />
                </div>

                <DialogFooter className="flex-wrap gap-2 pt-1 sm:justify-between">
                  <div>
                    {source === "DATABASE" || savedKeys.length > 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={handleResetToEnv}
                      >
                        <RotateCcw className="h-4 w-4" />
                        {clearMutation.isPending
                          ? "Resetting..."
                          : "Reset to Default Env Key"}
                      </Button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleOpenChange(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="submit"
                      disabled={isBusy || !apiKeyInput.trim()}
                      className="bg-blue-700 text-white hover:bg-blue-800"
                    >
                      {savedKeys.length > 0 ? (
                        <Plus className="h-4 w-4" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      {updateMutation.isPending
                        ? "Saving..."
                        : savedKeys.length > 0
                          ? "Add Key"
                          : "Save Key"}
                    </Button>
                  </div>
                </DialogFooter>
              </form>
            </>
          ) : (
            <>
              <Alert>
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Admin-managed configuration</AlertTitle>
                <AlertDescription>
                  Only system administrators can update or clear the shared Gemini API key. Instructors and teachers can use the configured AI generator directly.
                </AlertDescription>
              </Alert>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
