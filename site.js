(() => {
  const nav = document.querySelector('.site-nav');
  const navToggle = nav.querySelector('.nav-toggle');
  const closeNav = () => navToggle.setAttribute('aria-expanded', 'false');
  nav.classList.add('nav-enhanced');
  navToggle.addEventListener('click', () => {
    navToggle.setAttribute('aria-expanded', String(navToggle.getAttribute('aria-expanded') !== 'true'));
  });
  nav.querySelectorAll('.nav-links a').forEach(link => link.addEventListener('click', closeNav));
  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) closeNav();
  });
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
      closeNav();
      navToggle.focus();
    }
  });

  const filmToggle = document.getElementById('heroFilm');
  let film;
  function updateFilm(playing) {
    const label = playing ? 'Pause site footage' : 'Play site footage';
    filmToggle.setAttribute('aria-pressed', String(playing));
    filmToggle.setAttribute('aria-label', label);
    filmToggle.title = label;
  }
  filmToggle.hidden = false;
  filmToggle.addEventListener('click', () => {
    if (!film) {
      film = document.createElement('video');
      film.muted = true;
      film.playsInline = true;
      film.setAttribute('playsinline', '');
      film.setAttribute('aria-hidden', 'true');
      film.loop = true;
      film.addEventListener('playing', () => {
        film.classList.add('is-ready');
        updateFilm(true);
      });
      film.addEventListener('pause', () => updateFilm(false));
      film.addEventListener('error', () => {
        film.classList.remove('is-ready');
        updateFilm(false);
        filmToggle.title = 'Site footage unavailable';
      });
      film.src = 'hero-film.mp4';
      document.getElementById('heroMedia').appendChild(film);
    }
    if (!film.paused) {
      film.pause();
      return;
    }
    film.play().catch(() => updateFilm(false));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && film) film.pause();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && film) film.pause();
    }).observe(document.querySelector('.hero'));
  }

  const modal = document.getElementById('contactModal');
  const openContact = document.getElementById('openContact');
  const closeContact = modal.querySelector('.modal-close');
  const form = document.getElementById('contactForm');
  const formStatus = document.getElementById('formStatus');
  const submit = form.querySelector('button[type="submit"]');
  const scriptURL = 'https://script.google.com/macros/s/AKfycbw2SCvpLKc1_jXSIyrPtT1_NA5fYqkp3uWjasIEJLUceE6Klu8nKAJSG9WioFZv5YqJew/exec';
  let lastSubmit = 0;
  try { lastSubmit = Number(localStorage.getItem('lastSubmit')) || 0; } catch {}

  openContact.addEventListener('click', () => {
    modal.hidden = false;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    closeContact.focus();
  });
  function closeModal() {
    modal.hidden = true;
    modal.classList.remove('active');
    document.body.style.overflow = '';
    openContact.focus();
  }
  closeContact.addEventListener('click', closeModal);
  modal.addEventListener('click', event => {
    if (event.target === modal) closeModal();
  });
  modal.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
    if (event.key !== 'Tab') return;
    const controls = modal.querySelectorAll('button:not(:disabled), input:not([tabindex="-1"]), textarea');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    if (data.get('website')) return;
    if (Date.now() - lastSubmit < 60000) {
      formStatus.textContent = 'Please wait a minute before sending another enquiry.';
      return;
    }
    data.delete('website');
    for (const [field, value] of data) data.set(field, value.trim());
    if (data.get('name').length < 2 || data.get('phone').replace(/\D/g, '').length < 10 ||
        data.get('message').length < 10) {
      formStatus.textContent = 'Please check your name, phone number and enquiry details.';
      return;
    }
    submit.disabled = true;
    formStatus.textContent = 'Sending enquiry...';
    try {
      const response = await fetch(scriptURL, { method: 'POST', body: data });
      if (!response.ok || (await response.json()).result !== 'success') throw new Error();
      lastSubmit = Date.now();
      try { localStorage.setItem('lastSubmit', String(lastSubmit)); } catch {}
      form.reset();
      formStatus.textContent = 'Your enquiry was sent.';
    } catch {
      formStatus.textContent = 'Your enquiry could not be sent. Please try again.';
    } finally {
      submit.disabled = false;
    }
  });

  const market = document.getElementById('metal-prices');
  const refresh = document.getElementById('marketRefresh');
  const marketStatus = document.getElementById('marketStatus');
  const tiles = [...market.querySelectorAll('[data-quote]')];
  const frames = [...market.querySelectorAll('[data-metal]')];
  const rupees = new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR', maximumFractionDigits: 2,
  });
  const indiaTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  });
  const GRAMS_PER_TROY_OUNCE = 31.1034768;
  const POLL_INTERVAL = 120000;
  let visible = false;
  let lastLoad = 0;
  let pending = false;
  let timer;

  async function loadQuote(tile) {
    const symbol = tile.dataset.quote;
    const value = tile.querySelector('.quote-value');
    const quoteTime = tile.querySelector('.quote-time');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('https://api.gold-api.com/price/' + symbol + '/INR', {
        signal: controller.signal, credentials: 'omit',
      });
      if (!response.ok) throw new Error();
      const quote = await response.json();
      const timestamp = Date.parse(quote.updatedAt);
      if (quote.symbol !== symbol || quote.currency !== 'INR' ||
          !Number.isFinite(quote.price) || quote.price <= 0 ||
          !Number.isFinite(timestamp) || timestamp > Date.now() + 300000) throw new Error();
      value.textContent = rupees.format(quote.price * Number(tile.dataset.grams) / GRAMS_PER_TROY_OUNCE);
      const prefix = Date.now() - timestamp > 15 * 60000 ? 'Last quote: ' : 'As of ';
      quoteTime.dataset.asOf = indiaTime.format(timestamp) + ' IST';
      quoteTime.textContent = prefix + quoteTime.dataset.asOf;
      return true;
    } catch {
      quoteTime.textContent = quoteTime.dataset.asOf
        ? 'Last quote: ' + quoteTime.dataset.asOf
        : 'Quote unavailable';
      return false;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function loadMarket(reloadFrames = false) {
    if (pending || document.hidden) return;
    pending = true;
    lastLoad = Date.now();
    refresh.disabled = true;
    marketStatus.textContent = 'Refreshing market quotes...';
    for (const frame of frames) {
      if (!frame.hasAttribute('src') || reloadFrames) {
        frame.src = 'https://metal-sentinel.com/widget/' + frame.dataset.metal + '?currency=INR&theme=light';
      }
    }
    const result = await Promise.all(tiles.map(loadQuote));
    marketStatus.textContent = result.every(Boolean) ? '' : 'Some quotes could not be refreshed.';
    refresh.disabled = false;
    pending = false;
  }

  function syncMarket() {
    window.clearInterval(timer);
    if (!visible || document.hidden) return;
    if (Date.now() - lastLoad >= POLL_INTERVAL) loadMarket(Boolean(lastLoad));
    timer = window.setInterval(() => loadMarket(true), POLL_INTERVAL);
  }
  refresh.hidden = false;
  frames.forEach(frame => { frame.hidden = false; });
  refresh.addEventListener('click', () => loadMarket(true));
  document.addEventListener('visibilitychange', syncMarket);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMarket();
    }, { rootMargin: '0px 0px 180px 0px' }).observe(market);
  } else {
    window.addEventListener('load', () => loadMarket(), { once: true });
  }
})();
