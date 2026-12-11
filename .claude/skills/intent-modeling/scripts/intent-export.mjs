#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const HELP = [
  'Usage:',
  '  node intent-export.mjs <INTENT file> [--out <file>]',
  '  node intent-export.mjs --help',
  '',
  'Exports an INTENT JSON file (see references/intent-format.md) as a Turtle (RDF 1.1) snapshot.',
  'Writes to --out when given, else to <system temp dir>/<INTENT file name>.ttl, replacing an older',
  'snapshot, and prints the absolute output path. Output is deterministic: it follows the array order',
  'of the file and holds no timestamps. It does not validate the model (use intent-check.mjs check);',
  'it exports what is there and skips entries that are not objects.',
  'Exit codes: 1 for a missing or unreadable file or invalid JSON, 2 for wrong usage.',
].join('\n');

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
const { values, positionals } = parsed;
if (values.help) {
  console.log(HELP);
  process.exit(0);
}
if (positionals.length !== 1) {
  console.error(HELP);
  process.exit(2);
}

let doc;
try {
  doc = JSON.parse(readFileSync(positionals[0], 'utf8'));
} catch (error) {
  console.error(`Cannot read ${positionals[0]}: ${error.message}`);
  process.exit(1);
}
if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
  console.error(`Cannot export ${positionals[0]}: the top level is not a JSON object`);
  process.exit(1);
}

const ARRAYS = [
  'sources',
  'actors',
  'problems',
  'intents',
  'assumptions',
  'constraints',
  'exclusions',
  'tradeoffs',
  'obstacles',
  'retired',
];
const CLASSES = {
  sources: 'Source',
  actors: 'Actor',
  problems: 'Problem',
  intents: 'Intent',
  assumptions: 'Assumption',
  constraints: 'Constraint',
  exclusions: 'Exclusion',
  tradeoffs: 'Tradeoff',
  obstacles: 'Obstacle',
  retired: 'RetiredEntry',
};
// [curie, domain, range]; the vocabulary is OWL 2 DL: every IRI is declared as exactly one property kind.
const OBJECT_PROPERTIES = [
  ['im:actor', null, 'Actor'],
  ['im:addresses', 'Intent', 'Problem'],
  ['im:contributesTo', 'Intent', 'Intent'],
  ['im:contributesToTransitively', 'Intent', 'Intent'],
  ['im:servesProblem', 'Intent', 'Problem'],
  ['im:hasContribution', 'Intent', 'Contribution'],
  ['im:target', 'Contribution', 'Intent'],
  ['im:reliesOn', null, 'Assumption'],
  ['im:obstructs', 'Obstacle', 'Intent'],
  ['im:resolvedBy', 'Obstacle', null],
  ['im:appliesTo', 'Constraint', 'Intent'],
  ['im:derivedFrom', 'Constraint', null],
  ['im:between', 'Tradeoff', 'Intent'],
  ['im:precedenceFirst', 'Tradeoff', 'Intent'],
  ['im:replacedBy', 'RetiredEntry', null],
  ['im:consider', 'RetiredEntry', null],
  ['prov:wasDerivedFrom', null, 'Source'],
];
// Extra property types: only simple properties may be functional or asymmetric.
const EXTRA_TYPES = {
  'im:actor': ['owl:FunctionalProperty'],
  'im:target': ['owl:FunctionalProperty'],
  'im:precedenceFirst': ['owl:FunctionalProperty'],
  'im:replacedBy': ['owl:FunctionalProperty'],
  'im:contributesTo': ['owl:AsymmetricProperty'],
  'im:contributesToTransitively': ['owl:TransitiveProperty'],
};
const SUB_PROPERTY_OF = {
  'im:contributesTo': 'im:contributesToTransitively',
  'im:addresses': 'im:servesProblem',
};
const CHAINS = { 'im:servesProblem': ['im:contributesToTransitively', 'im:addresses'] };
// Descriptive literals are annotations, which reasoners ignore (dates may then keep xsd:date).
const ANNOTATION_PROPERTIES = [
  'dcterms:title',
  'dcterms:modified',
  'dcterms:date',
  'im:reviewed',
  'im:quote',
  'im:summary',
  'im:translatedFrom',
  'im:sourceKind',
  'im:signalObserve',
  'im:signalMethod',
  'im:signalThreshold',
  'im:allows',
  'im:rejects',
  'im:reason',
  'im:predicate',
  'im:evidence',
  'im:request',
  'im:precedenceReason',
  'im:originName',
  'im:derivedFromRef',
];
const DATATYPE_PROPERTIES = ['im:status', 'im:state', 'im:originKind'];
const DISJOINT_CLASSES = [
  'Source',
  'Actor',
  'Problem',
  'Intent',
  'Assumption',
  'Constraint',
  'Exclusion',
  'Tradeoff',
  'Obstacle',
  'Contribution',
  'RetiredEntry',
];

const docId = typeof doc.id === 'string' && doc.id ? doc.id : 'model';
const modelBase = `urn:intent-modeling:model:${encodeURIComponent(docId)}`;
const LOCAL_NAME = /^[A-Za-z_][A-Za-z0-9_.-]*[A-Za-z0-9_-]$|^[A-Za-z_]$/;
const ESCAPES = { '\\': '\\\\', '"': '\\"', '\n': '\\n', '\r': '\\r', '\t': '\\t' };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const iri = (id) => (LOCAL_NAME.test(id) ? `:${id}` : `<${modelBase}:${encodeURIComponent(id)}>`);
const str = (value) => `"${String(value).replace(/[\\"\n\r\t]/g, (char) => ESCAPES[char])}"`;
const date = (value) => (DATE.test(String(value)) ? `${str(value)}^^xsd:date` : str(value));
const words = (name) => name.replace(/([A-Z])/g, ' $1').toLowerCase();
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = (value) => (Array.isArray(value) ? value : []);
const texts = (value) => list(value).filter((item) => typeof item === 'string');

const entries = ARRAYS.map((name) => [
  name,
  list(doc[name]).filter((entry) => isObject(entry) && typeof entry.id === 'string'),
]);
const entryIds = new Set(entries.flatMap(([, items]) => items.map((entry) => entry.id)));

const block = (subject, pairs) => {
  const lines = pairs.map(
    ([predicate, object], index) => `    ${predicate} ${object} ${index === pairs.length - 1 ? '.' : ';'}`,
  );
  return `${subject}\n${lines.join('\n')}`;
};
const refs = (predicate, ids) => texts(ids).map((id) => [predicate, iri(id)]);
const literals = (predicate, values) => texts(values).map((value) => [predicate, str(value)]);
const optional = (predicate, value, format = str) => (typeof value === 'string' ? [[predicate, format(value)]] : []);
const boundaries = (value) =>
  isObject(value) ? [...literals('im:allows', value.allows), ...literals('im:rejects', value.rejects)] : [];
const common = (entry, label) => [
  ...optional('rdfs:label', label),
  ...optional('im:status', entry.status),
  ...refs('prov:wasDerivedFrom', entry.basis),
  ...optional('im:reviewed', entry.reviewed, date),
];

const curieWords = (curie) => words(curie.slice(curie.indexOf(':') + 1));
const vocabulary = [];
for (const name of [...Object.values(CLASSES), 'Contribution']) {
  const pairs = [
    ['a', 'owl:Class'],
    ['rdfs:label', str(words(name))],
  ];
  if (name === 'Tradeoff') {
    pairs.push([
      'rdfs:subClassOf',
      '[ a owl:Restriction ; owl:onProperty im:between ; owl:qualifiedCardinality "2"^^xsd:nonNegativeInteger ; owl:onClass im:Intent ]',
    ]);
  }
  vocabulary.push(block(`im:${name}`, pairs));
}
for (const name of ['Goal', 'Quality']) {
  const pairs = [
    ['a', 'owl:Class'],
    ['rdfs:label', str(name.toLowerCase())],
    ['rdfs:subClassOf', 'im:Intent'],
  ];
  if (name === 'Goal') pairs.push(['owl:disjointWith', 'im:Quality']);
  vocabulary.push(block(`im:${name}`, pairs));
}
vocabulary.push(
  `[] a owl:AllDisjointClasses ;\n    owl:members ( ${DISJOINT_CLASSES.map((name) => `im:${name}`).join(' ')} ) .`,
);
for (const [curie, domain, range] of OBJECT_PROPERTIES) {
  const pairs = [
    ['a', ['owl:ObjectProperty', ...(EXTRA_TYPES[curie] ?? [])].join(' , ')],
    ['rdfs:label', str(curieWords(curie))],
  ];
  if (domain) pairs.push(['rdfs:domain', `im:${domain}`]);
  if (range) pairs.push(['rdfs:range', `im:${range}`]);
  if (SUB_PROPERTY_OF[curie]) pairs.push(['rdfs:subPropertyOf', SUB_PROPERTY_OF[curie]]);
  if (CHAINS[curie]) pairs.push(['owl:propertyChainAxiom', `( ${CHAINS[curie].join(' ')} )`]);
  vocabulary.push(block(curie, pairs));
}
for (const curie of DATATYPE_PROPERTIES) {
  vocabulary.push(
    block(curie, [
      ['a', 'owl:DatatypeProperty'],
      ['rdfs:label', str(curieWords(curie))],
      ['rdfs:range', 'xsd:string'],
    ]),
  );
}
for (const curie of ANNOTATION_PROPERTIES) {
  vocabulary.push(
    block(curie, [
      ['a', 'owl:AnnotationProperty'],
      ['rdfs:label', str(curieWords(curie))],
    ]),
  );
}

const exporters = {
  sources: (entry) => [
    ...common(entry, entry.id),
    ...optional('dcterms:date', entry.date, date),
    ...optional('im:sourceKind', entry.kind),
    ...optional('im:quote', entry.quote),
    ...optional('im:summary', entry.summary),
    ...optional('im:translatedFrom', entry.translatedFrom),
  ],
  actors: (entry) => common(entry, entry.meaning),
  problems: (entry) => [...common(entry, entry.meaning), ...refs('im:actor', [entry.actor])],
  intents: (entry) => {
    const signal = isObject(entry.signal) ? entry.signal : {};
    return [
      ...common(entry, entry.meaning),
      ...optional('im:state', entry.state),
      ...refs('im:actor', [entry.actor]),
      ...refs('im:addresses', entry.addresses),
      ...refs('im:reliesOn', entry.assumptions),
      ...optional('im:signalObserve', signal.observe),
      ...optional('im:signalMethod', signal.method),
      ...optional('im:signalThreshold', signal.threshold),
      ...boundaries(entry.boundaries),
      ...list(entry.contributesTo)
        .filter((item) => isObject(item) && typeof item.intent === 'string')
        .flatMap((item) => [
          ['im:contributesTo', iri(item.intent)],
          ['im:hasContribution', iri(`${entry.id}--contributes--${item.intent}`)],
        ]),
    ];
  },
  assumptions: (entry) => [
    ...common(entry, entry.meaning),
    ...optional('im:state', entry.state),
    ...optional('im:evidence', entry.evidence),
  ],
  constraints: (entry) => {
    const origin = isObject(entry.origin) ? entry.origin : {};
    const derived = texts(entry.derivedFrom);
    return [
      ...common(entry, entry.meaning),
      ...optional('im:originKind', origin.kind),
      ...optional('im:originName', origin.name),
      ...derived.filter((id) => entryIds.has(id)).map((id) => ['im:derivedFrom', iri(id)]),
      ...literals(
        'im:derivedFromRef',
        derived.filter((id) => !entryIds.has(id)),
      ),
      ...refs('im:appliesTo', entry.appliesTo),
      ...optional('im:reason', entry.reason),
      ...boundaries(entry.boundaries),
      ...optional('im:predicate', entry.predicate),
    ];
  },
  exclusions: (entry) => [
    ...common(entry, entry.meaning),
    ...optional('im:reason', entry.reason),
    ...literals('im:request', entry.requests),
  ],
  tradeoffs: (entry) => {
    const precedence = isObject(entry.precedence) ? entry.precedence : {};
    return [
      ...common(entry, entry.meaning),
      ...refs('im:between', entry.between),
      ...refs('im:precedenceFirst', [precedence.first]),
      ...optional('im:precedenceReason', precedence.reason),
    ];
  },
  obstacles: (entry) => [
    ...common(entry, entry.meaning),
    ...refs('im:obstructs', entry.obstructs),
    ...optional('im:state', entry.state),
    ...refs('im:resolvedBy', entry.resolvedBy),
  ],
  retired: (entry) => [
    ...common(entry, entry.meaning),
    ...optional('im:reason', entry.reason),
    ...refs('im:replacedBy', [entry.replacedBy]),
    ...refs('im:consider', entry.consider),
  ],
};

const abox = [];
const individuals = new Set();
for (const [name, items] of entries) {
  for (const entry of items) {
    const classes =
      name === 'intents' ? `im:Intent , ${entry.kind === 'quality' ? 'im:Quality' : 'im:Goal'}` : `im:${CLASSES[name]}`;
    individuals.add(iri(entry.id));
    abox.push(block(iri(entry.id), [['a', `${classes} , owl:NamedIndividual`], ...exporters[name](entry)]));
    if (name !== 'intents') continue;
    for (const item of list(entry.contributesTo)) {
      if (!isObject(item) || typeof item.intent !== 'string') continue;
      const node = iri(`${entry.id}--contributes--${item.intent}`);
      individuals.add(node);
      abox.push(
        block(node, [
          ['a', 'im:Contribution , owl:NamedIndividual'],
          ['im:target', iri(item.intent)],
          ...optional('im:status', item.status),
          ...refs('im:reliesOn', item.assumptions),
          ...refs('prov:wasDerivedFrom', item.basis),
        ]),
      );
    }
  }
}
// Unique names, so functional and cardinality violations are detectable.
if (individuals.size >= 2) {
  abox.push(`[] a owl:AllDifferent ;\n    owl:distinctMembers ( ${[...individuals].join(' ')} ) .`);
}

const header = [
  ['a', 'owl:Ontology'],
  ...optional('dcterms:title', doc.title),
  ...optional('dcterms:modified', doc.updated, date),
];
const prefixes = [
  ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
  ['rdfs', 'http://www.w3.org/2000/01/rdf-schema#'],
  ['owl', 'http://www.w3.org/2002/07/owl#'],
  ['xsd', 'http://www.w3.org/2001/XMLSchema#'],
  ['prov', 'http://www.w3.org/ns/prov#'],
  ['dcterms', 'http://purl.org/dc/terms/'],
  ['im', 'urn:intent-modeling:vocab:'],
  ['', `${modelBase}:`],
].map(([prefix, uri]) => `@prefix ${prefix}: <${uri}> .`);

const output = `${[prefixes.join('\n'), block(`<${modelBase}>`, header), ...vocabulary, ...abox].join('\n\n')}\n`;

const target = resolve(values.out ?? join(tmpdir(), `${basename(positionals[0], extname(positionals[0]))}.ttl`));
try {
  writeFileSync(target, output);
} catch (error) {
  console.error(`Cannot write ${target}: ${error.message}`);
  process.exit(1);
}
console.log(target);
