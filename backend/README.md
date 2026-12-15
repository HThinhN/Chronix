# Chronix backend

Ticket 1 provides infrastructure only. The React client still uses browser storage.

## Local setup

Use JDK 21, native PostgreSQL 18 (UTF8, localhost port 5432) and PowerShell in `chronix/backend`. Maven Wrapper downloads dependencies on first use.

1. Run the following as a PostgreSQL administrator. Check that chronix belongs to chronix_app and chronix_test to chronix_test_app. The script skips existing objects. Resolve owner or encoding mismatches before starting. Use an empty test database.

```powershell
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
& $psql -U postgres -d postgres -f scripts/setup.sql
```


2. Only for newly created logins, set distinct passwords at the interactive prompts.

```powershell
& $psql -U postgres -d postgres -c '\password chronix_app'
& $psql -U postgres -d postgres -c '\password chronix_test_app'
```

3. In a fresh terminal without Spring overrides, load passwords for this session only.

```powershell
$env:CHRONIX_DB_PASSWORD = (Get-Credential -UserName chronix_app -Message Development).GetNetworkCredential().Password
$env:CHRONIX_TEST_PASSWORD = (Get-Credential -UserName chronix_test_app -Message Testing).GetNetworkCredential().Password
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Expect 11 passing integration tests. The test profile uses chronix_test and rolls back fixtures. The default dev profile uses chronix. Flyway applies [versioned SQL](src/main/resources/db/migration) before Hibernate validates the mappings. Add a new migration for later changes. Never edit an applied migration.

4. Check [health](http://127.0.0.1:8080/actuator/health) for UP, [Swagger UI](http://127.0.0.1:8080/swagger-ui.html) and [OpenAPI](http://127.0.0.1:8080/v3/api-docs) for HTTP 200. No business endpoints yet. Restart and check that V1 and V2 each appear once in flyway_schema_history. A wrong password must stop startup.

## Architecture

One Spring Boot process groups entities and Spring Data repositories by feature. Use Lombok getters and selective setters, never @Data on entities. Keep IDs and creation times generated. Common MVC errors use ProblemDetail. Integrity conflicts return 409 without SQL details. CORS allows the two local Vite origins on /api/**. CORS does not authenticate users. Keep the server local.

See the [schema and constraints](docs/DATABASE.md). Ticket 2 adds controllers, services, input validation, status checks, transactions and reporting.
