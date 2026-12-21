import { Copy, ExternalLink, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { DemoMail } from "../types/interview.types";
import { formatAgo, formatDateTime } from "../utils/format";

interface DemoMailboxProps {
    mails: DemoMail[];
    emptyText?: string;
}

export function DemoMailbox({ mails, emptyText = "No invitation mail yet. Create an interview and the mail appears here." }: DemoMailboxProps) {
    const copyLink = (link: string) => {
        void navigator.clipboard.writeText(link).then(() => toast.success("Link copied"));
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Mail className="size-4" aria-hidden="true" /> Demo mailbox
                </CardTitle>
                <CardDescription>
                    In production the candidate receives this email. Here you can open the link yourself.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {mails.length === 0 && <p className="text-sm text-muted-foreground">{emptyText}</p>}
                {mails.map((mail) => (
                    <article key={mail.id} className="rounded-lg border bg-muted/30 p-3 text-sm">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="font-medium">{mail.subject}</p>
                            <span className="text-xs text-muted-foreground">{formatAgo(mail.sentAt)}</span>
                        </div>
                        <p className="text-muted-foreground">To: {mail.candidateName} &lt;{mail.to}&gt;</p>
                        <p className="mt-2">Hello {mail.candidateName}, you are invited to a short written interview with an AI interviewer. The link works until {formatDateTime(mail.expiresAt)}.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" asChild>
                                <a href={mail.link} target="_blank" rel="noreferrer">
                                    <ExternalLink aria-hidden="true" /> Open as candidate
                                </a>
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => copyLink(mail.link)}>
                                <Copy aria-hidden="true" /> Copy link
                            </Button>
                        </div>
                    </article>
                ))}
            </CardContent>
        </Card>
    );
}
