window.addEventListener('load', () => {
  const grid = document.getElementById('grid');
  const still = new URLSearchParams(location.search).has('still');
  Object.entries(window.MeePostman.ACTIONS).forEach(([name, a]) => {
    const cell = document.createElement('button'); cell.className = 'cell'; cell.type = 'button';
    const c = document.createElement('canvas'); const t = document.createElement('div'); t.textContent = `${name} · ${a.cue}`;
    cell.append(c, t); grid.append(cell);
    const m = window.MeePostman.mount(c, { action: name, hold: true, still });
    cell.addEventListener('click', () => m.set(name)); // click to replay a move
  });
});
