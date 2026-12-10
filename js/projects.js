// فیلتر دسته‌بندی پروژه‌ها و شمارنده هر دسته
(() => {
  'use strict';

  const chips = document.querySelectorAll('.filter-chip');
  const sections = document.querySelectorAll('.cat-section');

  function applyFilter(filter) {
    chips.forEach((chip) => {
      const active = chip.dataset.filter === filter;

      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });

    sections.forEach((section) => {
      section.hidden = !(filter === 'all' || section.dataset.category === filter);
    });
  }

  chips.forEach((chip) => {
    chip.addEventListener('click', () => applyFilter(chip.dataset.filter));
  });

  // تعداد پروژه‌های واقعی هر دسته (کارت‌های خالی شمرده نمی‌شوند)
  function updateCounts() {
    const locale = document.documentElement.lang || 'en';

    sections.forEach((section) => {
      const count = section.querySelectorAll('.pcard:not(.pcard-empty)').length;
      const badge = section.querySelector('[data-count]');

      if (badge) {
        badge.textContent = new Intl.NumberFormat(locale).format(count);
      }
    });
  }

  updateCounts();

  // باز شدن مستقیم یک دسته از روی لینک (مثلاً projects.html#store)
  function applyHash() {
    const key = decodeURIComponent(location.hash.slice(1));
    const valid = Array.from(chips).some((chip) => chip.dataset.filter === key);

    applyFilter(valid ? key : 'all');
  }

  applyHash();
  window.addEventListener('hashchange', applyHash);

  // با تغییر زبان، ارقام هم به‌روزرسانی می‌شوند
  new MutationObserver(updateCounts).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang']
  });
})();
