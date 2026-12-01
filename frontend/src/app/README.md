# Application composition

`App.tsx` composes the router and providers. `router/` maps registered menu paths to known components and builds generic CRUD routes from feature `crud-configs/`. `pages/` contains route-level pages composed by the application: authentication entry pages, dashboard, errors, and role landing pages. Authentication APIs, session state, reusable forms, layouts, and cross-app guards live in `src/shared/`.
