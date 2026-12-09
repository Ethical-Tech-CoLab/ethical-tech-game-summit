(() => {
  const requested = new URLSearchParams(location.search).get('persona');
  if (requested === null) return;
  const links = [...document.querySelectorAll('[data-lens]')];
  const page = links.find(link => link.dataset.lens === requested)
    ?? document.querySelector('[data-lens="all"]');
  if (page.dataset.lens === document.documentElement.dataset.persona) return;

  const destination = new URL(page.href);
  destination.search = location.search;
  destination.hash = location.hash;
  location.replace(destination.href);
})();
