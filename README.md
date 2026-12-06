# Chronix

A personal study tracker for logging study hours, tracking weekly challenges, and managing a balance of saved study hours (Storage). The project is in its initial setup stage.

## Tech Stack

- `frontend/`: React, TypeScript, and Vite.
- `backend/`: Java 21, Spring Boot, and Maven Wrapper.
- Database: PostgreSQL.

## Local Setup

Install JDK 21, Node.js 22.12 or later, and PostgreSQL. Create a PostgreSQL login role named `chronix_app` and a database named `chronix` owned by that role.

From the repository root, start the backend in PowerShell:

```powershell
Set-Location backend
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://localhost:5432/chronix'
$env:SPRING_DATASOURCE_USERNAME = 'chronix_app'
$dbPassword = Read-Host 'Enter the chronix_app password' -AsSecureString
$env:SPRING_DATASOURCE_PASSWORD = [pscredential]::new('chronix_app', $dbPassword).GetNetworkCredential().Password
.\mvnw.cmd spring-boot:run
```

In a separate PowerShell window, start the frontend from the repository root:

```powershell
Set-Location frontend
npm.cmd install
npm.cmd run dev
```

Open the [frontend](http://localhost:5173) and check the [backend health endpoint](http://localhost:8080/actuator/health).
