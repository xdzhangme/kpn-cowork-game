// Node test for src/generator.js — run: node scripts/test-generator.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  ARCHETYPES, matchArchetype, comparison, buildAssignment, assessPrompt, sourcesFor, generate,
  DISCLAIMER, MATCH_THRESHOLD
} from '../src/generator.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.join(here, '..', 'src', 'data', 'generator-archetypes.json');
const raw = readFileSync(jsonPath, 'utf8');

let failures = 0;
function check(ok, label, detail = '') {
  if (ok) console.log(`PASS ${label}`);
  else { failures++; console.log(`FAIL ${label}${detail ? ' — ' + detail : ''}`); }
}

function expectArchetype(task, expected, extra = {}) {
  const r = matchArchetype({ task, ...extra });
  const got = r.archetype ? r.archetype.id : null;
  const top = r.ranked.slice(0, 3).map((x) => `${x.id}:${x.score}`).join(' ');
  check(got === expected, `match "${task}" → ${expected}`, `got ${got} [${top}]`);
}

// --- structure
check(ARCHETYPES.length === 10, 'ten archetypes');
check(ARCHETYPES.map((a) => a.id).join(',') === 'brief,pack,review,reconcile,research,inbox,meeting,digest,dashboard,workspace', 'archetype order');
for (const a of ARCHETYPES) {
  check(a.examples.length >= 1 && a.examples.length <= 3, `${a.id}: 1–3 official examples`);
  check(a.steps.en.length >= 4 && a.steps.en.length <= 6 && a.steps.nl.length === a.steps.en.length, `${a.id}: 4–6 steps EN/NL`);
  check(a.checkpoints.en.length >= 1 && a.checkpoints.nl.length >= 1, `${a.id}: checkpoints EN/NL`);
  check(a.keywords.en.length > 10 && a.keywords.nl.length > 8, `${a.id}: keyword lists`);
}

// --- EN matching: two per archetype
const EN = {
  brief: [
    'Write a weekly customer signal brief from the support tickets',
    'Catch me up on the fibre migration project in a one-pager with key points'
  ],
  pack: [
    'Turn this Word analysis into a client-ready deck and an exec summary',
    'Create a tailored newsletter for the SME audience from the launch package'
  ],
  review: [
    'Check these contracts against our policy for conflicts',
    'Audit the onboarding documents for compliance with the new standard and flag risks'
  ],
  reconcile: [
    'Compare the supplier invoice export with the Excel ledger and list every difference',
    'Reconcile the two versions of the wholesale budget and explain the variances'
  ],
  research: [
    'Research three market options for SME security and recommend one',
    'Do a market scan of competitors for business fibre and write a decision memo with pros and cons'
  ],
  inbox: [
    'Clean up my inbox and draft replies to customer complaints',
    'Triage my unread emails and chase the follow-ups that have gone cold'
  ],
  meeting: [
    "Prep me for Thursday's MT meeting: agenda, open actions, recap of last time",
    'Schedule a 30-minute check-in with the network team and prepare talking points'
  ],
  digest: [
    'Every Friday send a status update to the steering group',
    'Create a weekly status report on the 5G rollout for leadership'
  ],
  dashboard: [
    'Build a dashboard showing the health of the fibre rollout',
    'Build an app to run the daily scrum for the IT operations team'
  ],
  workspace: [
    'Set up a handover folder for my successor with all project files',
    'Organise the SharePoint folder structure for the tailored solutions deliverables and share it with the team'
  ]
};
for (const [id, tasks] of Object.entries(EN)) for (const task of tasks) expectArchetype(task, id);

// --- NL matching: one per archetype
const NL = {
  brief: 'Schrijf een korte notitie met de kernpunten uit de klantsignalen van deze week',
  pack: 'Zet deze Word-analyse om naar een presentatie en een managementsamenvatting voor de doelgroep',
  review: 'Controleer deze contracten aan ons beleid en signaleer conflicten',
  reconcile: 'Vergelijk de factuurexport van de leverancier met het grootboek en noem alle verschillen',
  research: 'Doe een marktverkenning naar drie opties voor MKB-security en geef een aanbeveling',
  inbox: 'Ruim mijn inbox op en stel antwoorden op voor de klachten van klanten',
  meeting: 'Bereid me voor op het MT-overleg van donderdag: agenda, open acties en notulen van de vorige keer',
  digest: 'Stuur elke vrijdag een statusupdate naar de stuurgroep',
  dashboard: 'Bouw een dashboard met de gezondheid van de glasvezeluitrol',
  workspace: 'Zet een overdrachtsmap op voor mijn opvolger met alle projectbestanden'
};
for (const [id, task] of Object.entries(NL)) expectArchetype(task, id);

// --- no match
for (const task of ['hello', 'do stuff', '', 'please']) {
  const r = matchArchetype({ task });
  check(r.archetype === null, `no match for "${task}"`, `got ${r.archetype?.id} score ${r.score}`);
}
check(MATCH_THRESHOLD === 3, 'threshold exposed');

// --- explicit select overrides
{
  const r = matchArchetype({ task: 'Compare the supplier invoice export with the Excel ledger', archetype: 'dashboard' });
  check(r.archetype?.id === 'dashboard' && r.forced === true, 'explicit archetype select wins');
  const r2 = matchArchetype({ task: 'hello', archetype: 'brief' });
  check(r2.archetype?.id === 'brief', 'explicit select beats no-match');
}

// --- chips raise the score
{
  const base = matchArchetype({ task: 'Make an overview of the open risks' }).ranked.find((x) => x.id === 'review').score;
  const withChips = matchArchetype({ task: 'Make an overview of the open risks', inputs: ['docs'], outputs: ['excel'] }).ranked.find((x) => x.id === 'review').score;
  check(withChips === base + 2, 'input/output hint chips add +1 each', `${base} → ${withChips}`);
}

// --- assignment
const task = 'Compare the supplier invoice export with the Excel ledger and list every difference';
const input = { task, inputs: ['excel', 'files'], outputs: ['excel', 'email'], trigger: 'scheduled', rules: ['approval', 'sources', 'short'], department: 'fin', role: 'business controller', topic: 'the Q3 close' };
const m = matchArchetype(input);
const asg = buildAssignment(m.archetype, input, 'en');
for (const label of ['Goal:', 'Inputs:', 'Steps:', 'Checkpoints & approvals:', 'Final result:', 'Constraints:']) {
  check(asg.includes('\n' + label) || asg.startsWith(label), `assignment has "${label}"`);
}
check(asg.includes(task), 'assignment contains the user text verbatim');
check(asg.includes('I work in Finance Tax & Business Control as business controller.'), 'assignment intro sentence');
check(asg.includes('about the Q3 close'), 'assignment topic appended');
check(asg.includes('the Excel data in [workbook] and the files in [SharePoint or OneDrive folder]'), 'assignment inputs from chips');
check(asg.includes('an Excel workbook and an email draft for my review'), 'assignment final result from chips');
check(asg.includes('show me the list of differences. Do not send, post or schedule anything without my approval.'), 'approval rule in checkpoints, sentences punctuated');
check(asg.includes('Cite the sources you used. Keep it short. Run this [every weekday at 9:00 / every Friday / monthly]'), 'constraints: rules + schedule sentence');
check(/\n1\. .*\n2\. .*\n3\. /.test(asg), 'numbered steps');

const asgNl = buildAssignment(m.archetype, input, 'nl');
for (const label of ['Doel:', 'Bronnen:', 'Stappen:', 'Checkpoints & akkoord:', 'Eindresultaat:', 'Spelregels:']) {
  check(asgNl.includes(label), `NL assignment has "${label}"`);
}
check(asgNl.includes('Ik werk bij Finance Tax & Business Control als business controller.'), 'NL intro sentence');

const asgNull = buildAssignment(null, { task: 'do stuff' }, 'en');
check(asgNull.includes('Inputs: [list your sources]') && asgNull.includes('Constraints: [none]') && /\n4\. /.test(asgNull) && !/\n5\. /.test(asgNull), 'null-archetype assignment: placeholders + 4 generic steps');
check(asgNull.includes('Checkpoints & approvals: Approve the plan'), 'null-archetype assignment always has a checkpoint');

// --- comparison
const rows = comparison(m.archetype, input, 'en');
const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
check(rows.map((r) => r.key).join(',') === 'whatIs,bestFor,speed,how,output,trigger', 'comparison row keys incl. trigger');
check(byKey.speed.chat === 'Seconds to minutes (per step; you repeat across apps)', 'mandated Chat speed string');
check(byKey.speed.cowork === 'Minutes to hours (runs autonomously; you approve checkpoints)', 'mandated Cowork speed string');
check(byKey.whatIs.chat === 'Always-on AI for drafting, summarizing, answering questions' && byKey.whatIs.cowork === 'Agentic AI that completes multistep work across Microsoft 365', 'verbatim FAQ whatIs');
check(byKey.bestFor.chat === 'Fast, focused, single task support' && byKey.bestFor.cowork === 'End-to-end work across multiple apps', 'verbatim FAQ bestFor');
check(byKey.trigger.cowork === 'Run prompts on a schedule, so recurring tasks happen automatically.' && byKey.trigger.chat === 'You run it again yourself each time.', 'trigger row text');
check(byKey.output.chat === 'Text in the chat window; you copy it into Excel and Outlook yourself', 'output chat row uses selected apps');
check(byKey.how.cowork === m.archetype.cowork.en, 'how row uses archetype text');
check(comparison(null, { task: 'do stuff' }, 'en').length === 5, 'no trigger row on demand');
check(comparison(null, { task: 'do stuff' }, 'en').find((r) => r.key === 'how').chat === 'You need a quick draft, answer, or insight', 'null archetype falls back to FAQ use-when row');
check(comparison(null, { task: 'x y', trigger: 'event' }, 'nl').find((r) => r.key === 'trigger').cowork.startsWith('Set up event-driven tasks'), 'event trigger line verbatim (NL falls back to official EN)');
const nlRows = comparison(m.archetype, input, 'nl');
check(nlRows.find((r) => r.key === 'speed').cowork === 'Minuten tot uren (draait autonoom; jij keurt checkpoints goed)', 'NL speed string');

// --- assess prompt & sources
check(assessPrompt({ task: 'do stuff' }, 'en').includes('"do stuff"'), 'assess prompt has task');
check(assessPrompt({ task: 'do stuff' }, 'nl').startsWith('Dit wil ik'), 'assess prompt NL');
const src = sourcesFor(m.archetype, input);
check(src[0].key === 'faq' && src[1].key === 'overview' && src.some((s) => s.key === 'blog0616') && src.some((s) => s.key === 'plugins'), 'sources: FAQ, overview, archetype examples');
check(src.every((s) => /^https:\/\/(learn\.microsoft\.com|www\.microsoft\.com|adoption\.microsoft\.com)\//.test(s.url)), 'sources: official Microsoft domains only');
check(sourcesFor(null, { task: 'x' }).length === 2, 'null sources = FAQ + overview');
check(typeof DISCLAIMER.en === 'string' && typeof DISCLAIMER.nl === 'string', 'disclaimer EN/NL');
check(typeof generate(input, 'nl').assignment === 'string', 'generate() convenience wrapper');

// --- forbidden vocabulary (JSON + generated text in both languages)
const FORBIDDEN = /credit|€|\$|price|light|medium|heavy|hours saved|minutes saved/i;
const ALLOWED_HOURS = [
  'Minutes to hours (runs autonomously; you approve checkpoints)',
  'Minutes to hours (autonomous execution)'
];
function scrub(text) {
  let s = text;
  for (const a of ALLOWED_HOURS) s = s.split(a).join('');
  return s;
}
check(!FORBIDDEN.test(raw), 'JSON has no credit/price/tier vocabulary', raw.match(FORBIDDEN)?.[0]);
check(!/hours/i.test(scrub(raw)), 'JSON: "hours" only inside the mandated/verbatim speed strings');
const allTasks = [...Object.values(EN).flat(), ...Object.values(NL), 'hello', 'do stuff'];
let generated = '';
for (const t of allTasks) for (const lang of ['en', 'nl']) for (const trigger of ['ondemand', 'scheduled', 'event']) {
  const g = generate({ task: t, trigger, inputs: ['emails', 'excel'], outputs: ['word', 'app'], rules: ['approval', 'assumptions', 'sources', 'short'], department: 'con', role: 'adviser', topic: 'KPN' }, lang);
  generated += g.assignment + '\n' + g.assessPrompt + '\n' + g.comparison.map((r) => `${r.label}|${r.chat}|${r.cowork}`).join('\n') + '\n' + g.disclaimer + '\n';
}
check(!FORBIDDEN.test(generated), 'generated text has no forbidden vocabulary', generated.match(FORBIDDEN)?.[0]);
check(!/hours/i.test(scrub(generated)), 'generated text: "hours" only in speed strings');

console.log(`\nJSON size: ${Buffer.byteLength(raw, 'utf8')} bytes; ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
