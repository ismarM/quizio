import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const base = fileURLToPath(new URL('../', import.meta.url));
const results = path.join(base, 'rezultati');
const raw = path.join(results, 'surovi_rezultati');
const graphs = path.join(base, 'grafi');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const criteria = read(process.argv[2] ?? path.join(base, 'skripte/meje.json'));
const go = read(path.join(raw, 'go.json'));
const ts = read(path.join(raw, 'typescript.json'));
const evidence = read(path.join(raw, 'm01.json'));
const manifest = read(path.join(raw, 'obseg.json'));
const unknown = 'ni mogoče zanesljivo razvrstiti';
const levels = ['nizko', 'srednje', 'visoko', 'zelo visoko', unknown];
const languages = { go: 'Go', ts: 'TypeScript/TSX' };
const configuredMetrics = ['CC', 'SLOC_funkcija', 'SLOC_datoteka', 'WMC', 'CBO', 'RFC'];
for (const [language, metrics] of Object.entries(criteria)) {
  assert(Object.hasOwn(languages, language), 'Neznan jezik v kriterijih: ' + language);
  for (const [metric, bands] of Object.entries(metrics)) {
    assert(configuredMetrics.includes(metric), 'Neznana metrika v kriterijih: ' + metric);
    assert(Array.isArray(bands) && bands.length, 'Manjkajo intervali za ' + metric);
    let previous = -1;
    for (const [index, band] of bands.entries()) {
      assert(levels.slice(0, 4).includes(band.raven), 'Neveljavna raven za ' + metric);
      if (index === bands.length - 1) {
        assert(band.do === null, 'Zadnji interval je odprt za ' + metric);
      } else {
        assert(Number.isInteger(band.do) && band.do > previous, 'Meje morajo naraščati za ' + metric);
        previous = band.do;
      }
    }
  }
}
const fileRows = [];
const functions = [];
const classes = [];

for (const [language, measured, prefix] of [['go', go, 'backend/'], ['ts', ts, '']]) {
  const names = new Set(measured.Files.map(file => file.Path));
  assert.equal(names.size, measured.Files.length);
  for (const fn of measured.Functions) {
    assert(names.has(fn.Path));
    assert(fn.CC >= 1 && fn.SLOC >= 1 && fn.End >= fn.Line);
    functions.push({
      jezik: languages[language], file: prefix + fn.Path, owner: fn.Owner || '',
      name: fn.Name, kind: fn.Kind, line: fn.Line, column: fn.Column, end: fn.End,
      SLOC: fn.SLOC, CC: fn.CC, riskSize: risk(language, 'SLOC_funkcija', fn.SLOC),
      riskCC: risk(language, 'CC', fn.CC)
    });
  }
  for (const obj of measured.Objects) {
    assert(names.has(obj.Path));
    const own = measured.Functions.filter(fn => fn.Owner === obj.Name &&
      (language === 'go' || (fn.Path === obj.Path && fn.OwnerLine === obj.Line)));
    assert.equal(obj.Methods, own.length);
    assert.equal(obj.WMC, own.reduce((sum, fn) => sum + fn.CC, 0));
    assert.equal(obj.Coupling.length, new Set(obj.Coupling).size);
    assert.equal(obj.Responses.length, new Set(obj.Responses).size);
    classes.push({
      jezik: languages[language], file: prefix + obj.Path, name: obj.Name,
      kind: language === 'go' ? 'tip s sprejemnikom (prilagojeno)' : 'razred (WMC in različici CBO/RFC)',
      line: obj.Line, Methods: obj.Methods, WMC: obj.WMC, CBO: obj.Coupling.length,
      RFC: obj.Responses.length, unresolved: obj.Unresolved,
      riskWMC: risk(language, 'WMC', obj.WMC), riskCBO: risk(language, 'CBO', obj.Coupling.length),
      riskRFC: risk(language, 'RFC', obj.Responses.length)
    });
  }
  for (const file of measured.Files) {
    assert(file.LOC >= file.SLOC);
    const members = measured.Functions.filter(fn => fn.Path === file.Path);
    assert(members.every(fn => fn.End <= file.LOC && fn.SLOC <= file.SLOC));
    fileRows.push({
      jezik: languages[language], file: prefix + file.Path, LOC: file.LOC, SLOC: file.SLOC,
      functions: members.length, maxCC: members.length ? Math.max(...members.map(fn => fn.CC)) : '',
      risk: risk(language, 'SLOC_datoteka', file.SLOC)
    });
  }
}
assert.deepEqual(fileRows.map(row => row.file).sort(), manifest.filter(row => !row.izlocitev).map(row => row.datoteka).sort());
const byPosition = (a, b) => a.file.localeCompare(b.file, 'en') || (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0);
fileRows.sort(byPosition);
functions.sort(byPosition);
classes.sort(byPosition);

function risk(language, metric, value) {
  const bands = criteria[language]?.[metric];
  if (!bands) return unknown;
  const bound = bands.find(({ do: max }) => max === null || value <= max);
  if (!bound || !levels.includes(bound.raven)) throw new Error('Neveljavne meje za ' + language + ' ' + metric);
  return bound.raven;
}

function csv(name, headers, rows) {
  const cell = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  const content = [Object.keys(headers), ...rows.map(row => Object.values(headers).map(key => row[key]))]
    .map(row => row.map(cell).join(',')).join('\n') + '\n';
  fs.writeFileSync(path.join(results, name + '.csv'), content);
}

csv('metrike_datotek', {
  Jezik: 'jezik', Datoteka: 'file', LOC: 'LOC', SLOC: 'SLOC', 'Funkcije in metode': 'functions',
  'Največji CC': 'maxCC', 'Tveganje SLOC': 'risk'
}, fileRows);
csv('metrike_metod', {
  Jezik: 'jezik', Datoteka: 'file', 'Razred ali tip sprejemnika': 'owner', 'Funkcija/metoda': 'name',
  Vrsta: 'kind', Vrstica: 'line', Stolpec: 'column', 'Zadnja vrstica': 'end',
  SLOC: 'SLOC', CC: 'CC', 'Tveganje obsega': 'riskSize', 'Tveganje CC': 'riskCC'
}, functions);
csv('metrike_razredov', {
  Jezik: 'jezik', Datoteka: 'file', 'Razred ali tip': 'name', Vrsta: 'kind', Vrstica: 'line', 'Metode': 'Methods',
  WMC: 'WMC', CBO: 'CBO', RFC: 'RFC', 'Nerazrešena klicna mesta RFC': 'unresolved',
  'Tveganje WMC': 'riskWMC', 'Tveganje CBO': 'riskCBO', 'Tveganje RFC': 'riskRFC'
}, classes);

const traceRows = evidence.map(group => {
  const verified = group.sledi.filter(item => item.vrstice.length);
  return {
    ...group, verified: verified.length, expected: group.sledi.length,
    counted: verified.length === group.sledi.length && ['koda', 'test'].every(kind => verified.some(item => item.vrsta === kind)) ? 1 : 0
  };
});
csv('sledljivost_m01', { Sklop: 'sklop', 'Najdene sledi': 'verified', 'Načrtovane sledi': 'expected', 'Vključen v števec': 'counted' }, traceRows);

const summary = [];
function stat(group, metric, units, key, riskKey) {
  if (!units.length) return;
  const values = units.map(item => item[key]).sort((a, b) => a - b);
  const number = values.length;
  const sum = values.reduce((total, val) => total + val, 0);
  const middle = Math.floor(number / 2);
  const med = number % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
  const counts = riskKey ? levels.map(level => units.filter(unit => unit[riskKey] === level).length) : [];
  if (riskKey) assert.equal(counts.reduce((a, b) => a + b, 0), number);
  const row = { group, metric, number, sum, average: (sum / number).toFixed(2), median: med, min: values[0], max: values.at(-1) };
  counts.forEach((n, i) => { row['n' + i] = n; row['p' + i] = (100 * n / number).toFixed(2); });
  summary.push(row);
}
csv('obseg_projekta', { 'Obseg': 'group', 'Datoteke': 'files', 'Funkcije in metode': 'functions', 'Razredi TS': 'classes', 'Tipi s sprejemnikom Go': 'types', LOC: 'LOC', SLOC: 'SLOC' },
  ['Skupaj', ...Object.values(languages)].map(group => {
    const select = rows => group === 'Skupaj' ? rows : rows.filter(row => row.jezik === group);
    const files = select(fileRows);
    return { group, files: files.length, functions: select(functions).length,
      classes: select(classes).filter(row => row.jezik === languages.ts).length,
      types: select(classes).filter(row => row.jezik === languages.go).length,
      LOC: files.reduce((total, row) => total + row.LOC, 0), SLOC: files.reduce((total, row) => total + row.SLOC, 0) };
  }));

stat('Skupaj · datoteke', 'LOC', fileRows, 'LOC');
stat('Skupaj · datoteke', 'SLOC', fileRows, 'SLOC', 'risk');
for (const language of Object.values(languages)) {
  const select = rows => rows.filter(row => row.jezik === language);
  stat(language + ' · datoteke', 'LOC', select(fileRows), 'LOC');
  stat(language + ' · datoteke', 'SLOC', select(fileRows), 'SLOC', 'risk');
  stat(language + ' · funkcije/metode', 'SLOC', select(functions), 'SLOC', 'riskSize');
  stat(language + ' · funkcije/metode', 'CC', select(functions), 'CC', 'riskCC');
  for (const metric of ['WMC', 'CBO', 'RFC']) stat(language + ' · razredi/tipi', metric, select(classes), metric, 'risk' + metric);
}
const riskHeaders = Object.fromEntries(levels.flatMap((level, i) => [[level + ' (n)', 'n' + i], [level + ' (%)', 'p' + i]]));
csv('povzetek', {
  Populacija: 'group', Metrika: 'metric', 'Število enot': 'number', Vsota: 'sum', Povprečje: 'average',
  Mediana: 'median', Minimum: 'min', Maksimum: 'max', ...riskHeaders
}, summary);

fs.mkdirSync(graphs, { recursive: true });
const html = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const palette = ['#197050', '#a16b05', '#b53841', '#64286e', '#68737b'];
function bars(name, title, caption, rows, { labelWidth = 390, max = Math.max(1, ...rows.map(row => row[1])) } = {}) {
  const width = 938;
  const chartWidth = width - labelWidth - 68;
  const height = 94 + rows.length * 27;
  const body = rows.map(([label, amount, color], i) => {
    const y = 81 + i * 27;
    const displayed = chartWidth * amount / max;
    return '  <text x="20" y="' + (y + 13) + '" font-size="12">' + html(label) + '</text>\n' +
      '  <rect x="' + labelWidth + '" y="' + y + '" width="' + displayed.toFixed(2) + '" height="16" rx="3" fill="' + (color ?? '#285c94') + '"/>\n' +
      '  <text x="' + (labelWidth + displayed + 7).toFixed(2) + '" y="' + (y + 13) + '" font-size="12">' + amount + '</text>';
  }).join('\n');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-labelledby="title summary">\n' +
    '  <title id="title">' + html(title) + '</title><desc id="summary">' + html(caption + ' ' + rows.map(row => row.slice(0, 2).join(' ')).join('. ')) + '</desc>\n' +
    '  <rect width="100%" height="100%" rx="12" fill="#f3f6fa"/>\n' +
    '  <g font-family="system-ui,sans-serif" fill="#182634">\n' +
    '  <text x="20" y="35" font-size="22" font-weight="700">' + html(title) + '</text>\n' +
    '  <text x="20" y="58" font-size="13">' + html(caption) + '</text>\n' + body + '\n  </g>\n</svg>\n';
  fs.writeFileSync(path.join(graphs, name + '.svg'), svg);
}

const bins = [[1, 1], [2, 5], [6, 10], [11, 20], [21, 50], [51, Infinity]];
bars('porazdelitev-cc', 'Porazdelitev ciklomatične kompleksnosti', 'Število funkcij in metod na interval CC. Go in TypeScript uporabljata različni izvedbi.', bins.flatMap(([low, high]) =>
  Object.values(languages).map((lang, i) => [
    lang + ' · ' + (low === high ? low : high === Infinity ? low + '+' : low + '–' + high),
    functions.filter(fn => fn.jezik === lang && fn.CC >= low && fn.CC <= high).length, ['#285c94', '#8a4b16'][i]
  ])
));
bars('tveganje', 'Ravni tveganja za ciklomatično kompleksnost', 'Odstotek funkcij in metod po jeziku. Kriteriji so začasni.', Object.values(languages).flatMap(lang => {
  const row = summary.find(item => item.group === lang + ' · funkcije/metode' && item.metric === 'CC');
  return levels.map((level, i) => [lang + ' · ' + level, Number(row['p' + i]), palette[i]]);
}), { max: 100 });

function top(items, key, count) {
  return [...items].sort((a, b) => b[key] - a[key] || byPosition(a, b)).slice(0, count);
}
bars('najkompleksnejse', 'Najvišje vrednosti CC po jeziku', 'Pet enot na jezik. Številka ob imenu je začetna vrstica v ustrezni datoteki.', Object.values(languages).flatMap((lang, i) =>
  top(functions.filter(fn => fn.jezik === lang), 'CC', 5).map(fn => [
    lang + ' · ' + fn.name + ' (' + path.posix.basename(fn.file) + ':' + fn.line + ')', fn.CC, ['#285c94', '#8a4b16'][i]
  ])
), { labelWidth: 475 });

const goObjects = classes.filter(row => row.jezik === languages.go);
const tsClasses = classes.filter(row => row.jezik === languages.ts);
const examples = [...new Set(['WMC', 'CBO', 'RFC'].flatMap(metric => top(goObjects, metric, 1))), ...tsClasses];
bars('ck', 'Primerjava izbranih vrednosti WMC, CBO in RFC', 'Prikazani so tipi Go z maksimumi in razredi TS. Dolžine primerjamo znotraj iste metrike in jezika.', examples.flatMap(row =>
  ['WMC', 'CBO', 'RFC'].map((metric, i) => [
    row.jezik + ' · ' + row.name.split('/').at(-1) + ' · ' + metric, row[metric], ['#285c94', '#197050', '#8a4b16'][i]
  ])
));
console.log('Preverjeni zapisi, CSV in 4 grafi. M01:', traceRows.filter(row => row.counted).length + '/' + traceRows.length);
