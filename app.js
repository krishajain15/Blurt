const $ = s => document.querySelector(s);
const esc = t => t.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// Fictional tools and policies. Tavily results will replace these.
const TOOLS = [
  {name:'Company Assistant', ok:true, training:'Does not train on company data', keeps:'30 days'},
  {name:'QuickDraft', ok:false, training:'Trains on inputs unless you opt out', keeps:'Up to 1 year'},
  {name:'FreeBot', ok:false, training:'Policy unclear', keeps:'Policy unclear'}
];

// [type, level, pattern, placeholder, next move]
const RULES = [
  ['API key','high',/\b(?:sk-|tvly-|AKIA)[A-Za-z0-9_-]{8,}/g,'[API_KEY]','Rotate the key now'],
  ['Password','high',/(?<=\b(?:password|pwd)\s*(?:is\s|:|=)\s*)(?!\[PASSWORD\])[^\s,;]*[^\s,;.]/gi,'[PASSWORD]','Reset the password'],
  ['Card number','high',/\b(?:\d[ -]?){12,15}\d\b/g,'[CARD]','Tell the data protection lead'],
  ['Email','low',/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[EMAIL]','Remind the team to mask customer details'],
  ['Phone number','low',/(?:\+91[ -]?)?\b[6-9]\d{9}\b/g,'[PHONE]','Remind the team to mask customer details'],
  ['Unreleased project','low',/\bProject (?:Falcon|Nightjar)\b/gi,'[PROJECT]','Check with the project owner']
];

const DEMOS = [
  'Why does login fail? The password is Tiger#42 and our key is sk-demo1234567890abcd.',
  'Write a reply to priya@acme.test (9876543210) about the Project Falcon delay.',
  'Suggest three titles for a talk about teamwork.'
];

// Made-up starting findings
let findings = [
  {team:'Sales', tool:'QuickDraft', types:['Email'], level:'Medium', action:'Sent anyway', why:'Better at writing', move:RULES[3][4]},
  {team:'Engineering', tool:'FreeBot', types:['API key'], level:'Critical', action:'Sent anyway', why:'Better at code', move:RULES[0][4]},
  {team:'Support', tool:'Company Assistant', types:['Phone number'], level:'Low', action:'Hushed', why:'Not said', move:'No action needed'}
];
let before = null; // {text, hits} after Hush it

const prompt = $('#prompt'), mirror = $('#mirror'), tool = () => TOOLS[$('#tool').value];

function detect(text) {
  const hits = [];
  RULES.forEach(([type, level, re, mask, move]) => {
    for (const m of text.matchAll(re)) hits.push({type, level, mask, move, start:m.index, end:m.index + m[0].length});
  });
  return hits.sort((a, b) => a.start - b.start).filter((h, i, all) => !all.slice(0, i).some(p => p.end > h.start));
}

function replace(text, hits, wrap) {
  let out = '', last = 0;
  for (const h of hits) {
    out += esc(text.slice(last, h.start)) + wrap(h, text.slice(h.start, h.end));
    last = h.end;
  }
  return out + esc(text.slice(last));
}

const hushed = (text, hits) => {
  let out = text;
  [...hits].reverse().forEach(h => out = out.slice(0, h.start) + h.mask + out.slice(h.end));
  return out;
};

function finding(action) {
  const left = detect(prompt.value), all = before ? before.hits : left;
  const high = left.some(h => h.level === 'high'), sent = action === 'Sent anyway';
  const level = !sent || !left.length ? 'Low' : high && !tool().ok ? 'Critical' : high || !tool().ok ? 'Medium' : 'Low';
  return {team:'Engineering', tool:tool().name, types:[...new Set(all.map(h => h.type))], level,
    action:before && sent ? (left.length ? 'Partly hushed, then sent' : 'Hushed, then sent') : action,
    why:$('#why').value,
    move:sent && left.length ? (left.find(h => h.level === 'high') || left[0]).move : 'No action needed'};
}

function update() {
  const text = prompt.value, hits = detect(text), t = tool();
  mirror.innerHTML = replace(text, hits, (h, s) => `<u class="${h.level}" data-why="${h.type}: ${h.level === 'high' ? 'serious risk' : 'lesser risk'}">${esc(s)}</u>`) + '\n';
  mirror.scrollTop = prompt.scrollTop;
  const high = hits.some(h => h.level === 'high');
  $('#signal').textContent = !text ? 'Waiting' : high && !t.ok ? 'Stop' : high || (hits.length && !t.ok) ? 'Hush First' : 'Looks Clear';
  const found = [...new Set(hits.map(h => h.type))];
  $('#reasons').innerHTML = [found.length ? 'Found: ' + found.join(', ') : 'No known patterns found. That doesn’t prove it’s safe.', `${t.name}: ${t.training}`].map(r => `<li>${r}</li>`).join('');
  $('#spot').textContent = t.ok ? 'This is the approved tool.' : 'Safer Spot: Company Assistant';
  $('#hush').disabled = !hits.length;
  $('#copy').disabled = $('#send').disabled = !text;
  $('#versus').innerHTML = before ? `<h3>Blurt vs Hushed</h3><pre>${replace(before.text, before.hits, (h, s) => `<u class="${h.level}">${esc(s)}</u>`)}</pre><pre>${esc(text)}</pre><h3>Zip & Ship</h3><p><small>Sample until Nebius is connected</small></p><pre>Please help with this. Private details are replaced by placeholders.\n\n${esc(text)}</pre>` : '';
  const f = finding('Not sent yet');
  if (hits.length) f.level = 'Decided when you act';
  $('#blurted').textContent = text ? `Team: ${f.team}\nTool: ${f.tool}\nData types: ${f.types.join(', ') || 'none'}\nSeverity: ${f.level}\nReason: ${f.why}` : 'Nothing yet';
}

function record(action) {
  const f = finding(action);
  if (f.types.length) findings.push(f);
  radar();
}

function radar() {
  const order = ['Critical', 'Medium', 'Low'];
  $('#pulse').innerHTML = order.map(l => `<div class="panel"><div class="big">${findings.filter(f => f.level === l).length}</div>${l}</div>`).join('');
  const list = findings.filter(f => ['All', f.level].includes($('#filter').value)).sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
  $('#queue').innerHTML = list.map(f => `<button class="row ${f.level}" data-i="${findings.indexOf(f)}"><b>${f.level}</b>: ${f.types.join(', ')} to ${f.tool}</button>`).join('') || '<p>No findings at this level.</p>';
  const demand = {};
  findings.filter(f => f.tool !== 'Company Assistant').forEach(f => (demand[f.tool] ||= []).push(f.why));
  $('#demand').innerHTML = Object.entries(demand).map(([name, why]) => `<p><b>${name}</b>: ${why.length} findings. ${[...new Set(why)].join(', ')}</p>`).join('');
}

function route() {
  const id = location.hash.slice(1) || 'home';
  document.querySelectorAll('main').forEach(m => m.classList.toggle('on', m.id === id));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + id));
  scrollTo(0, 0);
}

$('#tool').innerHTML = TOOLS.map((t, i) => `<option value="${i}">${t.name}${t.ok ? ' (approved)' : ''}</option>`).join('');
$('#passports').innerHTML = TOOLS.map(t => `<div class="panel"><h3>${t.name}</h3><p><b>Data Policy</b><br>Training: ${t.training}<br>Retention: ${t.keeps}</p><p><b>Sources</b><br>Sample data, no live source yet</p><p><b>Last Checked</b><br>Not checked yet</p></div>`).join('');

prompt.oninput = () => { before = null; $('#status').textContent = ''; update(); };
prompt.onscroll = () => mirror.scrollTop = prompt.scrollTop;
const RISKS = {
  'API key':'Anyone with this key could use your account or services.',
  'Password':'Someone could sign in as you or your system.',
  'Card number':'This could lead to payment fraud.',
  'Email':'This identifies a person and may break privacy rules.',
  'Phone number':'This is personal contact data.',
  'Unreleased project':'Unannounced work could leak early.'
};
const tip = $('#tip');
let timer;
const closeSoon = () => { clearTimeout(timer); timer = setTimeout(() => tip.hidden = true, 300); };

function hushOne(hit) {
  if (!before) before = {text:prompt.value, hits:detect(prompt.value)};
  prompt.value = hushed(prompt.value, [hit]);
  tip.hidden = true;
  update();
}

function showTip(e) {
  const marks = [...mirror.querySelectorAll('u')];
  let rect;
  const i = marks.findIndex(u => rect = [...u.getClientRects()].find(r =>
    e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom));
  if (i < 0) return closeSoon();
  clearTimeout(timer);
  const hit = detect(prompt.value)[i];
  tip.innerHTML = `<b>${hit.type}</b> (${hit.level === 'high' ? 'serious' : 'lesser'} risk)<p>${RISKS[hit.type]}</p><button class="btn">Hush it</button>`;
  tip.querySelector('button').onclick = () => hushOne(hit);
  tip.hidden = false;
  tip.style.left = Math.max(8, Math.min(rect.left, innerWidth - 290)) + 'px';
  tip.style.top = rect.bottom + 4 + 'px';
}

prompt.onmousemove = prompt.onclick = showTip;
prompt.onmouseleave = closeSoon;
tip.onmouseenter = () => clearTimeout(timer);
tip.onmouseleave = closeSoon;
addEventListener('scroll', () => tip.hidden = true);
$('#tool').onchange = $('#why').onchange = update;
document.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => { prompt.value = DEMOS[b.dataset.demo]; prompt.oninput(); });
$('#hush').onclick = () => {
  const hits = detect(prompt.value);
  before ||= {text:prompt.value, hits};
  prompt.value = hushed(prompt.value, hits);
  update();
};
$('#copy').onclick = async () => {
  const safe = hushed(prompt.value, detect(prompt.value));
  try {
    await navigator.clipboard.writeText(safe);
    $('#status').textContent = 'Copied Hushed.';
    record('Hushed');
  } catch { $('#status').textContent = 'Copy failed. Press Hush it, then copy from the box.'; }
};
$('#send').onclick = () => { record('Sent anyway'); $('#status').textContent = 'Choice recorded. Nothing was actually sent.'; };
$('#filter').onchange = radar;
$('#queue').onclick = e => {
  const row = e.target.closest('.row');
  if (!row) return;
  const f = findings[row.dataset.i];
  $('#move').innerHTML = `<h3>Next Move</h3><p><b>${f.move}</b></p><p>Team: ${f.team}<br>Tool: ${f.tool}<br>Employee: ${f.action}<br>Reason: ${f.why}</p>`;
};
onhashchange = route;
route(); update(); radar();
