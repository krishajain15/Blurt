// Saves findings to the server and keeps Blurt Radar up to date. Load this last.
(() => {
  $('#why').parentElement.insertAdjacentHTML('afterend',
    '<label>Your Team <select id="team"><option>Engineering</option><option>Sales</option><option>Support</option><option>Marketing</option></select></label>');

  let last = '', current = null;

  async function send(url, method, body) {
    const response = await fetch(url, {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
    if (!response.ok) throw new Error('Server said ' + response.status);
  }

  async function sync() {
    try {
      const response = await fetch('/api/findings', {cache:'no-store'});
      if (!response.ok) return;
      const text = await response.text();
      if (text === last) return;
      last = text;
      const known = new Map(findings.map(f => [f.id, f]));
      findings = JSON.parse(text).map(f => Object.assign(known.get(f.id) || {}, f));
      radar();
    } catch { /* server is off; try again next time */ }
  }

  const baseRecord = record;
  record = async action => {
    const count = findings.length;
    baseRecord(action);
    if (findings.length === count) return;
    const {team, ...finding} = findings[findings.length - 1];
    try {
      await send('/api/findings', 'POST', {...finding, team:$('#team').value});
      await sync();
    } catch (error) {
      $('#status').textContent = 'Not saved. ' + error.message;
    }
  };

  $('#queue').addEventListener('click', e => {
    const row = e.target.closest('.row');
    if (row) current = findings[row.dataset.i];
  });
  $('#move').addEventListener('change', async e => {
    if (!current?.id) return;
    try { await send('/api/findings/' + current.id, 'PATCH', {status:e.target.value}); last = ''; } catch { }
  });

  findings = [];   // drop the made-up starting rows
  radar();
  sync();
  setInterval(sync, 3000);
})();

// Shared Blurt Rules
(() => {
  const loaded = new Set();
  async function loadRules() {
    try {
      const response = await fetch('/api/findings/rules', {cache:'no-store'});
      if (!response.ok) return;
      const fresh = (await response.json()).filter(w => !loaded.has(w));
      fresh.forEach(word => {
        loaded.add(word);
        const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        RULES.push(['Company secret','low',new RegExp(safe, 'gi'),'[PRIVATE]','Check with the project owner']);
      });
      if (fresh.length) update();
    } catch { }
  }
  $('#add').onclick = async () => {
    const word = $('#word').value.trim();
    if (word.length < 3) return $('#added').textContent = 'Use at least 3 characters.';
    try {
      const response = await fetch('/api/findings/rules', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({word})});
      if (!response.ok) throw new Error();
      await loadRules();
      $('#added').textContent = `Rule saved. Blurt Check now flags “${word}”.`;
      $('#word').value = '';
    } catch { $('#added').textContent = 'Could not save the rule. Is the server running?'; }
  };
  loadRules();
  setInterval(loadRules, 3000);
})();

// Resolved findings: green and at the bottom
(() => {
  document.head.insertAdjacentHTML('beforeend', `<style>
    #queue .row.done { border-color:#5fd38a; border-left-color:#5fd38a; background:#12261a; }
    #queue .row.done b, #queue .row.done em { color:#5fd38a; }
  </style>`);
  const baseRadar = radar;
  radar = () => {
    baseRadar();
    document.querySelectorAll('#queue .row').forEach(row => {
      if (findings[row.dataset.i].status === 'Resolved') { row.classList.add('done'); $('#queue').append(row); }
    });
  };
  radar();
})();

// Front-end flair: marker, scramble, ticker, journey line, flip cards, grain, cursor
(() => {
  const home = $('#home');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.head.insertAdjacentHTML('beforeend', `<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap" rel="stylesheet"><style>
    body::after { content:""; position:fixed; inset:0; z-index:30; pointer-events:none; opacity:.08;
      background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.8' numOctaves='3'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"); }
    .marked { position:relative; white-space:nowrap; }
    .marked svg { position:absolute; left:-8%; top:-25%; width:116%; height:150%; fill:none; stroke:var(--red); stroke-width:3; overflow:visible; }
    .marked path { stroke-dasharray:100; stroke-dashoffset:100; animation:draw 1s 2.4s forwards; }
    .marked em { position:absolute; right:-10px; top:-48px; color:var(--red); font:700 34px Caveat, cursive; transform:rotate(-12deg); opacity:0; animation:show .4s 3.2s forwards; }
    @keyframes draw { to { stroke-dashoffset:0; } }
    @keyframes show { to { opacity:1; } }
    .ticker { overflow:hidden; white-space:nowrap; background:var(--butter); color:#16150c; transform:rotate(-1.5deg); margin:30px 0; padding:12px 0; font:700 26px "Barlow Condensed", sans-serif; }
    .ticker div { display:inline-block; animation:slide 22s linear infinite; }
    @keyframes slide { to { transform:translateX(-50%); } }
    .journey { position:relative; max-width:520px; margin:90px auto; padding-left:54px; }
    .journey .rail, .journey .fill { position:absolute; left:14px; top:0; width:4px; height:100%; background:var(--line); border-radius:4px; }
    .journey .fill { background:var(--butter); height:0; box-shadow:0 0 16px var(--butter); }
    .stop { position:relative; padding:34px 0; opacity:.35; transition:opacity .3s, transform .3s; }
    .stop::before { content:""; position:absolute; left:-48px; top:44px; width:16px; height:16px; border-radius:50%; background:var(--bg); border:3px solid var(--butter); }
    .stop.lit { opacity:1; transform:translateX(8px); }
    .stop b { display:block; font:700 40px/1 "Barlow Condensed", sans-serif; color:var(--butter); }
    .flip { perspective:1000px; }
    .flip .inner { display:grid; transform-style:preserve-3d; transition:transform .7s; }
    .flip.turned .inner { transform:rotateY(180deg); }
    .flip .panel { grid-area:1/1; backface-visibility:hidden; -webkit-backface-visibility:hidden; backdrop-filter:none; min-height:300px; overflow-wrap:anywhere; }
    .flip .back { transform:rotateY(180deg); }
    .stamp { display:inline-block; margin:18px 0 26px; padding:6px 16px; border:3px solid var(--red); border-radius:8px; color:var(--red); font:700 24px "Barlow Condensed", sans-serif; transform:rotate(-8deg); }
    #marker { position:fixed; left:0; top:0; width:28px; height:28px; margin:-14px; border-radius:50%; border:2px solid var(--butter); pointer-events:none; z-index:40; opacity:0; transition:width .15s, height .15s, margin .15s, background .15s; }
    #marker.risk { width:46px; height:46px; margin:-23px; border-color:var(--red); background:#ff534733; box-shadow:0 0 20px var(--red); }
    @media (hover:none) { #marker { display:none; } }
    @media (prefers-reduced-motion:reduce) { .ticker div { animation:none; } .marked path, .marked em { animation-delay:0s; animation-duration:0s; } }
  </style>`);

  // 1. Handwritten circle on the leaked password
  const leak = home.querySelector('.sample u.high');
  leak.classList.add('marked');
  leak.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength="100" vector-effect="non-scaling-stroke" d="M8 24C2 6 60 -2 92 10S88 40 45 38 0 26 20 9"/></svg><em>oops!</em>');

  // 2. Ticker and journey line
  const words = ['API key · hushed', 'Password · hushed', 'Email · hushed', 'Think before you Blurt'].join('  ★  ') + '  ★  ';
  home.querySelector('.hero').insertAdjacentHTML('afterend', `<div class="ticker" aria-hidden="true"><div>${words.repeat(3)}</div><div>${words.repeat(3)}</div></div>
    <div class="journey"><i class="rail"></i><i class="fill"></i>${[
      ['Typed','You write a prompt as usual.'], ['Spotted','Blurt Lines mark the risky parts.'],
      ['Hushed','Secrets turn into placeholders.'], ['Sent','You share only what you meant to.']
    ].map(([t, d]) => `<div class="stop"><b>${t}</b>${d}</div>`).join('')}</div>`);
  const journey = home.querySelector('.journey');
  const travel = () => {
    const r = journey.getBoundingClientRect();
    if (!r.height) return;
    const reach = Math.max(0, Math.min(r.height, innerHeight * .65 - r.top));
    journey.querySelector('.fill').style.height = reach + 'px';
    journey.querySelectorAll('.stop').forEach(s => s.classList.toggle('lit', reach > s.offsetTop + 30));
  };
  addEventListener('scroll', travel, {passive:true});
  addEventListener('hashchange', travel);
  travel();

  // 3. Scramble effect on Hush it
  const hush = $('#hush'), baseHush = hush.onclick;
  let scrambling;
  prompt.addEventListener('input', () => clearInterval(scrambling));
  hush.onclick = () => {
    baseHush();
    if (calm) return;
    clearInterval(scrambling);
    const done = prompt.value, glyphs = '#$%&*@?!';
    let n = 0;
    const buttons = [$('#copy'), $('#send')];
    buttons.forEach(b => b.disabled = true);
    scrambling = setInterval(() => {
      prompt.value = done.replace(/\[[A-Z_]+\]/g, tag => [...tag].map((c, i) => i < n ? c : glyphs[Math.random() * glyphs.length | 0]).join(''));
      if (n++ > 16) {
        clearInterval(scrambling);
        prompt.value = done;
        buttons.forEach(b => b.disabled = false);
      }
    }, 45);
  };

  // 4. Tool Passport flip cards
  document.querySelectorAll('#passports > .panel').forEach(card => {
    const name = card.querySelector('h3').textContent;
    const flip = document.createElement('div');
    flip.className = 'flip';
    flip.innerHTML = `<div class="inner"><div class="panel front"><h3>${name}</h3><p>Tool Passport</p><div class="stamp">Not verified</div><br><button class="btn turn">Open passport</button></div></div>`;
    card.before(flip);
    card.classList.add('back');
    card.insertAdjacentHTML('beforeend', '<p><button class="chip turn">Flip back</button></p>');
    flip.firstElementChild.append(card);
    card.inert = true;
    flip.querySelectorAll('.turn').forEach(b => b.onclick = () => {
      const turned = flip.classList.toggle('turned');
      card.inert = !turned;
      flip.querySelector('.front').inert = turned;
    });
  });

  // 5. Highlighter ring that turns red over risky words
  if (calm) return;
  document.body.insertAdjacentHTML('beforeend', '<div id="marker" aria-hidden="true"></div>');
  const marker = $('#marker');
  addEventListener('mousemove', e => {
    marker.style.opacity = 1;
    marker.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    const inBox = e.target === prompt && [...mirror.querySelectorAll('u')].some(u => [...u.getClientRects()].some(r =>
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom));
    marker.classList.toggle('risk', inBox || !!e.target.closest('u'));
  });
})();

// A livelier ticker
(() => {
  const lines = [['Dev at 2 AM:','sk-live-oops123'],['Intern:','password is Mango#7'],['Sales:','priya@acme.test'],['Marketing:','Project Falcon drops Friday'],['Support:','9876543210']]
    .map(([who, secret]) => `<span>${who} <s>${secret}</s> <mark>HUSHED!</mark></span>`).join('');
  document.querySelectorAll('.ticker div').forEach(row => row.innerHTML = lines + lines);
  document.head.insertAdjacentHTML('beforeend', `<style>
    .ticker span { margin-right:48px; }
    .ticker s { text-decoration:4px line-through #c4261c; opacity:.7; }
    .ticker mark { background:#16150c; color:#f1e58a; border-radius:6px; padding:0 10px; display:inline-block; transform:rotate(-5deg); }
    .ticker:hover div { animation-play-state:paused; }
    .ticker div { animation-duration:40s; }
  </style>`);
})();

// Compact home layouts
(() => {
  const home = $('#home');
  const heading = text => [...home.querySelectorAll('h2')].find(h => h.textContent === text);
  const steps = heading('How it works').nextElementSibling;
  const tools = heading('How to use it').nextElementSibling;
  const demo = heading('Try it right here').nextElementSibling;
  steps.classList.add('flow');
  [...steps.children].forEach((card, i) => { card.classList.add('tile'); card.dataset.icon = ['🔍','🎯','🤫','🛡️'][i]; });
  tools.classList.add('bento');
  const extras = [['#check','<div class="peek">password is <u class="high">Tiger#42</u><br>email <u class="low">priya@acme.test</u></div>'],['#radar','<div class="bars"><i></i><i></i><i></i></div>'],['#passport','']];
  [...tools.children].forEach((card, i) => {
    card.classList.add('tile');
    card.insertAdjacentHTML('beforeend', `${extras[i][1]}<a class="go" href="${extras[i][0]}">Open →</a>`);
  });
  demo.classList.add('console');
  const qa = document.createElement('div');
  qa.className = 'qa';
  const items = [...home.querySelectorAll('details')];
  items[0].before(qa);
  items.forEach(d => { d.open = true; d.querySelector('summary').onclick = e => e.preventDefault(); qa.append(d); });
  document.head.insertAdjacentHTML('beforeend', `<style>
    #home h2 { margin-top:28vh; }
    #home .flow { max-width:none; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px; }
    #home .tile.panel { position:relative; overflow:hidden; padding:22px; font-size:16px; border-left-width:1px; }
    #home .tile h3 { font-size:32px; margin:0 0 8px; }
    #home .flow .tile { border-top:4px solid var(--butter); padding-top:84px; }
    #home .flow .tile::after { content:attr(data-icon); position:absolute; top:18px; left:20px; font-size:42px; }
    #home .flow .tile:nth-child(even) { margin-top:28px; }
    #home .bento { max-width:none; grid-template-columns:1.4fr 1fr; gap:16px; }
    #home .bento .tile:first-child { grid-row:span 2; background:linear-gradient(150deg,#f1e58a2e,#14140f 65%); }
    .peek { margin:20px 0; padding:18px; background:#0a0a08; border-radius:12px; font-size:20px; line-height:2.2; }
    .bars { display:flex; align-items:flex-end; gap:8px; height:44px; margin:8px 0; }
    .bars i { width:26px; border-radius:6px 6px 0 0; background:var(--red); height:100%; }
    .bars i:nth-child(2) { background:var(--butter); height:65%; }
    .bars i:nth-child(3) { background:#5fd38a; height:35%; }
    .go { font-weight:600; text-decoration:none; }
    #home .console { gap:16px; align-items:stretch; }
    #home .console .gauge { max-width:230px; margin:auto; }
    #home .console h3 { margin-top:0; }
    .qa { display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:28px; }
    #home .qa details.panel { background:none; border:0; box-shadow:none; padding:0; margin:0; backdrop-filter:none; }
    .qa summary { list-style:none; cursor:default; width:fit-content; margin-left:auto; padding:10px 18px; background:var(--butter); color:#16150c; border-radius:20px 20px 4px 20px; }
    .qa summary::-webkit-details-marker { display:none; }
    .qa p { width:fit-content; max-width:90%; margin:8px 0 0; padding:12px 18px; background:#22221c; border-radius:20px 20px 20px 4px; }
    @media (max-width:700px) { #home .bento { grid-template-columns:1fr; } #home .flow .tile:nth-child(even) { margin-top:0; } }
  </style>`);
})();
