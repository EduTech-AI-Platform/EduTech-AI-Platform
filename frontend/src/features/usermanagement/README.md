# User Management feature

This feature owns user and department management, role and permission management, scoped role assignments, permission matrix, and audit logs.

- `api/` — User Management endpoints, including department, location, and audit APIs.
- `crud-configs/` — table schemas, API bindings, and route metadata for user, department, location, role, permission, menu, menu-group, and audit CRUD pages.
- `pages/` — feature-owned page components such as role management and user role assignments.
- `api/` and `types/` — this feature's endpoints and DTOs, including role/permission, menu administration, and audit contracts.
- `components/` — feature-specific UI such as the permission matrix.
- `types/` — User Management DTOs and filters.
- `utils/` — feature-specific permission-matrix helpers.

Shared login/session, access guards, generic tables, layouts, and UI primitives stay in `src/shared/`.

