# Chronix

A personal study tracker for logging study hours, tracking weekly challenges, and managing a balance of saved study hours (Storage). The frontend uses localStorage while the backend foundation is being built.

## Tech Stack

- `frontend/`: React, TypeScript, and Vite.
- `backend/`: Java 21, Spring Boot, and Maven Wrapper.
- Database: PostgreSQL.

## Local Setup

Follow the [backend setup](backend/README.md) for Java 21, PostgreSQL, Flyway and integration tests. Use Node.js 22.12 or later for the frontend.

In a separate PowerShell window, start the frontend from the repository root:

```powershell
Set-Location frontend
npm.cmd install
npm.cmd run dev
```

Open the [frontend](http://localhost:5173) and check the [backend health endpoint](http://localhost:8080/actuator/health).
