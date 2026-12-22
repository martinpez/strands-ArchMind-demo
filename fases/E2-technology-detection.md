# Fase E2 — Technology Detection

## Objetivo
Detectar lenguajes y frameworks usados en los proyectos escaneados, ampliando el inventario técnico con evidencias.

## Estado
`completado` ✅

## Entregables ✅

- `apps/api/src/server.ts` con detección completa de tecnologías:
  - `LANGUAGE_MANIFESTS`: mapeo de manifiestos a lenguajes (JavaScript, TypeScript, Java, Python, .NET, Go, Rust, PHP)
  - `FRAMEWORK_DEPS`: mapeo de dependencias a frameworks por lenguaje
  - `DATABASE_DEPS`: mapeo de dependencias a bases de datos
  - `INFRASTRUCTURE_FILES`: detección de Docker, Kubernetes, Terraform, CI/CD
  - `findManifests()`: recursión segura ignorando `node_modules`, `.git`, secretos, etc.
  - `detectLanguages()` / `detectFrameworks()` / `detectDatabases()` / `detectInfrastructure()`
  - `buildComponents()`: identificación de componentes de nivel superior (frontend/api/other)
  - `extractArchitectureMetadata()`: consolidación en `ProjectMetadata`

## Lenguajes detectados ✅

| Lenguaje | Archivos detectados |
|----------|-------------------|
| JavaScript | `package.json` |
| TypeScript | `package.json`, `tsconfig.json` |
| Java | `pom.xml`, `build.gradle`, `build.gradle.kts` |
| Python | `pyproject.toml`, `requirements.txt`, `setup.py` |
| .NET | `*.csproj`, `*.sln` |
| Go | `go.mod` |
| Rust | `Cargo.toml` |
| PHP | `composer.json` |

## Frameworks detectados ✅

Angular, React, Vue, Express, NestJS, Next.js, Svelte, Spring Boot, Jakarta EE, Quarkus, Django, Flask, FastAPI, ASP.NET Core, Gin, Echo, Actix, Axum, Rocket, Laravel, Symfony.

## Bases de datos detectadas ✅

PostgreSQL, MySQL, MongoDB, SQLite, SQL Server, Prisma, TypeORM, Sequelize, SQLAlchemy, GORM.

## Infraestructura detectada ✅

Docker (Dockerfile, docker-compose), Kubernetes (deployment.yaml, service.yaml, kustomization.yaml), Terraform (*.tf), CI/CD (GitHub Actions, GitLab CI, Jenkins, CircleCI, Azure Pipelines).

## Seguridad ✅

- `IGNORE_DIRS`: node_modules, .git, .next, dist, build, .angular, target, bin, obj, .vscode, .idea
- `IGNORE_FILES`: .env, .ssh, secrets.json, id_rsa, id_ed25519
- Solo lectura del directorio autorizado
- Validación de que `projectPath` sea un directorio existente

## Quedan pendientes (seguimiento)

- [ ] Mover la lógica de escaneo a un servidor MCP STDIO separado (`mcp-servers/project-scanner/`)
- [ ] Probar con proyectos reales de Java, Python y .NET
- [ ] Agregar protección contra path traversal explícita

## Estado
`completado` ✅
