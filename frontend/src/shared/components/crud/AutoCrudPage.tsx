import { useConsumeCopilotDraft } from "@/shared/components/copilot/CopilotContext";
import type { CopilotActionId, CopilotPendingDraft } from "@/shared/components/copilot/copilot.types";
import ActionButton from "@/shared/components/datatable/common/ActionButton";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { usePermissions } from "@/shared/hooks/usePermissions";
import type { EntityConfig } from "@/shared/types";
import { normalizeEntityActionPath, resolveEntityActionPath } from "@/shared/utils/entity-action.utils";
import { ADMIN_ROLE, normalizeRole, STUDENT_ROLE, TRAINEE_ROLE } from "@/shared/utils/rbac.utils";
import { Plus } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";

interface AutoCrudPageProps {
    entity: EntityConfig;
}

function CopilotDraftConsumer({ actionId, onDraft }: {
    actionId: CopilotActionId;
    onDraft: (draft: CopilotPendingDraft) => void;
}) {
    useConsumeCopilotDraft(actionId, onDraft);
    return null;
}

export const AutoCrudPage = ({ entity }: AutoCrudPageProps) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { activeRole } = usePermissions();
    const breadcrumbKey = entity.path.replace(/^\/+/, "");

    const table = useProTable(entity.api, entity.schema, {
        auditUserApi: entity.auditUserApi,
        defaultSort: entity.defaultSort,
        permissionOverrides: entity.permissionOverrides,
        getErrorMessage: entity.getErrorMessage,
    });

    const [createPrefill, setCreatePrefill] = useState<Record<string, unknown> | null>(null);
    const clearCreatePrefill = useCallback(() => setCreatePrefill(null), []);
    const entityName = entity.schema.entityName;
    const copilotAction = entityName === "skill" ? "CREATE_SKILL"
        : entityName === "user_level" ? "CREATE_USER_LEVEL"
        : entityName === "user" ? "SEARCH_USERS"
        : undefined;

    const applyCopilotDraft = (draft: CopilotPendingDraft) => {
        if (draft.actionId === "SEARCH_USERS") {
            if (draft.fields.query != null) table.setSearch(String(draft.fields.query));
            return;
        }

        if (!table.permission.canCreate) return;
        setCreatePrefill(draft.fields);
        table.openCreate();
    };

    const createPage = entity.actionPages?.create;
    const editPage = entity.actionPages?.edit;
    const detailPage = entity.actionPages?.detail;

    const createAction = useMemo(() => {
        if (createPage) {
            return (
                <PermissionGate permission={createPage.requiredPermission || table.permission?.keys?.create}>
                    <ActionButton
                        onClick={() =>
                            navigate(normalizeEntityActionPath(entity.path, createPage.path), {
                                state: { from: location.pathname + location.search },
                            })
                        }
                        tooltip={entity.createButtonTitle || `Create ${entity.name}`}
                        title={entity.createButtonTitle || "Create"}
                        variant="default"
                        icon={<Plus size={16} />}
                    />
                </PermissionGate>
            );
        }

        return (
            <PermissionGate permission={table.permission?.keys?.create}>
                <ActionButton
                    onClick={() => table.openCreate()}
                    tooltip={entity.createButtonTitle || `Create ${entity.name}`}
                    title={entity.createButtonTitle || "Create"}
                    variant="default"
                    icon={<Plus size={16} />}
                />
            </PermissionGate>
        );
    }, [createPage, entity.createButtonTitle, entity.name, entity.path, navigate, location, table]);

    const combinedHeaderActions = useMemo(() => {
        return (
            <>
                {createAction}
                {entity.extraHeaderActions}
            </>
        );
    }, [createAction, entity.extraHeaderActions]);

    const onEdit = useMemo(() => {
        if (!editPage) {
            return undefined;
        }

        return (row: Record<string, unknown>) => {
            const pathTemplate = normalizeEntityActionPath(entity.path, editPage.path);
            const path = resolveEntityActionPath(pathTemplate, row, entity.schema.idField);

            if (!path) {
                toast.error("Unable to open edit page because row id is missing.");
                return;
            }

            navigate(path, {
                state: { from: location.pathname + location.search },
            });
        };
    }, [editPage, entity.path, entity.schema.idField, navigate, location]);

    const onView = useMemo(() => {
        if (!detailPage) {
            return undefined;
        }

        return (row: Record<string, unknown>) => {
            const pathTemplate = normalizeEntityActionPath(entity.path, detailPage.path);
            const path = resolveEntityActionPath(pathTemplate, row, entity.schema.idField);

            if (!path) {
                toast.error("Unable to open detail page because row id is missing.");
                return;
            }

            navigate(path, {
                state: { from: location.pathname + location.search },
            });
        };
    }, [detailPage, entity.path, entity.schema.idField, navigate, location]);

    const isStudentRole = normalizeRole(activeRole) === TRAINEE_ROLE || normalizeRole(activeRole) === STUDENT_ROLE;
    const isReadOnlyLikeRole =
        !!table.permission?.canRead &&
        !table.permission?.canCreate &&
        !table.permission?.canUpdate &&
        !table.permission?.canDelete &&
        !table.permission?.canImport &&
        !table.permission?.canExport &&
        !entity.extraHeaderActions;

    const browseMode = isStudentRole || isReadOnlyLikeRole;
    const usePageHeader = normalizeRole(activeRole) === ADMIN_ROLE && Boolean(entity.page);
    const toolbarActions = entity.page?.actionsPlacement === "toolbar";
    const pageTable = (
        <>
            {copilotAction && <CopilotDraftConsumer actionId={copilotAction} onDraft={applyCopilotDraft} />}
            <ProTable
                formAppearance={entity.formAppearance}
                createPrefill={createPrefill}
                prefilledFields={createPrefill ? Object.keys(createPrefill) : undefined}
                onClearCreatePrefill={clearCreatePrefill}
                rowActionsLayout={entity.rowActionsLayout}
                table={table}
                mode={browseMode ? "browse" : "default"}
                voiceSearch={entity.voiceSearch}
                headerActions={browseMode ? undefined : toolbarActions ? createAction : usePageHeader ? <></> : combinedHeaderActions}
                leadingActions={browseMode || !toolbarActions ? undefined : entity.extraHeaderActions}
                toolbarLayout={toolbarActions ? "management" : "default"}
                extraRowActions={browseMode ? undefined : entity.extraRowActions}
                renderDetailExtra={entity.renderDetailExtra}
                hideActions={browseMode}
                onEdit={browseMode ? undefined : onEdit}
                onView={onView}
                renderCard={entity.cardRenderer}
            />
        </>
    );
    if (usePageHeader && entity.page) {
        return <PageScaffold fill className="pb-0 overflow-hidden" pathName={{ [breadcrumbKey]: entity.name }} title={entity.page.title} description={entity.page.description}
            primaryAction={browseMode || toolbarActions ? undefined : createAction} actions={browseMode || toolbarActions ? undefined : entity.extraHeaderActions}>
            {pageTable}
        </PageScaffold>;
    }

    return (
        <MainLayout pathName={{ [breadcrumbKey]: entity.name }}>
            {pageTable}
        </MainLayout>
    );
};
