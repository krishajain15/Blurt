// Real tools and live Tool Passport. Load this after extras.js.
(() => {
  const names = ['ChatGPT', 'Gemini', 'Claude'];
  TOOLS.splice(1, 2, ...names.map(name => ({name, ok:false, training:'Not verified, see Tool Passport', keeps:'Not verified'})));
  findings.forEach(f => f.tool = {QuickDraft:'ChatGPT', FreeBot:'Gemini'}[f.tool] || f.tool);
  $('#tool').innerHTML = TOOLS.map((t, i) => `<option value="${i}">${t.name}${t.ok ? ' (approved)' : ''}</option>`).join('');

  $('#passport p').textContent = 'Excerpts from each maker’s own site, found by Tavily. Read the source before relying on it.';
  $('#passports').innerHTML = names.map(n => `<div class="panel"><h3>${n}</h3><p><b>Data Policy</b>: Not verified</p>
    <button class="btn" data-tool="${n}">Check latest policy</button><div></div></div>`).join('');

  $('#passports').onclick = async e => {
    const button = e.target.closest('[data-tool]');
    if (!button) return;
    const box = button.nextElementSibling;
    button.disabled = true;
    box.textContent = 'Searching…';
    try {
      const response = await fetch('/api/policy/' + button.dataset.tool);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail);
      box.innerHTML = `<p><b>Sources</b></p>${data.sources.map(s =>
        `<p><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a><br><small>${esc(s.excerpt)}…</small></p>`).join('') || '<p>No sources found.</p>'}
        <p><b>Last Checked</b>: ${esc(data.checked)}</p>`;
    } catch (error) {
      box.textContent = 'Could not check. Make sure you opened the site through the server. ' + error.message;
    }
    button.disabled = false;
  };
  update();
  radar();
})();
