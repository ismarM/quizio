import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../../..');
const output = path.join(here, '../rezultati/surovi_rezultati');
const require = createRequire(path.join(root, 'next/package.json'));
const { Linter } = require('eslint');
const { builtinRules } = require('eslint/use-at-your-own-risk');
const parser = require('@typescript-eslint/parser');
const ts = require('typescript');
const goProject = './ZK_NALOGE/ZK_naloga8/omar/produktne-metrike/skripte/go';

function run(command, args, options = {}) {
  return execFileSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
}

function scope(file) {
  if (file.startsWith('next/src/')) {
    if (!/\.tsx?$/.test(file)) return 'gradivo ali slog';
    if (/\.d\.ts$|\.(test|spec)\.tsx?$/.test(file)) return 'deklaracija tipov ali test';
    return '';
  }
  if (!file.endsWith('.go')) return 'konfiguracija, SQL, dokumentacija ali drugo gradivo';
  if (!file.startsWith('backend/cmd/server/') && !file.startsWith('backend/internal/')) return 'test, pomožni ukaz ali dokumentacija';
  if (file.includes('/sqlc/')) return 'generirano s sqlc';
  if (/(_test|-faulty)\.go$/.test(file)) return 'test ali namenska mutacija';
  return '';
}

function linesOf(source) {
  if (!source) return [];
  return source.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
}

// Ponovno uporabimo pravilo ESLint in prestrežemo njegove strukturirane meritve.
function measureTsFile(file) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const lines = linesOf(source);
  const functions = [];
  let occupied;
  const original = builtinRules.get('complexity');
  const bridge = {
    meta: original.meta,
    create(context) {
      const wrapped = Object.create(context);
      Object.defineProperty(wrapped, 'report', { value(report) {
        const node = report.node;
        if (!['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration'].includes(node.type)) return;
        const parent = node.parent;
        const member = parent.type === 'MethodDefinition' ? parent : null;
        const classNode = member?.parent.parent;
        const start = (member ?? node).loc.start;
        const end = node.loc.end.line;
        const owner = classNode ? (classNode.id?.name ?? '<anonimni razred>') : '';
        const name = node.id?.name ??
          (member?.key.name ?? member?.key.value) ??
          (parent.type === 'VariableDeclarator' ? parent.id.name : undefined) ??
          (parent.type === 'Property' ? parent.key.name : undefined) ?? '<anonimna>';
        functions.push({
          Path: file, Name: String(name), Line: start.line, Column: start.column + 1, End: end,
          Owner: owner, OwnerLine: classNode?.loc.start.line ?? null,
          Kind: member ? 'metoda' : name === '<anonimna>' ? 'anonimna' : 'funkcija',
          CC: report.data.complexity
        });
        context.report(report);
      } });
      return {
        ...original.create(wrapped),
        Program() {
          occupied = new Set();
          for (const token of context.sourceCode.ast.tokens) {
            for (let line = token.loc.start.line; line <= token.loc.end.line; line++) {
              if (lines[line - 1]?.trim()) occupied.add(line);
            }
          }
        }
      };
    }
  };
  const diagnostics = new Linter({ cwd: root }).verify(source, {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser },
    linterOptions: { noInlineConfig: true },
    plugins: { meritve: { rules: { complexity: bridge } } },
    rules: { 'meritve/complexity': ['warn', 0] }
  }, { filename: file, cwd: root });
  if (!occupied || diagnostics.some(item => item.fatal)) throw new Error(JSON.stringify({ file, diagnostics }));
  for (const fn of functions) {
    fn.SLOC = [...occupied].filter(line => line >= fn.Line && line <= fn.End).length;
  }
  return { file: { Path: file, LOC: lines.length, SLOC: occupied.size }, functions, diagnostics };
}

function measureTsClasses(files, functions) {
  const config = ts.readConfigFile(path.join(root, 'next/tsconfig.json'), ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.join(root, 'next'));
  const program = ts.createProgram(files.map(file => path.join(root, file)), parsed.options);
  const checker = program.getTypeChecker();
  function walk(node, visit) {
    if (visit(node) !== false) ts.forEachChild(node, child => { walk(child, visit); });
  }
  function signatureId(declaration) {
    const source = declaration.getSourceFile();
    const relative = path.relative(root, source.fileName).split(path.sep).join('/');
    const line = source.getLineAndCharacterOfPosition(declaration.getStart()).line + 1;
    return relative + ':' + line + ':' + (declaration.name?.getText() ?? 'konstruktor/podpis');
  }
  const objects = [];
  for (const file of files) {
    const source = program.getSourceFile(path.join(root, file));
    if (!source) throw new Error('Manjka AST za ' + file);
    walk(source, node => {
      if (!ts.isClassDeclaration(node) && !ts.isClassExpression(node)) return;
      const start = source.getLineAndCharacterOfPosition(node.getStart());
      const name = node.name?.text ?? '<anonimni razred>';
      const own = node.name && checker.getSymbolAtLocation(node.name);
      const coupling = new Set();
      const responses = new Set();
      let unresolved = 0;
      function addOwner(symbol) {
        if (symbol && symbol !== own && symbol.declarations?.some(decl =>
          ts.isClassDeclaration(decl) || ts.isClassExpression(decl) || ts.isInterfaceDeclaration(decl))) {
          coupling.add(checker.getFullyQualifiedName(symbol).replaceAll(root.replaceAll('\\', '/'), '.'));
        }
      }
      for (const member of node.members) {
        if (!member.body) continue;
        responses.add(signatureId(member));
        walk(member.body, part => {
          if (part !== member.body && (ts.isFunctionLike(part) || ts.isClassDeclaration(part) || ts.isClassExpression(part))) return false;
          if (part.kind === ts.SyntaxKind.SuperKeyword) {
            const base = checker.getTypeAtLocation(part);
            const constructor = base.getConstructSignatures()[0];
            addOwner(constructor ? constructor.getReturnType().getSymbol() : base.getSymbol());
          }
          if (ts.isPropertyAccessExpression(part) || ts.isElementAccessExpression(part)) {
            const property = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(part) ? part.name : part);
            for (const declaration of property?.declarations ?? []) {
              const parent = declaration.parent;
              if ((ts.isClassDeclaration(parent) || ts.isClassExpression(parent) || ts.isInterfaceDeclaration(parent)) && parent.name) {
                addOwner(checker.getSymbolAtLocation(parent.name));
              }
            }
          }
          if (!ts.isCallExpression(part) && !ts.isNewExpression(part)) return;
          const declaration = checker.getResolvedSignature(part)?.declaration;
          if (ts.isNewExpression(part)) addOwner(checker.getTypeAtLocation(part).getSymbol());
          if (declaration) responses.add(signatureId(declaration));
          else unresolved++;
        });
      }
      const methods = functions.filter(fn => fn.Path === file && fn.OwnerLine === start.line + 1 && fn.Owner === name);
      objects.push({
        Path: file, Name: name, Line: start.line + 1, Column: start.character + 1,
        End: source.getLineAndCharacterOfPosition(node.end - 1).line + 1,
        WMC: methods.reduce((sum, fn) => sum + fn.CC, 0), Methods: methods.length,
        Coupling: [...coupling].sort(), Responses: [...responses].sort(), Unresolved: unresolved
      });
    });
  }
  return objects;
}

const tracked = run('git', ['ls-files', '-z', '--', 'backend', 'next/src']).split('\0').filter(Boolean);
const manifest = tracked.map(file => ({ datoteka: file, izlocitev: scope(file) }));
const included = manifest.filter(row => !row.izlocitev).map(row => row.datoteka);
const goPaths = included.filter(file => file.endsWith('.go')).map(file => file.slice('backend/'.length));
const tsPaths = included.filter(file => file.endsWith('.ts') || file.endsWith('.tsx'));
const trace = JSON.parse(fs.readFileSync(path.join(here, 'sledi-m01.json'), 'utf8'));
const proofFiles = [...new Set(trace.flatMap(group => group.sledi.map(([, file]) => file)))];
if (run('git', ['status', '--porcelain', '--untracked-files=all', '--', 'backend', 'next/src', 'next/tsconfig.json', 'next/package-lock.json', ...proofFiles]).trim()) {
  throw new Error('Merjeni viri ali sledi se razlikujejo od HEAD. Za reproducibilen posnetek uporabi čisti checkout.');
}
const commit = run('git', ['rev-parse', 'HEAD']).trim();
const evidence = trace.map(group => ({
  sklop: group.sklop,
  sledi: group.sledi.map(([vrsta, file, needle]) => {
    const lines = linesOf(fs.readFileSync(path.join(root, file), 'utf8'));
    const matches = lines.flatMap((line, index) => line.includes(needle) ? [index + 1] : []);
    return { vrsta, datoteka: file, iskani_niz: needle, vrstice: matches };
  })
}));
const measuredTs = tsPaths.map(measureTsFile);
const tsFunctions = measuredTs.flatMap(item => item.functions);
const tsObjects = measureTsClasses(tsPaths, tsFunctions);
const goResult = JSON.parse(run('go', ['-C', goProject, 'run', '-mod=readonly', '.', path.join(root, 'backend')], {
  input: JSON.stringify(goPaths), stdio: ['pipe', 'pipe', 'inherit']
}));
fs.mkdirSync(output, { recursive: true });
function save(name, value) {
  fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify(value, null, 2) + '\n');
}
save('okolje', {
  commit, Node: process.version, Go: run('go', ['version']).trim(),
  gocyclo: 'v0.6.0', ESLint: require('eslint/package.json').version,
  '@typescript-eslint/parser': require('@typescript-eslint/parser/package.json').version,
  TypeScript: ts.version
});
save('obseg', manifest);
save('m01', evidence);
save('go', goResult);
save('eslint', measuredTs.map(({ file, diagnostics }) => ({ datoteka: file.Path, diagnostics })));
save('typescript', { Files: measuredTs.map(item => item.file), Functions: tsFunctions, Objects: tsObjects });
console.log('Meritve zapisane za ' + goPaths.length + ' Go in ' + tsPaths.length + ' TS/TSX datotek.');
