# RR Visitor Management System

This project runs the existing visitor workflow with a React/Vite client, an ASP.NET Core 10 API, and Microsoft SQL Server 2022. The original `VMS.py` remains in the repository as the parity reference. The converted server does not run Python or SQLite.

## Local setup

Requirements: .NET 10 SDK, Node.js, npm, and Docker Desktop.

1. Copy `.env.example` to `.env` and set a strong local `MSSQL_SA_PASSWORD`. Keep `.env` private. SQL Server is exposed only on `127.0.0.1:14333`.
2. Run `docker compose up -d sqlserver`.
3. Run `cd client && npm ci && npm run build` to build the client into `server/wwwroot`.
4. Run `dotnet restore server/VisitorManagement.Api.csproj` and `dotnet build server/VisitorManagement.Api.csproj`.
5. Run `dotnet run --project server/VisitorManagement.Api.csproj` from the repository root and open `http://127.0.0.1:8000`.

For live client editing, run `cd client && npm run dev`. Vite proxies `/api` to the .NET server.

The .NET server also accepts a `VMS_SQL_CONNECTION_STRING` environment variable. If set, that connection string takes precedence over the local Docker password, and the server creates a `VisitorManagement` database on the chosen SQL Server instance.

## Architecture and parity

- `server/` contains the ASP.NET Core API, workflow rules, SQL Server store, and exports.
- `client/` contains the React app, the original stylesheet and logo, and the migrated browser interaction module. React mounts the interface, while the original DOM renderer is retained inside the client module to preserve the exact markup and behavior. The individual screens have not been rewritten as declarative React components.
- SQL Server stores requests as JSON documents with indexed request number, requester, status, and creation date. This retains the nested visitor, visit-day, review, audit, and PDF data without a SQLite dependency.
- The original role picker and `X-Visitor-Role` behavior are preserved exactly. This is a local role simulation, not user authentication; do not expose the app beyond localhost without replacing it.

## Verification

With the original app on `http://127.0.0.1:8001` and the converted app on `http://127.0.0.1:8000`, run:

```sh
python3 tests/flow.py http://127.0.0.1:8001
python3 tests/flow.py http://127.0.0.1:8000
python3 tests/revision.py http://127.0.0.1:8001
python3 tests/revision.py http://127.0.0.1:8000
python3 tests/shapes.py http://127.0.0.1:8001 http://127.0.0.1:8000
node client/tests/visual.mjs http://127.0.0.1:8001 http://127.0.0.1:8000
```

The visual comparison uses a local Google Chrome installation. The API tests exercise request creation, visitor forms, Export Control review, document revision, PDF access, reception verification and check-in/out, rescheduling, cancellation, role restrictions, dashboards, and exports.
