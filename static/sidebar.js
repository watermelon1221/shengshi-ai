'use strict';
(() => {
  const sidebar = document.getElementById('secondarySidebar');
  const edge = document.getElementById('sidebarEdge');
  const toggle = document.getElementById('sidebarToggle');
  const dimmer = document.getElementById('sidebarDimmer');
  if (!sidebar || !edge || !toggle || !dimmer) return;
  let opened = false, pointerInside = false, keyboardMode = false, closeTimer;
  const containsFocus = () => sidebar.contains(document.activeElement);
  function cancelClose() { clearTimeout(closeTimer); }
  function setOpen(value, returnFocus = false) {
    cancelClose();opened = value;
    if (!value && (returnFocus || containsFocus())) toggle.focus({preventScroll:true});
    document.body.classList.toggle('sidebar-open', value);
    sidebar.toggleAttribute('inert', !value);
    sidebar.setAttribute('aria-hidden', String(!value));
    toggle.setAttribute('aria-expanded', String(value));
    toggle.setAttribute('aria-label', value ? '收起二级菜单' : '展开二级菜单');
    toggle.title = value ? '点击收起菜单，或将鼠标移开' : '移到左边缘或点击展开菜单';
    dimmer.hidden = !value;
  }
  function deferClose() {
    cancelClose();
    closeTimer = setTimeout(() => {
      if (!pointerInside && !(keyboardMode && containsFocus())) setOpen(false);
    }, 260);
  }
  for (const region of [edge, sidebar]) {
    region.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      pointerInside = true;setOpen(true);
    });
    region.addEventListener('pointerleave', event => {
      if (event.pointerType === 'touch') return;
      pointerInside = false;deferClose();
    });
    region.addEventListener('focusin', () => {
      cancelClose();if (region === sidebar) setOpen(true);
    });
    region.addEventListener('focusout', event => {
      if (!sidebar.contains(event.relatedTarget) && !edge.contains(event.relatedTarget)) deferClose();
    });
  }
  toggle.addEventListener('click', () => setOpen(!opened));
  sidebar.addEventListener('click', event => {
    const item = event.target.closest('button.secondary-item');
    if (item && (event.pointerType === 'touch' || window.matchMedia('(max-width: 720px)').matches)) {
      setOpen(false);
    }
  });
  dimmer.addEventListener('click', () => setOpen(false, true));
  document.querySelector('.primary-nav')?.addEventListener('click', () => setOpen(false));
  document.addEventListener('pointerdown', event => {
    keyboardMode = false;
    if (opened && !sidebar.contains(event.target) && !edge.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') keyboardMode = true;
    if (event.key === 'Escape' && opened) {event.preventDefault();setOpen(false, true);}
  });
  window.addEventListener('blur', () => {pointerInside = false;setOpen(false);});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {pointerInside = false;setOpen(false);}
  });
  document.body.classList.add('sidebar-auto');edge.hidden = false;setOpen(false);
})();
