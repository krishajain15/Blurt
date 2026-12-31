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
