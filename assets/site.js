(() => {
  const root = document.documentElement;
  const theme = document.querySelector('#theme');
  function setWorld() {
    const world = savedWorld || (systemTheme.matches ? 'night' : 'day');
    root.dataset.world = world;
    theme.title = world === 'day' ? '切换到夜晚' : '切换到白天';
    theme.setAttribute('aria-label', theme.title);
  }
  setWorld();
  theme.hidden = false;
  systemTheme.addEventListener('change', setWorld);
  theme.addEventListener('click', () => {
    savedWorld = root.dataset.world === 'day' ? 'night' : 'day';
    setWorld();
    try { localStorage.setItem('world', savedWorld); } catch {}
  });

  const menu = document.querySelector('#menu');
  const nav = document.querySelector('#navigation');
  const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    if (open) nav.querySelector('a').focus({ preventScroll: true });
  }
  menu.hidden = false;
  menu.addEventListener('click', () => setMenu(!isOpen()));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) && isOpen()) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (isOpen() && !nav.contains(event.target) && !menu.contains(event.target)) setMenu(false);
  });
  matchMedia('(max-width: 800px)').addEventListener('change', () => setMenu(false));

  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(a => document.querySelector(a.hash));
  function markSection() {
    const end = window.scrollY + innerHeight >= root.scrollHeight - 2;
    let current = null;
    sections.forEach((section, i) => {
      if (end || section.getBoundingClientRect().top <= 115) current = links[i];
    });
    if (end) {
      const selected = links.find(link => link.hash === location.hash);
      if (selected && document.querySelector(selected.hash).getBoundingClientRect().top >= 0) current = selected;
    }
    if (current === nav.querySelector('[aria-current]')) return;
    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  markSection();
  window.addEventListener('scroll', markSection, { passive: true });
  window.addEventListener('resize', markSection);
  window.addEventListener('hashchange', markSection);

  if (!navigator.clipboard?.writeText) return;
  for (const field of document.querySelectorAll('#contact dd')) {
    const address = field.textContent.replace(' [at] ', '@');
    const copy = document.createElement('button');
    copy.className = 'copy';
    copy.type = 'button';
    copy.textContent = '复制';
    copy.setAttribute('aria-label', '复制' + field.previousElementSibling.textContent);
    copy.setAttribute('aria-live', 'polite');
    let reset;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(address);
        copy.textContent = '已复制';
      } catch {
        field.textContent = address;
        window.getSelection().selectAllChildren(field);
        copy.textContent = '请手动复制';
      }
      clearTimeout(reset);
      reset = setTimeout(() => { copy.textContent = '复制'; }, 2000);
    });
    field.after(copy);
  }
})();
