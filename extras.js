// Extra features. Load this after app.js.
(() => {
  const el = (parent, html, where = 'beforeend') => {
    parent.insertAdjacentHTML(where, html);
    return where === 'afterbegin' ? parent.firstElementChild : parent.lastElementChild;
  };

  // .env style secrets
  RULES.push(['Secret','high',/(?<=(?:PASSWORD|SECRET|TOKEN|KEY)=)(?!\[)\S+/g,'[SECRET]','Rotate this secret']);
  const explain = (name, text) => { if (typeof RISKS !== 'undefined') RISKS[name] = text; };
  explain('Secret', 'This value could unlock a system.');
  explain('Company secret', 'Security marked this word as private.');

  // ---------- Is it a Blurt? ----------
  const WEIGHT = {'API key':40, 'Password':40, 'Card number':40, 'Secret':40, 'Email':12, 'Phone number':12};
  const FACTOR = {'Company Assistant':0.6, 'QuickDraft':1, 'FreeBot':1.25};
  const score = (hits, name) => Math.min(100, Math.round(hits.reduce((s, h) => s + (WEIGHT[h.type] || 18), 0) * (FACTOR[name] || 1)));
  const level = n => n === 0 ? ['No risk','#5fd38a'] : n < 20 ? ['Tiny risk','#5fd38a'] : n < 45 ? ['Some risk','#f1e58a']
    : n < 70 ? ['Medium risk','#f1e58a'] : n < 90 ? ['High risk','#ff5347'] : ['Critical','#ff5347'];
  const gauge = () => `<div class="gauge"><h3>Is it a Blurt?</h3><svg viewBox="0 0 200 115">
    <path class="track" d="M15 105A85 85 0 0 1 185 105"/><path class="fill" pathLength="100" d="M15 105A85 85 0 0 1 185 105"/>
    <text x="100" y="92">0</text></svg><b></b><div class="ends"><span>All secrets zipped.</span><span>YES! HUSH IT!</span></div></div>`;
  const setGauge = (box, n) => {
    const [label, colour] = level(n);
    box.style.setProperty('--level', colour);
    box.querySelector('.fill').style.strokeDasharray = `${n} 100`;
    box.querySelector('text').textContent = n;
    box.querySelector('b').textContent = label;
  };

  // ---------- Blurt Check: gauge, Compare Tools, File check ----------
  const meter = el($('#check .panel'), gauge(), 'afterbegin');
  const left = $('#prompt').closest('.two').firstElementChild;
  el(left, '<label class="panel">File check (.txt, .log, .env) <input type="file" id="file" accept=".txt,.log,.env"></label>');
  el(left, '<h3>Compare Tools</h3><div class="three" id="compare"></div>');
  $('#file').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    prompt.value = (await file.text()).slice(0, 5000);
    prompt.oninput();
    e.target.value = '';
  };

  const baseUpdate = update;
  update = () => {
    baseUpdate();
    const hits = detect(prompt.value);
    setGauge(meter, score(hits, tool().name));
    $('#compare').innerHTML = TOOLS.map(t => {
      const n = score(hits, t.name), [label, colour] = level(n);
      return `<div class="panel" style="border-top:3px solid ${colour}"><div class="big">${n}</div><b>${t.name}</b><br>${label}</div>`;
    }).join('');
  };
  $('#tool').onchange = $('#why').onchange = () => update();

  // ---------- Blurt Radar: sidebar, charts, case status, Blurt Rules ----------
  const radarPage = $('#radar');
  const body = document.createElement('div');
  body.append(...radarPage.childNodes);
  radarPage.append(body);
  el(body, '<h3 id="charts">Risk Charts</h3><div class="three" id="bars"></div>');
  el(body, `<h3 id="rules">Blurt Rules</h3><div class="panel"><p>Add a private project name or keyword.</p>
    <input id="word" placeholder="e.g. Bluebird" aria-label="New private word"> <button class="btn" id="add">Add rule</button><p id="added"></p></div>`);
  const side = el(radarPage, '<aside></aside>', 'afterbegin');
  [['Risk Pulse','pulse'], ['Priority Queue','queue'], ['Risk Charts','charts'], ['Blurt Rules','rules']].forEach(([name, id]) => {
    el(side, `<button class="chip">${name}</button>`).onclick = () => $('#' + id).scrollIntoView({behavior:'smooth', block:'center'});
  });
  $('#add').onclick = () => {
    const word = $('#word').value.trim();
    if (word.length < 3) return $('#added').textContent = 'Use at least 3 characters.';
    const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    RULES.push(['Company secret','low',new RegExp(safe, 'gi'),'[PRIVATE]','Check with the project owner']);
    $('#added').textContent = `Rule added. Blurt Check now flags “${word}”.`;
    $('#word').value = '';
    update();
  };

  const chart = (title, values) => {
    const count = {};
    values.forEach(v => count[v] = (count[v] || 0) + 1);
    const max = Math.max(1, ...Object.values(count));
    return `<div class="panel"><b>${title}</b>${Object.entries(count).map(([k, n]) =>
      `<div class="bar"><span>${esc(k)}: ${n}</span><i style="width:${n / max * 100}%"></i></div>`).join('')}</div>`;
  };
  const countUp = () => document.querySelectorAll('#pulse .big').forEach(box => {
    const end = +box.textContent;
    let n = 0;
    box.textContent = 0;
    const id = setInterval(() => { box.textContent = Math.min(end, n++); if (n > end) clearInterval(id); }, 90);
  });
  const baseRadar = radar;
  radar = () => {
    baseRadar();
    $('#bars').innerHTML = chart('By data type', findings.flatMap(f => f.types)) + chart('By team', findings.map(f => f.team)) + chart('By tool', findings.map(f => f.tool));
    document.querySelectorAll('#queue .row').forEach(row => el(row, `<em> · ${findings[row.dataset.i].status || 'Open'}</em>`));
    countUp();
  };
  $('#filter').onchange = () => radar();

  const baseClick = $('#queue').onclick;
  $('#queue').onclick = e => {
    const row = e.target.closest('.row');
    if (!row) return;
    baseClick(e);
    const f = findings[row.dataset.i];
    const pick = el($('#move'), '<label>Case status <select><option>Open</option><option>In progress</option><option>Resolved</option></select></label>').querySelector('select');
    pick.value = f.status || 'Open';
    pick.onchange = () => { f.status = pick.value; radar(); };
  };

  // ---------- Home: live demo, how it works, FAQ ----------
  const note = $('#home .note');
  const add = html => note.insertAdjacentHTML('beforebegin', html);
  add(`<h2>Try it right here</h2><div class="two"><div class="panel"><p>Type something made up, like “password is Mango#7”.</p>
    <input id="mini" aria-label="Demo text" placeholder="Type here"></div><div class="panel" id="miniBox">${gauge()}</div></div>`);
  add(`<h2>How it works</h2><div class="three">${[
    ['1. Spot','Risky parts get Blurt Lines as you type.'],
    ['2. Score','Is it a Blurt? weighs the data and the destination.'],
    ['3. Hush','Mask it in one click before you copy it.'],
    ['4. Learn','Security sees the risk type, never your words.']
  ].map(([t, d]) => `<div class="panel"><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>`);
  add(`<h2>Privacy questions</h2>${[
    ['Does Security read my prompts?','No. It sees only what the Blurted box shows.'],
    ['Does Blurt block me?','No. It warns you and you decide.'],
    ['Does it catch everything?','No. This prototype finds set patterns, so check your text too.'],
    ['Where is my text checked?','In this version, entirely in your browser.']
  ].map(([q, a]) => `<details class="panel"><summary>${q}</summary><p>${a}</p></details>`).join('')}`);
  const mini = $('#miniBox .gauge');
  $('#mini').oninput = e => setGauge(mini, score(detect(e.target.value), 'QuickDraft'));

  setGauge(mini, 0);
  update();
  radar();
})();

// Screenshot Check
(() => {
  const input = $('#file');
  input.accept = '.txt,.log,.env,.png,.jpg,.jpeg';
  input.parentElement.firstChild.textContent = 'File check (.txt, .log, .env, .png, .jpg) ';
  async function clean(file) {
    const img = await createImageBitmap(file);
    const scale = Math.min(3, 3000 / img.width);
    const c = document.createElement('canvas');
    c.width = img.width * scale;
    c.height = img.height * scale;
    const g = c.getContext('2d');
    g.filter = 'grayscale(1) contrast(1.3)';
    g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    let total = 0;
    for (let i = 0; i < px.length; i += 4) total += px[i];
    if (total / (px.length / 4) < 120) { g.filter = 'invert(1)'; g.drawImage(c, 0, 0); }
    return c;
  }
  input.onchange = async () => {
    const f = input.files[0];
    if (!f) return;
    try {
      let text;
      if (f.type.startsWith('image/')) {
        prompt.value = 'Reading screenshot…';
        if (!window.Tesseract) await new Promise((done, fail) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
          s.onload = done;
          s.onerror = fail;
          document.head.append(s);
        });
        text = (await Tesseract.recognize(await clean(f), 'eng')).data.text;
      } else text = await f.text();
      prompt.value = text.slice(0, 5000);
    } catch { prompt.value = 'Could not read that file.'; }
    prompt.oninput();
    input.value = '';
  };
})();

// Home page layout
(() => {
  const home = $('#home'), hero = home.querySelector('.hero');
  const heading = text => [...home.querySelectorAll('h2')].find(h => h.textContent === text);
  const how = heading('How it works'), use = heading('How to use it');
  const steps = how.nextElementSibling, tools = use.nextElementSibling;
  hero.querySelector('p').remove();
  hero.insertAdjacentHTML('afterend', `<section class="why">
    <h2>Why Blurt?</h2>
    <p>People paste passwords, customer details and unreleased plans into AI tools without meaning any harm. Blurt spots them before they leave, and tells the security team what matters without showing them your words.</p>
    <p>For Security, <b>Blurt Radar</b> turns each choice made in Blurt into a ranked finding: what kind of data, which tool, how serious, and what to do next. The team can fix the urgent risks first, track them until resolved and see why people reach for other tools.</p>
  </section>`);
  home.querySelector('.why').after(how, steps);
  heading('Privacy questions').before(use, tools);
  steps.className = tools.className = 'stack';
  document.head.insertAdjacentHTML('beforeend', `<style>
    #home .hero { min-height:88vh; }
    #home h2 { text-align:center; margin:100px 0 28px; }
    .why { max-width:760px; margin:auto; text-align:center; font-size:22px; line-height:1.7; }
    .why b { color:var(--butter); }
    .stack { display:grid; gap:28px; max-width:760px; margin:auto; }
    .stack .panel { padding:44px; border-left:5px solid var(--butter); font-size:20px; }
    .stack h3 { font-size:44px; color:var(--butter); margin-top:0; }
    .reveal { opacity:0; transform:translateY(50px); transition:opacity .7s, transform .7s; }
    .reveal.seen { opacity:1; transform:none; }
    @media (prefers-reduced-motion:reduce) { .reveal { opacity:1; transform:none; transition:none; } }
  </style>`);
  const watcher = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) e.target.classList.add('seen');
  }), {threshold:.15});
  home.querySelectorAll('.why, .stack .panel').forEach(box => { box.classList.add('reveal'); watcher.observe(box); });
})();

// Home page motion: each card itself turns into a falling glass cube, then into the next card
(() => {
  const home = $('#home');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const heading = text => [...home.querySelectorAll('h2')].find(h => h.textContent === text);
  const why = home.querySelector('.why');
  why.classList.add('panel');

  document.head.insertAdjacentHTML('beforeend', `<style>
    #home h2 { margin-top:55vh; }
    #home .why { margin-top:40px; padding:36px; }
    #home .why h2 { margin-top:0; }
    .stage { position:fixed; inset:0; perspective:1200px; pointer-events:none; z-index:4; }
    .cube { position:absolute; transform-style:preserve-3d; }
    .face { position:absolute; left:0; top:0; box-sizing:border-box; border-radius:14px; }
    .face > div { position:absolute; inset:0; margin:0; max-width:none; display:block; }
    #space { position:fixed; inset:0; pointer-events:none; }
    .word { display:inline-block; animation:pop .8s cubic-bezier(.2,1.6,.4,1) both; }
    @keyframes pop { from { opacity:0; transform:translateY(60px) rotate(-8deg); } }
  </style>`);

  const steps = heading('How it works').nextElementSibling.children;
  const tools = heading('How to use it').nextElementSibling.children;
  const demo = heading('Try it right here').nextElementSibling.children;
  const pairs = [
    [why, steps[0]],
    [steps[steps.length - 1], demo[0]],
    [demo[1], tools[0]],
    [tools[tools.length - 1], home.querySelector('details')]
  ].map(([from, to]) => {
    [from, to].forEach(card => card.classList.remove('reveal'));
    home.insertAdjacentHTML('beforeend', `<div class="stage" hidden aria-hidden="true"><div class="cube">${'<div class="face"></div>'.repeat(6)}</div></div>`);
    const stage = home.lastElementChild;
    return {from, to, stage, cube:stage.firstElementChild, live:false};
  });

  const place = el => {
    let x = 0, y = 0;
    for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return {x:x + el.offsetWidth / 2, y:y + el.offsetHeight / 2, w:el.offsetWidth, h:el.offsetHeight};
  };
  const copy = card => {
    const wrap = document.createElement('div');
    if (card.parentElement.classList.contains('stack')) wrap.className = 'stack';
    const clone = card.cloneNode(true);
    [clone, ...clone.querySelectorAll('[id]')].forEach(n => n.removeAttribute('id'));
    Object.assign(clone.style, {width:card.offsetWidth + 'px', height:card.offsetHeight + 'px', margin:0, visibility:'visible'});
    wrap.append(clone);
    return wrap;
  };
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;

  function frame() {
    for (const pair of pairs) {
      const {from, to, stage, cube} = pair;
      if (!home.classList.contains('on')) { stage.hidden = true; continue; }
      const a = place(from), b = place(to), H = innerHeight;
      const start = a.y - H * .45, end = b.y - H * .55;
      const p = clamp((scrollY - start) / (end - start));
      from.style.visibility = p > 0 ? 'hidden' : '';
      to.style.visibility = p < 1 ? 'hidden' : '';
      const live = p > 0 && p < 1;
      stage.hidden = !live;
      const faces = [...cube.children], front = faces[0];
      if (live && !pair.live) front.replaceChildren(copy(from), copy(to));
      pair.live = live;
      if (!live) continue;

      const m = Math.min(ease(p / .3), ease((1 - p) / .3));   // 0 = card, 1 = cube
      const side = Math.min(190, innerWidth * .4), own = p < .5 ? a : b;
      const w = mix(own.w, side, m), h = mix(own.h, side, m), d = side * m;
      const spin = ease((p - .15) / .7) * 360;
      cube.style.left = mix(a.x, b.x, ease(p)) - scrollX + 'px';
      cube.style.top = mix(H * .45, H * .55, p) + Math.sin(p * Math.PI) * H * .1 + 'px';
      cube.style.transform = `rotateX(${spin}deg) rotateY(${spin}deg)`;
      [[w, h, `translateZ(${d / 2}px)`], [w, h, `rotateY(180deg) translateZ(${d / 2}px)`],
       [d, h, `rotateY(90deg) translateZ(${w / 2}px)`], [d, h, `rotateY(-90deg) translateZ(${w / 2}px)`],
       [w, d, `rotateX(90deg) translateZ(${h / 2}px)`], [w, d, `rotateX(-90deg) translateZ(${h / 2}px)`]
      ].forEach(([fw, fh, turn], i) => Object.assign(faces[i].style, {
        width:fw + 'px', height:fh + 'px', marginLeft:-fw / 2 + 'px', marginTop:-fh / 2 + 'px', transform:turn,
        border:`2px solid rgba(241,229,138,${m})`, background:`rgba(241,229,138,${m * .03})`,
        boxShadow:`0 0 ${24 * m}px rgba(241,229,138,${m * .8}), inset 0 0 ${30 * m}px rgba(241,229,138,${m * .35})`
      }));
      const [first, second] = front.children;
      first.style.opacity = 1 - ease(p / .2);
      second.style.opacity = ease((p - .8) / .2);
    }
    requestAnimationFrame(frame);
  }
  frame();

  // headline words pop up one by one
  const title = home.querySelector('h1');
  title.innerHTML = title.textContent.split(' ').map((word, i) =>
    `<span class="word" style="animation-delay:${1.3 + i * .15}s">${word}</span>`).join(' ');

  // background: faint glowing cube outlines drifting upward
  document.body.insertAdjacentHTML('afterbegin', '<canvas id="space" aria-hidden="true"></canvas>');
  const canvas = $('#space'), g = canvas.getContext('2d');
  const dots = Array.from({length:30}, () => ({x:Math.random(), y:Math.random(), s:6 + Math.random() * 22}));
  (function draw() {
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) { canvas.width = innerWidth; canvas.height = innerHeight; }
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const c of dots) {
      c.y = c.y < -.05 ? 1.05 : c.y - c.s * .00002;
      const x = c.x * canvas.width, y = c.y * canvas.height, o = c.s / 3;
      g.strokeStyle = 'rgba(241,229,138,.14)';
      g.strokeRect(x, y, c.s, c.s);
      g.strokeRect(x + o, y - o, c.s, c.s);
    }
    requestAnimationFrame(draw);
  })();
})();
