// نمایش زنده فعالیت‌های عمومی گیت‌هاب
(() => {
  'use strict';

  const panel = document.getElementById('gh-panel');
  if (!panel) return;

  const USER = panel.dataset.user;
  const feed = document.getElementById('gh-feed');
  const updated = document.getElementById('gh-updated');
  const REFRESH_MS = 5 * 60 * 1000; // هر ۵ دقیقه (محدودیت API گیت‌هاب: ۶۰ درخواست در ساعت)
  const CACHE_KEY = 'gh-cache-v1';

  let t = (key) => undefined;
  let lang = 'fa';
  let events = null;
  let fetchedAt = null;
  let failed = false;

  const $ = (id) => document.getElementById(id);

  function fmt(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  }

  function relTime(date) {
    const diff = Math.min(0, (date.getTime() - Date.now()) / 1000); // جلوگیری از «در آینده» به‌خاطر اختلاف ساعت
    const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];

    try {
      const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });

      for (const [unit, secs] of units) {
        if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
      }

      return rtf.format(0, 'second');
    } catch (e) {
      return date.toLocaleString();
    }
  }

  function repoLink(name) {
    const a = document.createElement('a');
    a.href = `https://github.com/${name}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = name.split('/').pop();
    return a;
  }

  // هر رویداد: آیکون، کلید ترجمه و جزئیات اختیاری
  function describe(ev) {
    const p = ev.payload || {};
    const ref = (p.ref || '').replace('refs/heads/', '');

    switch (ev.type) {
      case 'PushEvent': {
        const msg = p.commits && p.commits.length ? p.commits[p.commits.length - 1].message.split('\n')[0] : '';
        return { icon: '↑', key: 'github.push', detail: [ref, msg].filter(Boolean).join(' · ') };
      }
      case 'CreateEvent':
        if (p.ref_type === 'repository') return { icon: '＋', key: 'github.createRepo' };
        if (p.ref_type === 'tag') return { icon: '⌑', key: 'github.createTag', detail: p.ref };
        return { icon: '⑂', key: 'github.createBranch', detail: p.ref };
      case 'DeleteEvent':
        return { icon: '×', key: 'github.delete', detail: p.ref };
      case 'WatchEvent':
        return { icon: '★', key: 'github.star' };
      case 'ForkEvent':
        return { icon: '⑂', key: 'github.fork' };
      case 'IssuesEvent':
        return { icon: '◎', key: 'github.issue', detail: p.issue && p.issue.title };
      case 'PullRequestEvent':
        return { icon: '⇄', key: 'github.pr', detail: p.pull_request && p.pull_request.title };
      case 'IssueCommentEvent':
      case 'CommitCommentEvent':
      case 'PullRequestReviewEvent':
      case 'PullRequestReviewCommentEvent':
        return { icon: '✎', key: 'github.comment' };
      case 'ReleaseEvent':
        return { icon: '⚑', key: 'github.release', detail: p.release && (p.release.name || p.release.tag_name) };
      case 'PublicEvent':
        return { icon: '◉', key: 'github.public' };
      default:
        return { icon: '•', key: 'github.other' };
    }
  }

  function renderState(key, fallback) {
    feed.innerHTML = '';
    const li = document.createElement('li');
    li.className = 'gh-state';
    li.textContent = t(key) || fallback;
    feed.appendChild(li);
  }

  function render() {
    if (!events) {
      renderState(failed ? 'github.error' : 'github.loading', failed ? 'Could not load activity.' : 'Loading…');
      updated.textContent = '';
      return;
    }

    if (!events.length) {
      renderState('github.empty', 'No recent public activity.');
      return;
    }

    feed.innerHTML = '';

    events.slice(0, 10).forEach((ev) => {
      const info = describe(ev);
      const template = t(info.key) || '{repo}';
      const [before, after = ''] = fmt(template, { repo: '\u0000' }).split('\u0000');

      const li = document.createElement('li');
      li.className = 'gh-item';

      const icon = document.createElement('span');
      icon.className = 'gh-icon';
      icon.textContent = info.icon;
      icon.setAttribute('aria-hidden', 'true');

      const main = document.createElement('div');
      main.className = 'gh-main';

      const text = document.createElement('span');
      text.className = 'gh-text';
      text.append(before, repoLink(ev.repo.name), after);
      main.appendChild(text);

      if (info.detail) {
        const d = document.createElement('span');
        d.className = 'gh-detail';
        d.textContent = info.detail;
        main.appendChild(d);
      }

      const time = document.createElement('time');
      time.className = 'gh-time';
      time.dateTime = ev.created_at;
      time.textContent = relTime(new Date(ev.created_at));

      li.append(icon, main, time);
      feed.appendChild(li);
    });

    if (fetchedAt) {
      updated.textContent = `${t('github.updated') || 'Updated'}: ${fetchedAt.toLocaleTimeString(lang)}`;
    }
  }

  function readCache() {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (e) { /* بدون ذخیره ادامه می‌دهیم */ }
  }

  async function getJSON(url) {
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    return res.json();
  }

  async function load() {
    const cache = readCache();

    // اگر کمتر از ۲ دقیقه از آخرین دریافت گذشته، از حافظه استفاده می‌کنیم
    if (cache && Date.now() - cache.at < 2 * 60 * 1000) {
      apply(cache);
      return;
    }

    try {
      const [user, evs] = await Promise.all([
        getJSON(`https://api.github.com/users/${USER}`),
        getJSON(`https://api.github.com/users/${USER}/events/public?per_page=15`)
      ]);

      const data = { at: Date.now(), user, events: evs };
      writeCache(data);
      apply(data);
    } catch (error) {
      console.warn('GitHub activity could not be loaded:', error);

      // در صورت خطا (مثلاً محدودیت درخواست) آخرین داده ذخیره‌شده نمایش داده می‌شود
      if (cache) {
        apply(cache);
      } else {
        failed = true;
        render();
      }
    }
  }

  function apply(data) {
    failed = false;
    events = data.events;
    fetchedAt = new Date(data.at);

    if (data.user) {
      $('gh-repos').textContent = new Intl.NumberFormat(lang).format(data.user.public_repos);
      $('gh-followers').textContent = new Intl.NumberFormat(lang).format(data.user.followers);
      $('gh-following').textContent = new Intl.NumberFormat(lang).format(data.user.following);
    }

    render();
  }

  // با تغییر زبان، متن‌ها دوباره ساخته می‌شوند
  window.addEventListener('site:language', (e) => {
    t = e.detail.t;
    lang = e.detail.language;

    if (data_ready()) {
      const cache = readCache();
      if (cache && cache.user) apply({ ...cache, at: fetchedAt ? fetchedAt.getTime() : cache.at });
      else render();
    } else {
      render();
    }
  });

  function data_ready() {
    return Array.isArray(events);
  }

  load();
  setInterval(load, REFRESH_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
