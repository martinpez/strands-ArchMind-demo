import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  analyzeDependencies,
  analyzeModuleStructure,
  calculateMetrics,
  countLines,
  detectCircularDependencies,
  identifyPatterns,
  isEnvelope,
} from './analyzers';
import { buildFindings } from '../evidence/findings-engine';

let root: string;

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'archmind-analysis-'));
  const write = (rel: string, content: string) => {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };

  // Ciclo real con import ESM que apunta a .js (resuelve a a.ts)
  write('src/a.ts', "import { b } from './b';\nexport const a = b;\n");
  write('src/b.ts', "import { a } from './a.js';\nexport const b = 1;\n");
  write('src/c.ts', '// comentario\nconst x = 1;\n\n/* bloque\n */\nexport default x;');
  write('src/d.ts', "import { nada } from './no-existe';\n");
  write('backend/App.java', 'class App {}\n');
  write('src/app.min.js', 'var x=1;');
  write('dist/bundle.js', "import './src/a';\n");
  write('node_modules/pkg/index.js', 'module.exports = 1;\n');
  write('README.md', '# no es código');
});

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('analyzeDependencies', () => {
  it('resuelve imports con extensión implícita y reporta el ciclo', () => {
    const result = analyzeDependencies(root);
    const edges = Object.values(result.data).flat();

    expect(edges).toContain(path.join(root, 'src', 'b.ts'));
    expect(edges).toContain(path.join(root, 'src', 'a.ts'));
    expect(result.data[path.join(root, 'src', 'a.ts')]).toEqual([path.join(root, 'src', 'b.ts')]);
  });

  it('informa cobertura: archivos descubiertos, analizados y omitidos con su motivo', () => {
    const { coverage } = analyzeDependencies(root);

    expect(coverage.files_discovered).toBe(6);
    expect(coverage.files_analyzed).toBe(5);
    expect(coverage.files_skipped).toBe(1);
    expect(coverage.skipped_reasons).toEqual({ generated: 1 });
    expect(coverage.excluded_dirs).toEqual(expect.arrayContaining(['dist', 'node_modules']));
  });

  it('no cuenta README ni archivos de la carpeta excluida como código', () => {
    const { coverage } = analyzeDependencies(root);
    const discoveredLanguages = Object.keys(coverage.languages).sort();

    expect(discoveredLanguages).toEqual(['Java', 'JavaScript', 'TypeScript']);
  });

  it('marca el resultado como parcial y explica las limitaciones', () => {
    const result = analyzeDependencies(root);

    expect(result.status).toBe('partial');
    expect(result.limitations.join(' ')).toContain('Solo se cuentan imports entre archivos del proyecto');
    expect(result.limitations.join(' ')).toContain('1 import(s) relativos no se pudieron resolver');
  });
});

describe('detectCircularDependencies', () => {
  it('encuentra el ciclo entre a.ts y b.ts', () => {
    const result = detectCircularDependencies(root);

    expect(result.data.count).toBe(1);
    expect(result.data.cycles[0].sort()).toEqual([path.join(root, 'src', 'a.ts'), path.join(root, 'src', 'b.ts')].sort());
  });
});

describe('analyzeModuleStructure', () => {
  it('describe los módulos de primer nivel y declara si no hay relaciones entre ellos', () => {
    const result = analyzeModuleStructure(root);

    expect(Object.keys(result.data.modules)).toEqual(expect.arrayContaining(['src', 'backend']));
    expect(result.data.relations).toEqual([]);
    expect(result.limitations.join(' ')).toContain('No se detectaron relaciones entre módulos');
  });
});

describe('identifyPatterns', () => {
  it('clasifica los patrones como inferidos desde nombres de carpetas', () => {
    const result = identifyPatterns(root);

    expect(result.data.patterns).toEqual(['No determinado']);
    expect(result.data.confirmed).toEqual([]);
    expect(result.data.inferred).toEqual([]);
    expect(result.data.classification).toBe('inferred');
    expect(result.limitations.join(' ')).toContain('no en el contenido del código');
  });
});

describe('calculateMetrics', () => {
  it('separa líneas de código, comentarios y vacías, y excluye los archivos generados', () => {
    const result = calculateMetrics(root);

    expect(result.coverage.skipped_reasons.generated).toBe(1);
    expect(result.data.commentLines).toBeGreaterThanOrEqual(3);
    expect(result.data.blankLines).toBeGreaterThanOrEqual(1);
    expect(result.data.codeLines).toBeGreaterThan(0);
    expect(result.data.totalFiles).toBe(5);
  });
});

describe('countLines', () => {
  it('clasifica comentarios de línea y de bloque, y líneas vacías', () => {
    const counts = countLines('// comentario\nconst x = 1;\n\n/* bloque\n */\nexport default x;', 'TypeScript');

    expect(counts).toEqual({ total: 6, blank: 1, comment: 3, code: 2 });
  });

  it('reconoce comentarios con # en Python', () => {
    const counts = countLines('# nota\nx = 1\n', 'Python');

    expect(counts.comment).toBe(1);
    expect(counts.code).toBe(1);
  });
});

describe('isEnvelope', () => {
  it('distingue un sobre de cobertura de un resultado plano', () => {
    expect(isEnvelope({ data: {}, coverage: {} })).toBe(true);
    expect(isEnvelope({ '/proyecto/a.ts': ['/proyecto/b.ts'] })).toBe(false);
  });
});

describe('Evidence engine con sobre de cobertura', () => {
  it('incluye la cobertura en el hallazgo cuando el grafo está vacío', () => {
    const envelopeWithoutEdges = {
      status: 'insufficient' as const,
      coverage: {
        files_discovered: 10,
        files_analyzed: 0,
        files_skipped: 10,
        skipped_reasons: { unsupported_language: 10 },
        languages: { Java: 10 },
        excluded_dirs: [],
      },
      limitations: ['Solo se analizan imports relativos de TypeScript y JavaScript.'],
      data: {},
    };

    const { findings } = buildFindings(
      [{ tool: 'analyze_dependencies', agent: 'Discovery', args: {}, result: envelopeWithoutEdges }],
      []
    );
    const finding = findings.find((f) => f.id === 'internal-dependencies-undetermined');

    expect(finding?.known).toContain('0 de 10 archivos de código analizados');
    expect(finding?.unknown).toContain('Solo se analizan imports relativos de TypeScript y JavaScript.');
  });
});

describe('analyzeModuleStructure con manifiestos en subcarpetas', () => {
  it('encuentra package.json dentro de una subcarpeta del módulo', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archmind-modules-'));
    try {
      fs.mkdirSync(path.join(tmp, 'frontend', 'HUB_GAMES'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'frontend', 'HUB_GAMES', 'package.json'), '{}');
      fs.mkdirSync(path.join(tmp, 'backend'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'backend', 'main.py'), 'x = 1\n');

      const result = analyzeModuleStructure(tmp);
      const frontend = result.data.modules['frontend'] as { hasPackageJson: boolean };

      expect(frontend.hasPackageJson).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('no busca manifiestos dentro de carpetas excluidas', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archmind-modules-'));
    try {
      fs.mkdirSync(path.join(tmp, 'app', 'node_modules', 'pkg'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'app', 'node_modules', 'pkg', 'package.json'), '{}');

      const result = analyzeModuleStructure(tmp);
      const app = result.data.modules['app'] as { hasPackageJson: boolean };

      expect(app.hasPackageJson).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('analyzeDependencies por lenguaje (9.2)', () => {
  const write = (base: string, rel: string, content: string) => {
    const full = path.join(base, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };
  const withProject = (fn: (dir: string) => void) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archmind-lang-'));
    try {
      fn(dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };

  it('Python: resuelve imports relativos y absolutos del proyecto, y cuenta los externos', () => {
    withProject((dir) => {
      write(dir, 'app/__init__.py', '');
      write(dir, 'app/models.py', 'import os\nimport requests\n');
      write(dir, 'app/routes/users.py', 'from ..models import User\nfrom app.models import Other\nfrom . import helpers\n');
      write(dir, 'app/routes/helpers.py', '');
      write(dir, 'app/routes/__init__.py', '');

      const result = analyzeDependencies(dir);
      const users = result.data[path.join(dir, 'app', 'routes', 'users.py')] ?? [];

      expect(users).toContain(path.join(dir, 'app', 'models.py'));
      expect(users).toContain(path.join(dir, 'app', 'routes', 'helpers.py'));
      expect(result.data[path.join(dir, 'app', 'models.py')]).toBeUndefined();
    });
  });

  it('Java: resuelve import por paquete y clase, y omite las librerías del JDK', () => {
    withProject((dir) => {
      write(dir, 'src/com/acme/model/Product.java', 'package com.acme.model;\npublic class Product {}\n');
      write(
        dir,
        'src/com/acme/service/ProductService.java',
        'package com.acme.service;\nimport com.acme.model.Product;\nimport java.util.List;\npublic class ProductService {}\n'
      );

      const result = analyzeDependencies(dir);
      const service = result.data[path.join(dir, 'src', 'com', 'acme', 'service', 'ProductService.java')] ?? [];

      expect(service).toEqual([path.join(dir, 'src', 'com', 'acme', 'model', 'Product.java')]);
    });
  });

  it('Java: un import estático apunta a la clase que contiene el miembro', () => {
    withProject((dir) => {
      write(dir, 'util/Strings.java', 'package util;\npublic class Strings { public static String x() { return \"\"; } }\n');
      write(dir, 'app/Main.java', 'package app;\nimport static util.Strings.x;\npublic class Main {}\n');

      const result = analyzeDependencies(dir);

      expect(result.data[path.join(dir, 'app', 'Main.java')]).toEqual([path.join(dir, 'util', 'Strings.java')]);
    });
  });

  it('C#: resuelve using por namespace declarado en el proyecto', () => {
    withProject((dir) => {
      write(dir, 'Domain/Order.cs', 'namespace App.Domain;\npublic class Order {}\n');
      write(dir, 'Web/OrdersController.cs', 'using App.Domain;\nusing System.Text;\nnamespace App.Web;\npublic class OrdersController {}\n');

      const result = analyzeDependencies(dir);

      expect(result.data[path.join(dir, 'Web', 'OrdersController.cs')]).toEqual([path.join(dir, 'Domain', 'Order.cs')]);
    });
  });
});

describe('identifyPatterns confirmados vs inferidos', () => {
  const write = (base: string, rel: string, content: string) => {
    const full = path.join(base, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };
  const withProject = (fn: (dir: string) => void) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archmind-patterns-'));
    try {
      fn(dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };

  it('confirma MVC cuando hay imports entre capas en un solo sentido', () => {
    withProject((dir) => {
      write(dir, 'controllers/user.ts', "import { UserService } from '../services/user.service';");
      write(dir, 'services/user.service.ts', "export const UserService = {};");
      write(dir, 'models/user.ts', "export const User = {};");

      const result = identifyPatterns(dir);

      expect(result.data.confirmed).toContain('Capas MVC (presentación → servicios → datos)');
      expect(result.data.classification).toBe('confirmed');
    });
  });

  it('no confirma MVC si hay un import en sentido contrario', () => {
    withProject((dir) => {
      write(dir, 'controllers/user.ts', "import { UserService } from '../services/user.service';");
      write(dir, 'services/user.service.ts', "import { UserController } from '../controllers/user';");

      const result = identifyPatterns(dir);

      expect(result.data.confirmed).not.toContain('Capas MVC (presentación → servicios → datos)');
      expect(result.data.inferred).toEqual([]);
    });
  });

  it('confirma Hexagonal cuando los adaptadores importan del dominio y no al revés', () => {
    withProject((dir) => {
      write(dir, 'domain/order.ts', "export class Order {}");
      write(dir, 'adapters/order-adapter.ts', "import { Order } from '../domain/order';");

      const result = identifyPatterns(dir);

      expect(result.data.confirmed).toContain('Hexagonal (Puertos y Adaptadores)');
    });
  });

  it('infiere patrones desde nombres de carpetas sin comprobación de código', () => {
    withProject((dir) => {
      write(dir, 'ui/main.ts', "import {} from './ui';");
      write(dir, 'api/index.ts', "import {} from './api';");

      const result = identifyPatterns(dir);

      expect(result.data.inferred).toContain('Capas (frontend + backend)');
    });
  });
});

