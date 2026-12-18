window.addEventListener('load', () => {
  const grid = document.getElementById('grid');
  [['wave', 'Hello'], ['idle', 'Rest'], ['think', 'Checking a message'], ['deliver', 'Drafting your reply'], ['alert', 'Blocked a threat'], ['done', 'Sent']].forEach(([a, label]) => {
    const cell = document.createElement('div'); cell.className = 'cell';
    const c = document.createElement('canvas'); const t = document.createElement('div'); t.textContent = `${a} · ${label}`;
    cell.append(c, t); grid.append(cell);
    const m = window.MeePostman.mount(c, { action: a }); m.set(a);
  });
});
