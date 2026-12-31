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
    if (total / (px.length / 4) < 120) {   // dark screenshot: invert it
      g.filter = 'invert(1)';
      g.drawImage(c, 0, 0);
    }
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
    } catch {
      prompt.value = 'Could not read that file.';
    }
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
  home.querySelectorAll('.why, .stack .panel').forEach(box => {
    box.classList.add('reveal');
    watcher.observe(box);
  });
})();
// Zip layout for How it works, no live demo, normal FAQ
(() => {
  const home = $('#home');
  const heading = text => [...home.querySelectorAll('h2')].find(h => h.textContent === text);

  // 1. Remove "Try it right here"
  const demo = heading('Try it right here');
  if (demo) { demo.nextElementSibling.remove(); demo.remove(); }

  // 2. FAQ back to normal
  const qa = home.querySelector('.qa');
  if (qa) {
    [...qa.children].forEach(d => { d.open = false; d.querySelector('summary').onclick = null; qa.before(d); });
    qa.remove();
  }
  home.querySelectorAll('details').forEach(d => { d.style.visibility = ''; d.classList.remove('reveal'); });

  // 3. How it works as a zip
  const zip = document.createElement('div');
  zip.className = 'zip';
  zip.innerHTML = '<canvas aria-hidden="true"></canvas>' + [
    ['Spot', 'Risky parts get Blurt Lines as you type.'],
    ['Score', 'Is it a Blurt? weighs the data and the destination.'],
    ['Hush', 'Mask it in one click before you copy it.'],
    ['Learn', 'Security sees the risk type, never your words.']
  ].map(([t, d], i) => `<div class="zstep ${i % 2 ? 'right' : 'left'}"><b>0${i + 1}</b><h3>${t}</h3><p>${d}</p></div>`).join('');
  heading('How it works').nextElementSibling.replaceWith(zip);

  document.head.insertAdjacentHTML('beforeend', `<style>
    .zip { position:relative; height:860px; max-width:1100px; margin:auto; }
    .zip canvas { position:absolute; inset:0; width:100%; height:100%; }
    .zstep { position:absolute; width:25%; opacity:0; transition:opacity .35s, transform .6s cubic-bezier(.2,1.6,.4,1); }
    .zstep.left { left:0; text-align:right; transform:translateX(130px) scale(.2) rotate(-12deg); }
    .zstep.right { right:0; transform:translateX(-130px) scale(.2) rotate(12deg); }
    .zstep.out { opacity:1; transform:none; }
    .zstep b { font:700 76px/1 "Barlow Condensed", sans-serif; color:transparent; -webkit-text-stroke:2px var(--butter); }
    .zstep h3 { font-size:46px; color:var(--butter); margin:6px 0; }
    .zstep p { margin:0; font-size:18px; }
    @media (max-width:700px) {
      .zstep.left, .zstep.right { left:100px; right:0; width:auto; text-align:left; }
      .zstep b { font-size:48px; }
    }
  </style>`);

  const canvas = zip.querySelector('canvas'), g = canvas.getContext('2d');
  const steps = [...zip.querySelectorAll('.zstep')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw() {
    const W = zip.clientWidth, H = zip.clientHeight;
    if (!W) return;
    const ratio = devicePixelRatio || 1;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    g.scale(ratio, ratio);

    const small = innerWidth <= 700;
    const pts = [0, 1, 2, 3].map(i => ({x: small ? (i % 2 ? 72 : 24) : W * (i % 2 ? .68 : .32), y: 70 + i * (H - 190) / 3}));
    const legs = pts.slice(1).map((b, i) => {
      const a = pts[i];
      return {a, len:Math.hypot(b.x - a.x, b.y - a.y), angle:Math.atan2(b.y - a.y, b.x - a.x)};
    });
    const total = legs.reduce((s, l) => s + l.len, 0);
    const at = d => {
      for (const l of legs) {
        if (d <= l.len || l === legs[legs.length - 1]) return {x:l.a.x + Math.cos(l.angle) * d, y:l.a.y + Math.sin(l.angle) * d, angle:l.angle};
        d -= l.len;
      }
    };

    const top = zip.getBoundingClientRect().top;
    const p = calm ? 1 : Math.max(0, Math.min(1, (innerHeight * .75 - top) / (H * .85)));
    const pull = p * total;

    // teeth: joined ahead of the pull, open behind it
    for (let d = 0, n = 0; d <= total; d += 9, n++) {
      const t = at(d), open = d < pull ? Math.min(13, (pull - d) * .22) : 0;
      g.save();
      g.translate(t.x, t.y);
      g.rotate(t.angle);
      for (const side of [-1, 1]) {
        g.fillStyle = '#4a4a3c';
        g.fillRect(-5, side * (open + 9) - 3, 10, 6);
        if (open || (n % 2 ? 1 : -1) === side) {
          g.fillStyle = '#f1e58a';
          g.fillRect(-3, open ? side * (open + 3) - 3 : side * 2 - 4, 6, open ? 6 : 8);
        }
      }
      g.restore();
    }

    // the zip pull
    const z = at(pull);
    g.save();
    g.translate(z.x, z.y);
    g.rotate(z.angle);
    g.shadowColor = '#f1e58a';
    g.shadowBlur = 18;
    g.fillStyle = '#f1e58a';
    g.beginPath();
    g.moveTo(14, -7); g.lineTo(14, 7); g.lineTo(-12, 17); g.lineTo(-12, -17); g.closePath();
    g.fill();
    g.strokeStyle = '#f1e58a';
    g.lineWidth = 4;
    g.strokeRect(14, -5, 30, 10);
    g.restore();

    // steps pop out as the pull reaches each corner
    let reached = 0;
    steps.forEach((step, i) => {
      step.style.top = pts[i].y - 60 + 'px';
      step.classList.toggle('out', p > .02 && pull >= reached - 5);
      if (legs[i]) reached += legs[i].len;
    });
  }

  addEventListener('scroll', draw, {passive:true});
  addEventListener('resize', draw);
  addEventListener('hashchange', () => setTimeout(draw, 50));
  draw();
})();