# HMS project rules

These rules apply to every phase. The specification is `docs/Hospital_system.pdf`; its section 12 (Future Enhancements) is out of scope.

## Rules

- Structure: `/server` (Express) and `/client` (React). In the server, keep routes, controllers, services (business logic) and models in separate folders.
- In production, Express serves the built React app, so there is one URL. In development, Vite proxies `/api` to Express.
- The database is MongoDB Atlas. Use a MongoDB transaction when one action changes several collections.
- Keep secrets only in `.env`. Commit a `.env.example` and never commit `.env`.
- Check every role permission on the server, not only in the UI.
- Validate all input on the server and return clear error messages.
- Write an audit log entry for every create, update, delete, login and logout: user, action, record type, record ID, time. Never log passwords or medical details.
- Never hard-delete medical, billing or payment records. Cancel or deactivate them.
- Paginate and search lists on the server.
- Every screen is responsive and shows loading, empty and error states.
- Use `HOSPITAL_TIMEZONE` (default `Asia/Colombo`) for "today" and `CURRENCY` (default `LKR`) for money, both from `.env`. Store money as whole cents.
- Build only what the current phase asks for. Add nothing extra.

## Role permissions

| Role | Permissions |
| --- | --- |
| Administrator | Everything. |
| Doctor | View patients; view own appointments and update their status; create and edit medical records and prescriptions; request lab tests; view lab results; admit and discharge patients. |
| Nurse | View patients, appointments and medical records; collect lab samples; view admissions. |
| Receptionist | Register and update patients; upload documents; manage appointments; admit patients. Cannot see diagnoses. |
| Laboratory Staff | View lab requests; collect samples; enter results; generate lab reports. |
| Pharmacist | Manage medicines and stock; view and process prescriptions. |
| Accountant | Manage charges, invoices and payments; view revenue reports. |

Permissions are defined in `server/src/config/roles.js`. When a phase adds a feature, add its permission there and protect the route with `requirePermission`.
