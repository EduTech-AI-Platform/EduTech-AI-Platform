# Frontend layers

The source uses three application layers plus a small examples area:

- `app/` composes providers, routing, and application-level pages such as the dashboard, error pages, and role landing pages.
- `features/` contains the three team-owned business domains. Each feature owns its pages, API calls, types, components, and helpers.
- `shared/` contains authentication infrastructure (API, session state, reusable auth forms), access control, UI and layout components, generic data-table/CRUD infrastructure, API clients, common contracts, hooks, and utilities. Route-level pages such as Login and Register belong to `app/pages/auth/`.
- `examples/` keeps the scaffold's Book CRUD demonstration separate from the three business features.

Import direction: `app` may compose `features` and `shared`; each feature may use `shared` and its documented feature API; `shared` must not import from `app` or a business feature. Keep feature-specific DTOs and API exports in that feature's `types/` and `api/` entry points. `shared` contains the current-access navigation contract used by the app shell, while menu administration CRUD belongs to User Management.
