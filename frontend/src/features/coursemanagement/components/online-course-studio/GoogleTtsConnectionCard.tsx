import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import axiosInstance from "@/shared/api/axios";

const endpoint = "/v1/lesson-media/admin/tts";
const statusKey = ["lesson-media", "google-tts-status"] as const;

type ConnectionState = "NOT_TESTED" | "CONNECTED" | "FAILED";
type ActiveCredential = { maskedAccount: string; activatedAt: string };
type ConnectionStatus = {
  state: ConnectionState;
  checkedAt: string | null;
  uploadEnabled: boolean;
  activeCredential: ActiveCredential | null;
};

const labels: Record<ConnectionState, string> = {
  NOT_TESTED: "Not tested",
  CONNECTED: "Last test passed",
  FAILED: "Last test failed",
};

export function GoogleTtsConnectionCard() {
  const queryClient = useQueryClient();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [credentialFile, setCredentialFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const status = useQuery({
    queryKey: statusKey,
    queryFn: async () => (await axiosInstance.get<ConnectionStatus>(endpoint)).data,
    retry: false,
  });
  const test = useMutation({
    mutationFn: async () => (
      await axiosInstance.post<Blob>(`${endpoint}/test`, undefined, { responseType: "blob" })
    ).data,
    onMutate: () => setPreviewUrl(null),
    onSuccess: (audio) => setPreviewUrl(URL.createObjectURL(audio)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: statusKey }),
  });
  const upload = useMutation({
    mutationFn: async (file: File) => (
      await axiosInstance.post<ActiveCredential>(`${endpoint}/credential`, file, {
        headers: { "Content-Type": "application/json" },
      })
    ).data,
    onSuccess: () => {
      setCredentialFile(null);
      setPreviewUrl(null);
      if (fileInput.current) fileInput.current.value = "";
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: statusKey }),
  });

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const checkedAt = status.data?.checkedAt;
  const active = status.data?.activeCredential;
  const busy = test.isPending || upload.isPending;
  const fileTooLarge = (credentialFile?.size ?? 0) > 32 * 1024;
  const testError = isAxiosError(test.error) && test.error.response?.status === 429
    ? "A test is running or just finished. Wait 15 seconds and try again."
    : "Google TTS test failed. Check the media service credentials, API access and quota.";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Google Text-to-Speech</CardTitle>
          <Badge variant="outline">
            {status.data ? labels[status.data.state] : status.isError ? "Status unavailable" : "Checking status"}
          </Badge>
        </div>
        <CardDescription>
          The media service uses one server-managed Google identity to generate WaveNet narration for video jobs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {checkedAt && (
          <p className="text-sm text-muted-foreground">
            Last checked <time dateTime={checkedAt}>{new Date(checkedAt).toLocaleString()}</time>
          </p>
        )}
        {active && (
          <p className="text-sm text-muted-foreground">
            Active database credential <span className="font-medium">{active.maskedAccount}</span>
          </p>
        )}
        <Button type="button" variant="outline" disabled={busy} onClick={() => test.mutate()}>
          {test.isPending ? "Testing Google TTS..." : "Test Vietnamese voice"}
        </Button>
        {test.isError && <p role="alert" className="text-sm text-destructive">{testError}</p>}
        {previewUrl && <audio className="w-full" aria-label="Vietnamese WaveNet sample" controls src={previewUrl} />}
        <form className="space-y-2 border-t pt-4" onSubmit={(event) => {
          event.preventDefault();
          if (credentialFile && !fileTooLarge) upload.mutate(credentialFile);
        }}>
          <Label htmlFor="admin-tts-credential">Google service account JSON</Label>
          <Input
            id="admin-tts-credential"
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(event) => setCredentialFile(event.target.files?.[0] ?? null)}
          />
          <p className="text-sm text-muted-foreground">
            The media service tests the credential before replacing the active one and stores it encrypted.
          </p>
          {status.data && !status.data.uploadEnabled && (
            <p role="alert" className="text-sm text-destructive">
              Server-side Google TTS credential storage is not configured yet (MEDIA_TTS_CREDENTIAL_KEY_FILE / MEDIA_TTS_ALLOWED_GOOGLE_PROJECT).
            </p>
          )}
          {fileTooLarge && <p role="alert" className="text-sm text-destructive">Select a JSON file of at most 32 KiB.</p>}
          <Button type="submit" disabled={busy || !credentialFile || fileTooLarge}>
            {upload.isPending ? "Testing credential..." : "Test & activate credential"}
          </Button>
          {upload.isSuccess && <p role="status" className="text-sm">Google TTS credential activated.</p>}
          {upload.isError && (
            <p role="alert" className="text-sm text-destructive">
              {isAxiosError<{ message?: string }>(upload.error)
                ? upload.error.response?.data?.message ?? "Could not activate the Google TTS credential."
                : "Could not activate the Google TTS credential."}
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
