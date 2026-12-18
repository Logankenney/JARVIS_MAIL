// Jarvis Mail · Postman, the reply suggester.
//
// Postman learns how the owner writes from the owner's own sent mail, on the device, and suggests replies in
// that voice: the greeting and sign-off they use, how long they write, how formal they are, the phrases they
// repeat, and the direction they usually take (say yes, ask a question, push back, move to a call).
// It only drafts. The owner edits and sends; Postman never sends anything (Mee rule: no approvals).
// It never drafts a reply to a message in quarantine or locked out.

const GREETINGS = ['hi', 'hey', 'hello', 'good morning', 'good afternoon', 'dear', 'morning', 'yo', 'thanks'];
const SIGNOFFS = ['thanks', 'thank you', 'best', 'cheers', 'regards', 'best regards', 'kind regards', 'talk soon', 'sincerely', 'appreciate it', '- '];
const CONTRACTIONS = /\b(i'm|i'll|i've|i'd|you're|we're|we'll|it's|that's|don't|can't|won't|isn't|didn't|let's|there's)\b/gi;

const words = (s) => String(s || '').toLowerCase().match(/[a-z']+/g) || [];
const sentences = (s) => String(s || '').split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(Boolean);
const top = (map, n) => Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
const inc = (map, k) => { map[k] = (map[k] || 0) + 1; };

export function learn(sent = []) {
  const greet = {}, sign = {}, phrases = {};
  let sentenceCount = 0, wordCount = 0, contractions = 0, exclaim = 0, questions = 0, lowerStarts = 0, bodies = 0, emojis = 0;
  const direction = { agree: 0, ask: 0, decline: 0, call: 0, delegate: 0 };

  for (const m of sent) {
    const lines = String(m.text || '').split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    bodies++;
    const first = lines[0].toLowerCase();
    const g = GREETINGS.find(x => first.startsWith(x));
    if (g) inc(greet, g);
    const tail = lines.slice(-3).map(l => l.toLowerCase().replace(/[,.!]+$/, ''));
    const s = SIGNOFFS.find(x => tail.some(t => t === x || t.startsWith(x)));
    if (s) inc(sign, s);

    const body = lines.filter((_, i) => !(i === 0 && g)).join(' ');
    const ss = sentences(body);
    sentenceCount += ss.length;
    for (const x of ss) {
      const w = words(x);
      wordCount += w.length;
      if (/^[a-z]/.test(x)) lowerStarts++;
      for (let i = 0; i + 2 < w.length; i++) inc(phrases, `${w[i]} ${w[i + 1]} ${w[i + 2]}`);
    }
    contractions += (body.match(CONTRACTIONS) || []).length;
    exclaim += (body.match(/!/g) || []).length;
    questions += (body.match(/\?/g) || []).length;
    emojis += (body.match(/\p{Extended_Pictographic}/gu) || []).length;

    const t = body.toLowerCase();
    if (/\b(sounds good|works for me|yes|approved|go ahead|let's do it|perfect)\b/.test(t)) direction.agree++;
    if (/\?/.test(t)) direction.ask++;
    if (/\b(can't|cannot|not able|no thanks|pass on|won't work|not right now)\b/.test(t)) direction.decline++;
    if (/\b(call|meet|zoom|teams|chat live|hop on)\b/.test(t)) direction.call++;
    if (/\b(cc'?ing|looping in|forwarding to|send it to|handle this)\b/.test(t)) direction.delegate++;
  }

  const avgSentenceWords = sentenceCount ? wordCount / sentenceCount : 12;
  const repeated = Object.fromEntries(Object.entries(phrases).filter(([, c]) => c >= 2));
  return {
    samples: bodies,
    greeting: top(greet, 1)[0] || 'hi',
    signoff: top(sign, 1)[0] || 'thanks',
    avgSentenceWords: Math.round(avgSentenceWords * 10) / 10,
    sentencesPerMessage: bodies ? Math.max(1, Math.round(sentenceCount / bodies)) : 3,
    casual: bodies ? (contractions / bodies > 1 || lowerStarts / Math.max(1, sentenceCount) > 0.3) : true,
    exclaims: bodies ? exclaim / bodies >= 0.5 : false,
    emoji: emojis > 0,
    phrases: top(repeated, 8),
    direction: top(direction, 5).filter(k => direction[k] > 0),
    learnedAt: new Date().toISOString()
  };
}

function firstName(from = {}) {
  const n = String(from.name || '').trim().split(/\s+/)[0];
  if (n && !n.includes('@')) return n.replace(/[^\p{L}'-]/gu, '');
  return '';
}

function readAsk(msg) {
  const t = `${msg.subject || ''} ${msg.text || ''}`.toLowerCase();
  return {
    meeting: /\b(meet|call|time|schedule|available|calendar|zoom|teams)\b/.test(t),
    document: /\b(attached|document|file|draft|review|proposal|contract|report)\b/.test(t),
    question: /\?/.test(t),
    deadline: (t.match(/\b(by|before|due)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|eod|end of day|\d{1,2}\/\d{1,2})/) || [])[0] || ''
  };
}

function compose(profile, name, lines) {
  const cap = (s) => profile.casual && profile.greeting === 'hey' ? s : s.charAt(0).toUpperCase() + s.slice(1);
  const greet = name ? `${cap(profile.greeting)} ${name},` : `${cap(profile.greeting)},`;
  const end = profile.exclaims ? '!' : '.';
  // Short writers get fewer sentences.
  const keep = Math.max(1, Math.min(lines.length, profile.sentencesPerMessage));
  const body = lines.slice(0, keep).map((l, i) => (i === keep - 1 ? l.replace(/\.$/, end) : l)).join(' ');
  const sign = profile.signoff === '- ' ? '-' : cap(profile.signoff) + ',';
  return `${greet}\n\n${body}\n\n${sign}`;
}

export function suggest(msg, profile) {
  if (msg.folder && msg.folder !== 'inbox') {
    return { blocked: true, reason: 'Postman does not draft replies to messages in quarantine or locked out.', drafts: [] };
  }
  const p = profile || learn([]);
  const c = (casual, formal) => (p.casual ? casual : formal);
  const name = firstName(msg.from);
  const ask = readAsk(msg);
  const drafts = [];

  const yes = [];
  if (ask.meeting) yes.push(c("That works for me, send over a couple of times and I'll lock one in.", 'That works for me. Please send a few times that suit you and I will confirm one.'));
  else if (ask.document) yes.push(c("Got it, I'll take a look and get back to you.", 'Thank you, I will review it and come back to you.'));
  else yes.push(c("Sounds good, I'm on it.", 'Thank you, that sounds good. I will take care of it.'));
  if (ask.deadline) yes.push(c(`I'll have it to you ${ask.deadline}.`, `I will have it to you ${ask.deadline}.`));
  drafts.push({ intent: 'agree', label: 'Say yes', text: compose(p, name, yes) });

  const more = [c('Quick question before I move on this:', 'Before I proceed, one question:'), ask.document ? c('what do you need from me on it, and by when?', 'what do you need from me on it, and by when?') : c("what's the main outcome you're after here?", 'what is the main outcome you are looking for?')];
  drafts.push({ intent: 'ask', label: 'Ask a question', text: compose(p, name, [more.join(' ')]) });

  const later = [c("I can't get to this right now.", 'I am not able to take this on right now.'), c("Can we pick it up next week?", 'Could we revisit it next week?')];
  if (p.direction[0] === 'call') later[1] = c('Can we jump on a quick call instead?', 'Could we discuss it on a short call instead?');
  drafts.push({ intent: 'later', label: p.direction[0] === 'call' ? 'Move to a call' : 'Not now', text: compose(p, name, later) });

  // Put the owner's usual direction first.
  const order = { agree: 0, ask: 1, decline: 2, call: 2 };
  const lead = p.direction[0];
  if (lead && lead in order) drafts.sort((a, b) => (a.intent === (lead === 'decline' || lead === 'call' ? 'later' : lead) ? -1 : 0) - (b.intent === (lead === 'decline' || lead === 'call' ? 'later' : lead) ? -1 : 0));

  return { blocked: false, basis: { greeting: p.greeting, signoff: p.signoff, casual: p.casual, samples: p.samples, direction: p.direction }, drafts };
}
