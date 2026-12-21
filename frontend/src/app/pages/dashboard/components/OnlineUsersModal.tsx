import React, { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Badge } from "@/shared/components/ui/badge";
import { ScrollArea } from "@/shared/components/ui/scroll-area";
import { SearchInput } from "@/shared/components/datatable/toolbar/SearchInput";
import type { UserPresence } from "@/shared/presence/types/presence.types";
import { Clock, Radio, RefreshCw, UserCheck } from "lucide-react";

interface OnlineUsersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: UserPresence[];
  totalOnline: number;
  activeCount: number;
  idleCount: number;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const OnlineUsersModal: React.FC<OnlineUsersModalProps> = ({
  open,
  onOpenChange,
  users,
  totalOnline,
  activeCount,
  idleCount,
  onRefresh,
  isLoading,
}) => {
  const [search, setSearch] = useState("");

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter(
      (u) =>
        u.fullName?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query)
    );
  }, [users, search]);

  const getInitials = (name?: string, email?: string) => {
    if (name && name.trim()) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    }
    if (email) {
      return email.slice(0, 2).toUpperCase();
    }
    return "U";
  };

  const formatTime = (iso?: string) => {
    if (!iso) return "";
    try {
      const date = new Date(iso);
      return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col gap-4">
        <DialogHeader className="border-b pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
                <Radio className="h-5 w-5" />
              </span>
              <div>
                <DialogTitle className="text-lg font-semibold flex items-center gap-2">
                  Online Users
                  <Badge variant="secondary" className="font-normal text-xs">
                    {totalOnline} online
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Real-time active and idle presence tracked via WebSocket
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs mr-6">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-medium border border-emerald-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                {activeCount} active
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 font-medium border border-amber-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                {idleCount} idle
              </span>
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isLoading}
                  title="Refresh online users"
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                </button>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="w-full">
          <SearchInput
            search={search}
            onSearchChange={setSearch}
            placeholder="Search by name or email..."
            className="w-full lg:w-full"
          />
        </div>

        <ScrollArea className="flex-1 pr-3 max-h-[420px]">
          {filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-sm flex flex-col items-center gap-2">
              <UserCheck className="h-8 w-8 text-muted-foreground/50" />
              <p>No online users found{search ? ` matching "${search}"` : ""}.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredUsers.map((user) => {
                const isActive = user.status === "ACTIVE";
                const initials = getInitials(user.fullName, user.email);

                return (
                  <div
                    key={user.userId}
                    className="flex items-center justify-between p-3 rounded-lg border bg-card/60 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative">
                        <div className="h-10 w-10 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center text-sm border">
                          {initials}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background ${
                            isActive ? "bg-emerald-500" : "bg-amber-500"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {user.fullName || user.email}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {user.lastActiveAt && (
                        <div className="text-[11px] text-muted-foreground hidden sm:flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>
                            {isActive
                              ? "Active now"
                              : `Active at ${formatTime(user.lastActiveAt)}`}
                          </span>
                        </div>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          isActive
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isActive ? "bg-emerald-500" : "bg-amber-500"
                          }`}
                        />
                        {isActive ? "Active" : "Idle (2m+)"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
