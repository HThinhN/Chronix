# Chronix backend

TECHR-37 adds the [business API](docs/API.md). TECHR-38 connects the normal React client to these endpoints; see [frontend integration](../frontend/docs/API_INTEGRATION.md).

## Local setup

Use JDK 21, native PostgreSQL 18 (UTF8, localhost port 5432) and PowerShell in `chronix/backend`. Maven Wrapper downloads dependencies on first use.

1. Run the following as a PostgreSQL administrator. Check that chronix belongs to chronix_app (PROD), chronix_dev to chronix_dev_app (DEV), and chronix_test to chronix_test_app (TEST). The script skips existing objects. Resolve owner or encoding mismatches before starting. Use an empty test database.

```powershell
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
& $psql -U postgres -d postgres -f scripts/setup.sql
```


2. Only for newly created logins, set distinct passwords at the interactive prompts.

```powershell
& $psql -U postgres -d postgres -c '\password chronix_app'
& $psql -U postgres -d postgres -c '\password chronix_test_app'
& $psql -U postgres -d postgres -c '\password chronix_dev_app'
```

3. On Windows, run the setup script once per clone from the backend directory. Enter the PROD and test login passwords when prompted. If both environment variables already exist, use the optional -FromSession switch instead.

```powershell
.\scripts\setup-local-passwords.ps1
.\scripts\setup-dev-password.ps1
```

Spring reads plaintext files in the Git-ignored .env.local/ directory via configtree. The script grants access to the current Windows account and refuses to overwrite an existing directory. Do not share this folder, force-add it or include it in archives. To rotate passwords, move the old folder to a private location outside the repository and run setup again. Alternatively, supply CHRONIX_DB_PASSWORD, CHRONIX_DEV_PASSWORD and CHRONIX_TEST_PASSWORD as environment variables. They take precedence over files.

Run these commands from backend in any terminal. Set the same working directory for IDE run configurations. If PostgreSQL reports a missing password, verify the working directory and local files. Maven clean does not configure credentials.

```powershell
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

Run `.\mvnw.cmd "-Dtest=*ApiTests" test` for 20 database-independent checks. The full suite also includes database-backed tests using chronix_test with rollback. The default dev profile uses chronix_dev. The explicit prod profile uses chronix. Existing clones with .env.local should run only setup-dev-password.ps1; keep the existing PROD/TEST passwords. Flyway applies [versioned SQL](src/main/resources/db/migration) before Hibernate validates the mappings. Add a new migration for later changes. Never edit an applied migration.

4. Check [health](http://127.0.0.1:8082/actuator/health) for UP, [Swagger UI](http://127.0.0.1:8082/swagger-ui.html) and [OpenAPI](http://127.0.0.1:8082/v3/api-docs) for HTTP 200. Restart and check that V1 and V2 each appear once in flyway_schema_history. A wrong password must stop startup.

See [TECHR-39 environment separation](docs/TECHR_39_ENVIRONMENTS.md) for ports, profiles, startup guards and PROD startup.

## Architecture

One Spring Boot process groups entities and Spring Data repositories by feature. Use Lombok getters and selective setters, never @Data on entities. Keep IDs and creation times generated. Common MVC errors use ProblemDetail. Integrity conflicts return 409 without SQL details. CORS allows only the selected environment frontend origins on /api/**. CORS does not authenticate users. Keep the server local.

See the [schema and constraints](docs/DATABASE.md). Ticket 2 adds controllers, services, input validation, status checks, transactions and reporting.

## Phase 5.4 verification

Before release, follow the [TECHR-40 isolated integration test guide](docs/PHASE_5_4_TESTING.md).
It uses chronix_test on backend port 8081 and requires real PostgreSQL verification.

## Phase 6.1 container image

The backend Dockerfile builds the executable JAR with Java 21 and Maven Wrapper,
then runs on a non-root Java 21 runtime. Configure the database URL, credentials
and matching Spring profile at runtime, not at image build. See
[TECHR-43 image build and smoke tests](docs/TECHR_43_DOCKER_IMAGES.md).
Native setup above remains unchanged.

## Phase 6.2 Docker Compose

For one-command DEV startup, separate Docker PROD credentials, persistent
volumes and isolated acceptance tests, follow
[TECHR-44 Docker Compose](docs/TECHR_44_DOCKER_COMPOSE.md).
The Compose database is independent of native chronix, chronix_dev and
chronix_test; no existing records are automatically migrated.

## Phase 6.3 Nginx gateway

Compose supports same-origin API access and optional short hostnames through
[TECHR-45 Nginx gateway](docs/TECHR_45_NGINX_GATEWAY.md). Backend diagnostic
ports remain loopback-only; no database or Java business logic changes.

See [TECHR-46 backup and recovery](docs/TECHR_46_BACKUP_RECOVERY.md) for Compose PostgreSQL logical backups, isolated restore and deployment verification. Native PostgreSQL data is not covered by this workflow.

## TECHR-49 portal avatar persistence

See [TECHR-49](docs/TECHR_49_PORTAL_AVATAR.md) for additive V4 migration,
multipart uploads, image constraints, and isolated manual/API tests. The
existing frontend still previews images locally until the integration ticket.
