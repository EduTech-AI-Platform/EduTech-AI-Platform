# Team feature boundaries

Business code is organized by the three project teams:

- `usermanagement/` — users, departments, locations, roles, permissions, role assignments, menu administration, and their APIs/types/components.
- `coursemanagement/` — Course team's pages, APIs, types, components, and helpers.
- `testmanagement/` — Test team's pages, APIs, types, components, and helpers. The existing score and gradebook demonstrations live here.

Within a feature, keep rendered React screens in `pages/` and generic table/form metadata in `crud-configs/`. Use each feature's `api/` and `types/` entry point for cross-feature integration. Put application wiring in `src/app/` and reusable infrastructure in `src/shared/`. The legacy Book CRUD sample is in `src/examples/` because it is scaffold/demo code, not a Course domain feature.
