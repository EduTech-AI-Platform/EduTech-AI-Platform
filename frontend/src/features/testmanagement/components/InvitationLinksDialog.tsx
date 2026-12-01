import type { IssuedInvitation } from "@/features/testmanagement/types/candidateGroup";
import {
  copyText,
  csvFileName,
  downloadCsv,
  invitationsToCsv,
  invitationsToText,
} from "@/features/testmanagement/utils/invitation.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { Copy } from "lucide-react";
import { toast } from "sonner";

export function InvitationLinksDialog({
  groupName,
  invitations,
  onClose,
}: {
  groupName: string;
  invitations: IssuedInvitation[] | null;
  onClose: () => void;
}) {
  const rows = invitations ?? [];

  const copy = async (text: string, message: string) => {
    if (await copyText(text)) {
      toast.success(message);
    } else {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };

  return (
    <Dialog open={invitations !== null} onOpenChange={() => undefined}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>Invitation links</DialogTitle>
          <DialogDescription>
            One personal link per candidate for “{groupName}”.
          </DialogDescription>
        </DialogHeader>

        <p
          role="note"
          className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          These links are shown only once. Copy or download them now. If you
          lose one, use Re-issue to create a new link.
        </p>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Full name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Link</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((invitation) => (
              <TableRow key={invitation.memberId}>
                <TableCell className="font-medium">
                  {invitation.fullName}
                </TableCell>
                <TableCell>{invitation.email}</TableCell>
                <TableCell className="max-w-64 truncate font-mono text-xs">
                  {invitation.link}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={"Copy link for " + invitation.fullName}
                    onClick={() => copy(invitation.link, "Link copied")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() =>
              copy(invitationsToText(rows), "Copied " + rows.length + " links")
            }
          >
            Copy all
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              downloadCsv(csvFileName(groupName), invitationsToCsv(rows))
            }
          >
            Download CSV
          </Button>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
