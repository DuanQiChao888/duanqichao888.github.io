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

  // Keep the complete awards list readable without JavaScript or dialog support.
  const popup = document.querySelector('#achievement');
  if (typeof popup.showModal === 'function') {
    const album = document.querySelector('.album');
    const items = [...album.children];
    const filters = document.querySelector('.filters');
    const progress = document.querySelector('.progress');
    const title = popup.querySelector('#award-title');
    const description = popup.querySelector('#award-description');
    let shown = items;
    let index = 0;

    function display(next) {
      index = (next + shown.length) % shown.length;
      const item = shown[index];
      const label = item.querySelector('.award-name');
      const record = item.querySelector('.record');
      const award = label.querySelector('small span');
      const name = label.querySelector('b').textContent;
      popup.dataset.kind = item.dataset.kind;
      const icon = item.querySelector('img').cloneNode();
      popup.querySelector('.slot').replaceChildren(icon);
      title.textContent = award ? name + ' · ' + award.textContent : name;
      description.replaceChildren(...record.cloneNode(true).childNodes);
      if (item.dataset.related) {
        const project = document.querySelector(item.dataset.related).cloneNode(true);
        project.removeAttribute('id');
        description.append(project);
      }
      popup.querySelector('.pager span').textContent = (index + 1) + ' / ' + shown.length;
    }

    for (const item of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'badge';
      card.setAttribute('aria-haspopup', 'dialog');
      const record = item.querySelector('.record').firstChild.textContent;
      const year = record.match(/^\d{4}/);
      if (year && item.querySelector('small')) item.querySelector('small').prepend(year[0] + ' · ');
      card.append(item.querySelector('.slot'), item.querySelector('.award-name'));
      item.prepend(card);
      card.addEventListener('click', () => {
        display(shown.indexOf(item));
        popup.showModal();
      });
    }
    album.classList.add('interactive');

    function filterBy(filter) {
      const kind = filter.dataset.filter;
      shown = items.filter(item => kind === 'all' || kind === item.dataset.kind);
      for (const item of items) item.hidden = !shown.includes(item);
      for (const button of filters.children) {
        button.setAttribute('aria-pressed', String(button === filter));
      }
      document.querySelector('#collected').textContent = '已解锁 ' + shown.length + ' 项';
      progress.style.setProperty('--count', shown.length);
      markSection();
    }
    for (const filter of filters.children) {
      filter.addEventListener('click', () => filterBy(filter));
    }
    filterBy(filters.firstElementChild);
    filters.hidden = progress.hidden = false;

    popup.querySelector('.dismiss').addEventListener('click', () => popup.close());
    popup.addEventListener('click', event => {
      if (event.target !== popup) return;
      const box = popup.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) popup.close();
    });
    for (const arrow of popup.querySelectorAll('[data-step]')) {
      arrow.addEventListener('click', () => display(index + Number(arrow.dataset.step)));
    }
    popup.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        display(index + (event.key === 'ArrowLeft' ? -1 : 1));
      }
    });
  }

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
