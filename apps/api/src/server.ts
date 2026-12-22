import './env';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { ProjectMetadata, Component } from './contracts/ProjectMetadata';
import diagnosisRouter from './routes/diagnosis';
import awsPricingRouter from './routes/aws-pricing';
import historyRouter from './routes/history';
import mcpStatusRouter from './routes/mcp-status';
import chatRouter from './routes/chat';
import memoryRouter from './routes/memory';
import { checkProjectPath } from './security/project-paths';
import { analyzeDependencies, detectCircularDependencies, analyzeModuleStructure, identifyPatterns, calculateMetrics, walkProject } from './analysis/analyzers';

const app = express();
const PORT = 3000;

/** Carpetas que nunca se escanean (rendimiento + seguridad) */
const IGNORE_DIRS = [
  'node_modules', '.git', '.next', 'dist', 'build',
  '.angular', 'target', 'bin', 'obj', '.vscode', '.idea'
];

/** Archivos que nunca se leen (secretos) */
const IGNORE_FILES = ['.env', '.ssh', 'secrets.json', 'id_rsa', 'id_ed25519'];

/**
 * Mapeo de manifiestos a lenguajes.
 * Para agregar un nuevo lenguaje, solo agregar una entrada aquí.
 */
const LANGUAGE_MANIFESTS: Record<string, string[]> = {
  JavaScript: ['package.json'],
  TypeScript: ['tsconfig.json'],
  Java: ['pom.xml', 'build.gradle', 'build.gradle.kts'],
  Python: ['pyproject.toml', 'requirements.txt', 'setup.py'],
  '.NET': ['*.csproj', '*.sln'],
  Go: ['go.mod'],
  Rust: ['Cargo.toml'],
  PHP: ['composer.json'],
};

/**
 * Mapeo de dependencias a frameworks por lenguaje.
 */
const FRAMEWORK_DEPS: Record<string, Record<string, string>> = {
  JavaScript: {
    '@angular/core': 'Angular',
    react: 'React',
    vue: 'Vue',
    express: 'Express',
    '@nestjs/core': 'NestJS',
    next: 'Next.js',
    svelte: 'Svelte',
  },
  Java: {
    'org.springframework.boot': 'Spring Boot',
    'jakarta.enterprise.cdi': 'Jakarta EE',
    'io.quarkus': 'Quarkus',
  },
  Python: {
    django: 'Django',
    flask: 'Flask',
    fastapi: 'FastAPI',
    'pydantic-settings': 'FastAPI',
  },
  '.NET': {
    Microsoft: 'ASP.NET Core',
  },
  Go: {
    'github.com/gin-gonic/gin': 'Gin',
    'github.com/labstack/echo': 'Echo',
  },
  Rust: {
    actix: 'Actix',
    axum: 'Axum',
    rocket: 'Rocket',
  },
  PHP: {
    'laravel/framework': 'Laravel',
    'symfony/framework-bundle': 'Symfony',
  },
};

/**
 * Mapeo de dependencias a bases de datos.
 */
const DATABASE_DEPS: Record<string, string> = {
  pg: 'PostgreSQL',
  mysql2: 'MySQL',
  mongoose: 'MongoDB',
  'better-sqlite3': 'SQLite',
  prisma: 'Prisma ORM',
  typeorm: 'TypeORM',
  sequelize: 'Sequelize ORM',
  'org.postgresql': 'PostgreSQL',
  'com.mysql': 'MySQL',
  'org.xerial': 'SQLite',
  'Npgsql': 'PostgreSQL',
  'MySql.Data': 'MySQL',
  'Microsoft.EntityFrameworkCore.SqlServer': 'SQL Server',
  'Microsoft.EntityFrameworkCore.Sqlite': 'SQLite',
  psycopg2: 'PostgreSQL',
  'mysql-connector-python': 'MySQL',
  pymongo: 'MongoDB',
  sqlalchemy: 'SQLAlchemy',
  gorm: 'GORM',
  'github.com/lib/pq': 'PostgreSQL',
  'github.com/go-sql-driver/mysql': 'MySQL',
};

/**
 * Detecta archivos de infraestructura y CI/CD.
 */
const INFRASTRUCTURE_FILES: Record<string, string[]> = {
  Docker: ['Dockerfile', 'docker-compose.yml', 'docker-compose.yaml'],
  Kubernetes: ['deployment.yaml', 'service.yaml', 'kustomization.yaml'],
  Terraform: ['*.tf'],
  CI_CD: [
    '.github/workflows/',
    '.gitlab-ci.yml',
    'Jenkinsfile',
    '.circleci/config.yml',
    'azure-pipelines.yml',
  ],
};

app.use(cors({ origin: ['http://localhost:4200', 'http://localhost:8090'] }));
app.use(express.json());

/**
 * Recorre recursivamente un directorio y encuentra manifiestos.
 * Respeta IGNORE_DIRS e IGNORE_FILES.
 * Protege contra path traversal validando que la ruta esté dentro de projectPath.
 */
/** Un package.json solo indica TypeScript si declara la dependencia typescript. */
function declaresTypeScript(packageJsonPath: string): boolean {
  try {
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
    return !!(pkg.dependencies?.typescript || pkg.devDependencies?.typescript);
  } catch {
    return false;
  }
}

function findManifests(dirPath: string): { file: string; type: string; language: string }[] {
  const manifests: { file: string; type: string; language: string }[] = [];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORE_DIRS.includes(entry.name) || IGNORE_FILES.includes(entry.name)) continue;

      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        manifests.push(...findManifests(fullPath));
      } else {
        for (const [language, patterns] of Object.entries(LANGUAGE_MANIFESTS)) {
          for (const pattern of patterns) {
            if (pattern.startsWith('*.')) {
              const ext = pattern.replace('*.', '');
              if (entry.name.endsWith(`.${ext}`)) {
                manifests.push({ file: fullPath, type: entry.name, language });
              }
            } else if (entry.name === pattern) {
              manifests.push({ file: fullPath, type: entry.name, language });
            }
          }
        }
        if (entry.name === 'package.json' && declaresTypeScript(fullPath)) {
          manifests.push({ file: fullPath, type: entry.name, language: 'TypeScript' });
        }
      }
    }
  } catch {
    // Directorio no accesible, se ignora silenciosamente
  }

  return manifests;
}

/**
 * Detecta lenguajes únicos a partir de los manifiestos encontrados.
 */
/**
 * Detecta lenguajes por manifiestos. Si el proyecto no tiene ninguno, usa las
 * extensiones de sus archivos de código (E7 · 7.5), marcando el origen.
 */
function detectLanguages(
  projectPath: string,
  manifests: { file: string; type: string; language: string }[]
): { languages: string[]; source: 'manifest' | 'file_extension' } {
  if (manifests.length > 0) {
    const languages = new Set<string>();
    for (const m of manifests) {
      languages.add(m.language);
    }
    return { languages: Array.from(languages).sort(), source: 'manifest' };
  }

  const { files } = walkProject(projectPath);
  const languages = new Set(files.filter((f) => !f.generated).map((f) => f.language));
  return { languages: Array.from(languages).sort(), source: 'file_extension' };
}

/**
 * Detecta frameworks leyendo los archivos de manifiesto y sus dependencias.
 */
function detectFrameworks(manifests: { file: string; type: string; language: string }[]): string[] {
  const frameworks = new Set<string>();

  for (const m of manifests) {
    const langDeps = FRAMEWORK_DEPS[m.language];
    if (!langDeps) continue;

    try {
      const content = fs.readFileSync(m.file, 'utf-8');

      // Para package.json, parsear JSON
      if (m.type === 'package.json') {
        const pkg = JSON.parse(content);
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        for (const [dep, framework] of Object.entries(langDeps)) {
          if (deps[dep]) frameworks.add(framework);
        }
      }
      // Para pom.xml, buscar texto del groupId
      else if (m.type === 'pom.xml' || m.type === 'build.gradle' || m.type === 'build.gradle.kts') {
        for (const [dep, framework] of Object.entries(langDeps)) {
          if (content.includes(dep)) frameworks.add(framework);
        }
      }
      // Para .csproj y .sln, buscar referencias
      else if (m.type.endsWith('.csproj') || m.type.endsWith('.sln')) {
        for (const [dep, framework] of Object.entries(langDeps)) {
          if (content.includes(dep)) frameworks.add(framework);
        }
      }
      // Para requirements.txt, pyproject.toml, etc. (texto plano)
      else if (m.type === 'requirements.txt' || m.type === 'pyproject.toml' || m.type === 'setup.py') {
        for (const [dep, framework] of Object.entries(langDeps)) {
          if (content.includes(dep)) frameworks.add(framework);
        }
      }
      // Para go.mod, Cargo.toml, composer.json (texto plano)
      else if (m.type === 'go.mod' || m.type === 'Cargo.toml' || m.type === 'composer.json') {
        for (const [dep, framework] of Object.entries(langDeps)) {
          if (content.includes(dep)) frameworks.add(framework);
        }
      }
    } catch {
      // Ignorar errores de lectura o parseo
    }
  }

  return Array.from(frameworks).sort();
}

/**
 * Detecta bases de datos a partir de dependencias en manifiestos.
 */
function detectDatabases(manifests: { file: string; type: string; language: string }[]): string[] {
  const databases = new Set<string>();

  for (const m of manifests) {
    try {
      let content = '';

      if (m.type === 'package.json') {
        const pkg = JSON.parse(fs.readFileSync(m.file, 'utf-8'));
        const deps = { ...pkg.dependencies, ...pkg.devDependencies };
        content = Object.keys(deps).join(' ');
      } else {
        content = fs.readFileSync(m.file, 'utf-8');
      }

      for (const [dep, db] of Object.entries(DATABASE_DEPS)) {
        if (content.includes(dep)) databases.add(db);
      }
    } catch {
      // Ignorar errores
    }
  }

  return Array.from(databases).sort();
}

/**
 * Detecta infraestructura (Docker, K8s, Terraform) y CI/CD inspeccionando nombres de archivo.
 */
function detectInfrastructure(dirPath: string): string[] {
  const infra = new Set<string>();

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORE_DIRS.includes(entry.name)) continue;

      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        // Buscar .github/workflows/ y similares
        if (entry.name === '.github') {
          const workflowsPath = path.join(fullPath, 'workflows');
          if (fs.existsSync(workflowsPath)) infra.add('GitHub Actions');
        }
        detectInfrastructure(fullPath).forEach((item) => infra.add(item));
      } else {
        for (const [category, patterns] of Object.entries(INFRASTRUCTURE_FILES)) {
          for (const pattern of patterns) {
            if (pattern.startsWith('*.')) {
              const ext = pattern.replace('*.', '');
              if (entry.name.endsWith(`.${ext}`)) {
                infra.add(category);
              }
            } else if (entry.name === pattern) {
              infra.add(category);
            }
          }
        }
        // Detectar Dockerfile sin extensión
        if (entry.name === 'Dockerfile' || entry.name === 'dockerfile') {
          infra.add('Docker');
        }
        // Detectar docker-compose
        if (entry.name.startsWith('docker-compose')) {
          infra.add('Docker');
        }
      }
    }
  } catch {
    // Ignorar
  }

  return Array.from(infra).sort();
}

/**
 * Construye componentes de nivel superior basado en carpetas que contienen manifiestos.
 */
function buildComponents(dirPath: string): Component[] {
  const components: Component[] = [];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory() || IGNORE_DIRS.includes(entry.name)) continue;

      const fullPath = path.join(dirPath, entry.name);
      const hasPackageJson = fs.existsSync(path.join(fullPath, 'package.json'));
      const hasPomXml = fs.existsSync(path.join(fullPath, 'pom.xml'));
      const hasCsproj = fs.readdirSync(fullPath).some(f => f.endsWith('.csproj'));
      const hasGoMod = fs.existsSync(path.join(fullPath, 'go.mod'));
      const hasCargo = fs.existsSync(path.join(fullPath, 'Cargo.toml'));
      const hasComposer = fs.existsSync(path.join(fullPath, 'composer.json'));

      let type: 'frontend' | 'api' | 'worker' | 'database' | 'ui' | 'other' = 'other';
      let technology = '';

      if (hasPackageJson) {
        try {
          const pkg = JSON.parse(fs.readFileSync(path.join(fullPath, 'package.json'), 'utf-8'));
          technology = pkg.name || entry.name;
          type = entry.name.toLowerCase().includes('front') || entry.name.toLowerCase().includes('ui')
            ? 'frontend'
            : 'api';
        } catch {
          technology = entry.name;
        }
      } else if (hasPomXml) {
        technology = 'Java';
        type = 'api';
      } else if (hasCsproj) {
        technology = '.NET';
        type = 'api';
      } else if (hasGoMod) {
        technology = 'Go';
        type = 'api';
      } else if (hasCargo) {
        technology = 'Rust';
        type = 'api';
      } else if (hasComposer) {
        technology = 'PHP';
        type = 'api';
      }

      if (technology) {
        components.push({ name: entry.name, type, technology, path: fullPath });
      }
    }
  } catch {
    // Ignorar
  }

  return components;
}

/**
 * Función principal: consolida todo el metadata del proyecto en ProjectMetadata.
 */
function extractArchitectureMetadata(projectPath: string): ProjectMetadata {
  const manifests = findManifests(projectPath);
  const { languages, source: languageSource } = detectLanguages(projectPath, manifests);
  const frameworks = detectFrameworks(manifests);
  const databases = detectDatabases(manifests);
  const infrastructure = detectInfrastructure(projectPath);
  const components = buildComponents(projectPath);

  return {
    name: path.basename(projectPath),
    path: projectPath,
    languages,
    languageSource,
    frameworks,
    databases,
    infrastructure,
    components,
    relationships: [],
    manifests: manifests.map(m => ({ file: m.file, type: m.type, language: m.language })),
    scannedAt: new Date().toISOString(),
  };
}

app.post('/api/scan', (req, res) => {
  const { projectPath } = req.body;

  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }

  try {
    const metadata: ProjectMetadata = extractArchitectureMetadata(projectPath);
    res.json(metadata);
  } catch (error) {
    res.status(500).json({ error: 'Error al escanear el proyecto' });
  }
});

/* ==================== E3: CODE ANALYSIS ENDPOINTS ==================== */
/* Cada endpoint devuelve un sobre { status, coverage, limitations, data } (E7 · 7.5). */

app.post('/api/analyze-dependencies', (req, res) => {
  const { projectPath } = req.body;
  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }
  try {
    res.json(analyzeDependencies(projectPath));
  } catch (error) {
    res.status(500).json({ error: 'Error analizando dependencias' });
  }
});

app.post('/api/detect-circular-dependencies', (req, res) => {
  const { projectPath } = req.body;
  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }
  try {
    res.json(detectCircularDependencies(projectPath));
  } catch (error) {
    res.status(500).json({ error: 'Error detectando dependencias circulares' });
  }
});

app.post('/api/analyze-module-structure', (req, res) => {
  const { projectPath } = req.body;
  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }
  try {
    res.json(analyzeModuleStructure(projectPath));
  } catch (error) {
    res.status(500).json({ error: 'Error analizando estructura de módulos' });
  }
});

app.post('/api/identify-architecture-patterns', (req, res) => {
  const { projectPath } = req.body;
  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }
  try {
    res.json(identifyPatterns(projectPath));
  } catch (error) {
    res.status(500).json({ error: 'Error identificando patrones arquitectónicos' });
  }
});

app.post('/api/calculate-code-metrics', (req, res) => {
  const { projectPath } = req.body;
  const pathError = checkProjectPath(projectPath);
  if (pathError) {
    return res.status(pathError.status).json({ error: pathError.error });
  }
  try {
    res.json(calculateMetrics(projectPath));
  } catch (error) {
    res.status(500).json({ error: 'Error calculando métricas de código' });
  }
});

app.use('/api', diagnosisRouter);
app.use('/api/aws-pricing', awsPricingRouter);
app.use('/api', historyRouter);
app.use('/api/mcp', mcpStatusRouter);
app.use('/api', chatRouter);
app.use('/api', memoryRouter);

app.listen(PORT, () => {
  console.log(`🚀 Backend en http://localhost:${PORT}`);
});