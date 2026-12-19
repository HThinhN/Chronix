# Chronix

A personal study tracker for logging study hours, tracking weekly challenges, and managing a balance of saved study hours (Storage). The normal frontend uses the Spring Boot REST API and stores records in PostgreSQL. Explicit demo URLs remain isolated in browser storage.

## Tech Stack

- `frontend/`: React, TypeScript, and Vite.
- `backend/`: Java 21, Spring Boot, and Maven Wrapper.
- Database: PostgreSQL.

## Local Setup

Follow the [backend setup](backend/README.md) for Java 21, PostgreSQL, Flyway and integration tests. Use Node.js 22.12 or later for the frontend.

Start the backend from the repository root:

```powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
```

Wait for the health endpoint to report UP. In a separate PowerShell window, start the frontend from the repository root:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open the [frontend](http://localhost:5173) and check [backend health](http://127.0.0.1:8080/actuator/health). The default API origin is http://127.0.0.1:8080; see [integration setup and verification](frontend/docs/API_INTEGRATION.md).

For Phase 5 release checks, use the [isolated integration verification guide](backend/docs/PHASE_5_4_TESTING.md).
