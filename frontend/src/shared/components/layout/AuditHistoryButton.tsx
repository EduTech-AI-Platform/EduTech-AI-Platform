import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  History,
  RefreshCw,
  Search,
  Shield,
} from "lucide-react";
import type { RootState } from "@/shared/auth/store/store";
import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import { auditApi } from "@/features/usermanagement/api";
import type { AuditDTO, AuditFilter } from "@/features/usermanagement/types";
import { AuditExpandedRow } from "@/features/usermanagement/components/audit/AuditExpandedRow";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/components/ui/sheet";
import {
  ALL_AUDIT_MODULES,
  DEFAULT_AUDIT_MODULES,
  formatAuditModuleLabel,
  resolveAuditModuleForPath,
} from "./audit-history-context";

const PAGE_SIZE = 10;

const formatTimestamp = (value?: string) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
};

export function AuditHistoryButton() {
  const { role } = useSelector((state: RootState) => state.auth);
  const { activeRole } = useRoleSwitch();
  const location = useLocation();
  const navigate = useNavigate();

  const currentRole = activeRole ?? normalizeRole(role);
  const isAdmin = currentRole === ADMIN_ROLE;

  const pageContext = useMemo(
    () => resolveAuditModuleForPath(location.pathname),
    [location.pathname],
  );

  const [open, setOpen] = useState(false);
  const [selectedModule, setSelectedModule] = useState<string>(ALL_AUDIT_MODULES);
  const [selectedResult, setSelectedResult] = useState<string>("ALL");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setSelectedModule(pageContext?.module ?? ALL_AUDIT_MODULES);
      setSelectedResult("ALL");
      setSearchText("");
      setPage(0);
      setExpandedId(null);
    }
    setOpen(nextOpen);
  };

  const modulesQuery = useQuery({
    queryKey: ["navbar-audit-modules"],
    queryFn: () => auditApi.getDistinctModules(),
    enabled: isAdmin && open,
    staleTime: 60_000,
  });

  const moduleOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_AUDIT_MODULES);
    if (pageContext?.module) {
      set.add(pageContext.module);
    }
    for (const mod of modulesQuery.data ?? []) {
      const normalized = (mod || "").trim().toUpperCase();
      if (normalized) set.add(normalized);
    }
    return Array.from(set).sort((a, b) => {
      if (pageContext?.module && a === pageContext.module) return -1;
      if (pageContext?.module && b === pageContext.module) return 1;
      return formatAuditModuleLabel(a).localeCompare(formatAuditModuleLabel(b));
    });
  }, [modulesQuery.data, pageContext]);

  const filter = useMemo<AuditFilter>(() => {
    const next: AuditFilter = {};
    if (selectedModule !== ALL_AUDIT_MODULES) {
      next.module = selectedModule;
    }
    if (selectedResult !== "ALL") {
      next.result = selectedResult;
    }
    return next;
  }, [selectedModule, selectedResult]);

  const trimmedSearch = searchText.trim();

  const auditsQuery = useQuery({
    queryKey: ["navbar-audit-history", page, selectedModule, selectedResult, trimmedSearch],
    queryFn: () =>
      auditApi.getPage(
        { page, size: PAGE_SIZE, sort: ["createdAt,desc"] },
        trimmedSearch || undefined,
        filter,
      ),
    enabled: isAdmin && open,
  });

  if (!isAdmin) {
    return null;
  }

  const items: AuditDTO[] = auditsQuery.data?.content ?? auditsQuery.data?.items ?? [];
  const totalElements = auditsQuery.data?.totalElements ?? items.length;
  const totalPages = Math.max(1, auditsQuery.data?.totalPages ?? Math.ceil(totalElements / PAGE_SIZE));
  const startIndex = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
  const endIndex = Math.min(totalElements, (page + 1) * PAGE_SIZE);

  const buttonTitle = pageContext
    ? `Audit History (${pageContext.label})`
    : "Audit History";

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background transition-colors cursor-pointer hover:bg-muted sm:h-9 sm:w-9"
          title={buttonTitle}
          aria-label={buttonTitle}
        >
          <History className="h-4 w-4 text-muted-foreground" />
        </button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-full sm:max-w-2xl p-0 flex flex-col gap-0 overflow-hidden"
      >
        <SheetHeader className="px-5 py-4 border-b shrink-0 space-y-1 pr-12">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 text-primary" />
              <span>Audit History</span>
              {selectedModule !== ALL_AUDIT_MODULES && (
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {formatAuditModuleLabel(selectedModule)}
                </Badge>
              )}
            </SheetTitle>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1.5"
              onClick={() => {
                setOpen(false);
                navigate("/audits");
              }}
            >
              <span>Full Audit Log</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>

          <SheetDescription className="text-xs">
            {selectedModule === ALL_AUDIT_MODULES
              ? "Showing audit history across all features."
              : `Filtered to ${formatAuditModuleLabel(selectedModule)} (${selectedModule}).`}
          </SheetDescription>
        </SheetHeader>

        {/* Filter bar */}
        <div className="px-5 py-3 border-b bg-muted/20 shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedModule}
              onValueChange={(value) => {
                setSelectedModule(value);
                setPage(0);
                setExpandedId(null);
              }}
            >
              <SelectTrigger
                className="h-8 w-[210px] bg-background text-xs"
                aria-label="Filter by feature"
              >
                <SelectValue placeholder="Filter by feature" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_AUDIT_MODULES}>All features</SelectItem>
                {moduleOptions.map((mod) => (
                  <SelectItem key={mod} value={mod}>
                    {formatAuditModuleLabel(mod)}
                    {pageContext?.module === mod ? " (Current page)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedResult}
              onValueChange={(value) => {
                setSelectedResult(value);
                setPage(0);
                setExpandedId(null);
              }}
            >
              <SelectTrigger
                className="h-8 w-[120px] bg-background text-xs"
                aria-label="Filter by result"
              >
                <SelectValue placeholder="Result" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All results</SelectItem>
                <SelectItem value="Success">Success</SelectItem>
                <SelectItem value="Failed">Failed</SelectItem>
              </SelectContent>
            </Select>

            {pageContext && selectedModule !== pageContext.module && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => {
                  setSelectedModule(pageContext.module);
                  setPage(0);
                  setExpandedId(null);
                }}
              >
                This page ({pageContext.label})
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 ml-auto"
              onClick={() => auditsQuery.refetch()}
              title="Refresh audit history"
              aria-label="Refresh audit history"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${auditsQuery.isFetching ? "animate-spin" : ""}`}
              />
            </Button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(0);
              }}
              placeholder="Search by actor, action, target, or description..."
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>
        </div>

        {/* Scrollable audit list */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-2">
          {auditsQuery.isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Loading audit history...
            </div>
          ) : auditsQuery.isError ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm text-destructive">Failed to load audit history.</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => auditsQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center space-y-2.5">
              <p className="text-sm text-muted-foreground">
                No audit history found
                {selectedModule !== ALL_AUDIT_MODULES
                  ? ` for ${formatAuditModuleLabel(selectedModule)}`
                  : ""}
                .
              </p>
              {selectedModule !== ALL_AUDIT_MODULES && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedModule(ALL_AUDIT_MODULES);
                    setPage(0);
                  }}
                >
                  Show all features
                </Button>
              )}
            </div>
          ) : (
            items.map((item, idx) => {
              const rowKey = item.id ?? idx;
              const isExpanded = item.id !== undefined && expandedId === item.id;
              const isFailed = (item.result || "").toLowerCase() === "failed";

              return (
                <div
                  key={rowKey}
                  className="border rounded-lg bg-card overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) =>
                        item.id !== undefined && prev === item.id ? null : (item.id ?? null),
                      )
                    }
                    className="w-full text-left px-3.5 py-2.5 hover:bg-muted/40 transition-colors flex items-start gap-2.5 cursor-pointer"
                  >
                    <span className="mt-0.5 text-muted-foreground shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </span>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0">
                          {item.module || "SYSTEM"}
                        </Badge>
                        <span className="font-mono text-xs font-medium text-foreground truncate">
                          {item.action || "N/A"}
                        </span>
                        <Badge
                          variant={isFailed ? "destructive" : "secondary"}
                          className={`text-[10px] px-1.5 py-0 ${
                            isFailed
                              ? ""
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {item.result || "Success"}
                        </Badge>
                        <span className="ml-auto text-[11px] text-muted-foreground whitespace-nowrap">
                          {formatTimestamp(item.createdAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        <span>
                          Actor:{" "}
                          <span className="text-foreground font-medium">
                            {item.actor || "System"}
                          </span>
                        </span>
                        {item.object && item.object !== "N/A" && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[260px]">
                              Target:{" "}
                              <span className="text-foreground">{item.object}</span>
                            </span>
                          </>
                        )}
                      </div>

                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </button>

                  {isExpanded && <AuditExpandedRow audit={item} />}
                </div>
              );
            })
          )}
        </div>

        {/* Footer pagination */}
        <div className="px-5 py-3 border-t bg-background shrink-0 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Showing {startIndex}–{endIndex} of {totalElements}
          </span>
          <div className="flex items-center gap-2">
            <span>
              Page {page + 1} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={page <= 0 || auditsQuery.isFetching}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={page + 1 >= totalPages || auditsQuery.isFetching}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
