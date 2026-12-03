// Pure rule engine for the "Cowork task generator": matches a free-text task
// (+ chips) to one of ten archetypes, builds a Copilot Chat vs Cowork comparison
// grounded in official Microsoft wording, and drafts a Cowork assignment.
// No DOM, no network, no AI. Works in Vite and plain Node.
import data from './data/generator-archetypes.json' with { type: 'json' };

export const ARCHETYPES = data.archetypes;
export const SOURCES = data.sources;
export const TRIGGERS = data.triggers;
export const RULES = data.rules;
export const INPUTS = data.inputs;
export const OUTPUTS = data.outputs;
export const DEPARTMENTS = data.departments;
export const GENERAL = data.general;

export const KEYWORD_SCORE = 3;
export const HINT_SCORE = 1;
export const MATCH_THRESHOLD = KEYWORD_SCORE; // below this: no archetype
export const MIN_WORDS = 2;                   // fewer words: no archetype
export const TIE_MIN_WORDS = 4;               // tie at the top + fewer words: too generic
export const PREFIX_MIN_LENGTH = 4;           // keywords this long also match as word prefixes

export const DISCLAIMER = {
  en: 'Comparison generated locally from official Microsoft descriptions; not a Microsoft estimate.',
  nl: 'Vergelijking lokaal gegenereerd op basis van officiële Microsoft-beschrijvingen; geen schatting van Microsoft.'
};

const SPEED = GENERAL.speedCard;

function t(obj, lang) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  if (Array.isArray(obj)) return obj;
  const v = obj[lang] ?? obj.en;
  if (v == null || (Array.isArray(v) && v.length === 0)) return obj.en ?? '';
  return v;
}

function list(obj, lang) {
  const v = t(obj, lang);
  return Array.isArray(v) ? v : [];
}

function normalise(text) {
  return ' ' + String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim() + ' ';
}

function wordCount(text) {
  const n = normalise(text).trim();
  return n ? n.split(' ').length : 0;
}

function keywordHit(norm, keyword) {
  const kw = normalise(keyword).trim();
  if (!kw) return false;
  if (norm.includes(' ' + kw + ' ')) return true;
  return kw.length >= PREFIX_MIN_LENGTH && norm.includes(' ' + kw);
}

function joinList(items, lang) {
  const arr = items.filter(Boolean);
  if (arr.length <= 1) return arr.join('');
  const and = lang === 'nl' ? ' en ' : ' and ';
  return arr.slice(0, -1).join(', ') + and + arr[arr.length - 1];
}

function sentence(text) {
  const s = String(text || '').trim();
  return s && !/[.!?]$/.test(s) ? s + '.' : s;
}

function fillTopic(text, topic, lang) {
  if (!topic) return text;
  return text.replace(/\[topic\]/g, topic).replace(/\[onderwerp\]/g, topic);
}

export function findArchetype(id) {
  return ARCHETYPES.find((a) => a.id === id) || null;
}

export function scoreArchetype(archetype, input) {
  const norm = normalise(input?.task);
  const inputs = new Set(input?.inputs || []);
  const outputs = new Set(input?.outputs || []);
  let score = 0;
  const hits = [];
  const seen = new Set();
  for (const lang of ['en', 'nl']) {
    for (const kw of archetype.keywords?.[lang] || []) {
      if (seen.has(kw)) continue;
      if (keywordHit(norm, kw)) {
        seen.add(kw);
        score += KEYWORD_SCORE;
        hits.push(kw);
      }
    }
  }
  for (const id of archetype.inputHints || []) if (inputs.has(id)) score += HINT_SCORE;
  for (const id of archetype.outputHints || []) if (outputs.has(id)) score += HINT_SCORE;
  return { score, hits };
}

export function matchArchetype(input, lang = 'en') {
  const task = input?.task || '';
  const ranked = ARCHETYPES.map((a, index) => {
    const { score, hits } = scoreArchetype(a, input);
    return { id: a.id, score, hits, index };
  }).sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ id, score, hits }) => ({ id, score, hits }));

  const forced = findArchetype(input?.archetype);
  if (forced) {
    const own = ranked.find((r) => r.id === forced.id);
    return { archetype: forced, score: own ? own.score : 0, ranked, forced: true, lang };
  }

  const best = ranked[0];
  const second = ranked[1];
  const words = wordCount(task);
  let archetype = null;
  if (best && best.score >= MATCH_THRESHOLD && words >= MIN_WORDS) {
    const tie = second && second.score === best.score;
    if (!(tie && words < TIE_MIN_WORDS)) archetype = findArchetype(best.id);
  }
  return { archetype, score: best ? best.score : 0, ranked, forced: false, lang };
}

function faqRow(key) {
  return GENERAL.faqRows.find((r) => r.key === key);
}

function faqSide(row, side, lang) {
  if (lang === 'nl') {
    const nl = side === 'chat' ? row.chatNl : row.coworkNl;
    if (nl) return nl;
  }
  return row[side];
}

function outputPhrases(archetype, input, lang) {
  const chips = (input?.outputs || []).map((id) => OUTPUTS[id]).filter(Boolean);
  if (chips.length) return chips.map((c) => t(c.phrase, lang));
  if (archetype) return list(archetype.typicalOutputs, lang);
  return list(GENERAL.nullTypicalOutputs, lang);
}

function outputApps(input) {
  const apps = (input?.outputs || []).map((id) => OUTPUTS[id]?.app).filter(Boolean);
  return [...new Set(apps)];
}

export function comparison(archetype, input, lang = 'en') {
  const rows = [];
  const whatIs = faqRow('whatIs');
  const bestFor = faqRow('bestFor');
  const useWhen = faqRow('useWhen');

  rows.push({ key: 'whatIs', label: t(whatIs.label, lang), chat: faqSide(whatIs, 'chat', lang), cowork: faqSide(whatIs, 'cowork', lang) });
  rows.push({ key: 'bestFor', label: t(bestFor.label, lang), chat: faqSide(bestFor, 'chat', lang), cowork: faqSide(bestFor, 'cowork', lang) });
  rows.push({ key: 'speed', label: t(faqRow('speed').label, lang), chat: t(SPEED.chat, lang), cowork: t(SPEED.cowork, lang) });

  rows.push({
    key: 'how',
    label: t(GENERAL.labels.how, lang),
    chat: archetype ? t(archetype.chat, lang) : faqSide(useWhen, 'chat', lang),
    cowork: archetype ? t(archetype.cowork, lang) : faqSide(useWhen, 'cowork', lang)
  });

  const apps = outputApps(input);
  const chatOutput = t(GENERAL.outputChat, lang).replace('[app]', apps.length ? joinList(apps, lang) : '[app]');
  rows.push({
    key: 'output',
    label: t(GENERAL.labels.output, lang),
    chat: chatOutput,
    cowork: joinList(outputPhrases(archetype, input, lang), lang)
  });

  const trigger = input?.trigger;
  if (trigger && trigger !== 'ondemand' && TRIGGERS[trigger]?.line) {
    rows.push({
      key: 'trigger',
      label: t(GENERAL.labels.trigger, lang),
      chat: t(GENERAL.triggerChat, lang),
      cowork: t(TRIGGERS[trigger].line, lang)
    });
  }
  return rows;
}

function departmentLabel(id, lang) {
  if (!id || id === 'general') return '';
  const d = DEPARTMENTS.find((x) => x.id === id);
  return d ? t(d.label, lang) : String(id);
}

function goalLine(input, lang) {
  const dept = departmentLabel(input?.department, lang);
  const role = (input?.role || '').trim();
  const topic = (input?.topic || '').trim();
  const parts = [];
  const intro = GENERAL.intro;
  if (dept && role) parts.push(t(intro.both, lang).replace('{department}', dept).replace('{role}', role));
  else if (dept) parts.push(t(intro.department, lang).replace('{department}', dept));
  else if (role) parts.push(t(intro.role, lang).replace('{role}', role));

  let task = (input?.task || '').trim();
  if (topic) {
    const about = t(intro.about, lang).replace('{topic}', topic);
    task = task ? task.replace(/[.!?]+$/, '') + ' ' + about : about;
  }
  if (task && !/[.!?]$/.test(task)) task += '.';
  if (task) parts.push(task);
  return parts.join(' ');
}

export function buildAssignment(archetype, input, lang = 'en') {
  const L = GENERAL.assignmentLabels;
  const topic = (input?.topic || '').trim();
  const lines = [];

  lines.push(`${t(L.goal, lang)}: ${goalLine(input, lang)}`.trimEnd());

  const inputPhrases = (input?.inputs || []).map((id) => INPUTS[id]).filter(Boolean).map((c) => t(c.phrase, lang));
  lines.push(`${t(L.inputs, lang)}: ${inputPhrases.length ? joinList(inputPhrases, lang) : t(GENERAL.inputsPlaceholder, lang)}`);

  const steps = list(archetype ? archetype.steps : GENERAL.nullSteps, lang).map((s) => fillTopic(s, topic, lang));
  lines.push(`${t(L.steps, lang)}:`);
  steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));

  const checkpoints = list(archetype ? archetype.checkpoints : GENERAL.nullCheckpoints, lang).map((s) => fillTopic(s, topic, lang));
  const rules = new Set(input?.rules || []);
  if (rules.has('approval')) checkpoints.push(t(RULES.approval.sentence, lang));
  if (!checkpoints.length) checkpoints.push(...list(GENERAL.nullCheckpoints, lang));
  lines.push(`${t(L.checkpoints, lang)}: ${checkpoints.map(sentence).join(' ')}`);

  lines.push(`${t(L.result, lang)}: ${joinList(outputPhrases(archetype, input, lang), lang)}`);

  const constraints = [];
  for (const id of Object.keys(RULES)) {
    if (id !== 'approval' && rules.has(id)) constraints.push(t(RULES[id].sentence, lang));
  }
  const trig = TRIGGERS[input?.trigger];
  if (trig && input.trigger !== 'ondemand') {
    const sentence = t(trig.assignmentSentence, lang);
    if (sentence) constraints.push(sentence);
  }
  lines.push(`${t(L.constraints, lang)}: ${constraints.length ? constraints.map(sentence).join(' ') : t(GENERAL.none, lang)}`);

  return lines.join('\n');
}

export function assessPrompt(input, lang = 'en') {
  const task = (input?.task || '').trim() || '[task]';
  return t(GENERAL.assessPrompt, lang).replace('{task}', task);
}

export function sourcesFor(archetype, input) {
  const keys = ['faq', 'overview'];
  for (const ex of archetype?.examples || []) keys.push(ex.source);
  const trig = TRIGGERS[input?.trigger];
  if (trig && input.trigger !== 'ondemand' && trig.source) keys.push(trig.source);
  const out = [];
  for (const key of keys) {
    const s = SOURCES[key];
    if (s && !out.some((o) => o.key === key)) out.push({ key, title: s.title, url: s.url });
  }
  return out;
}

export function generate(input, lang = 'en') {
  const match = matchArchetype(input, lang);
  const archetype = match.archetype;
  return {
    match,
    archetype,
    comparison: comparison(archetype, input, lang),
    assignment: buildAssignment(archetype, input, lang),
    assessPrompt: assessPrompt(input, lang),
    sources: sourcesFor(archetype, input),
    disclaimer: DISCLAIMER[lang] || DISCLAIMER.en
  };
}
