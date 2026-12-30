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
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      nav.classList.toggle('nav-scrolled', !entry.isIntersecting);
    }, { rootMargin: '-90px 0px 0px' }).observe(document.querySelector('.hero'));
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const heroMedia = document.getElementById('heroMedia');
  const heroImage = heroMedia.querySelector('img');
  let film;
  let filmUnavailable = false;
  let filmAllowedToLoad = false;
  let heroInView = !('IntersectionObserver' in window);

  function syncFilm() {
    if (!filmAllowedToLoad || filmUnavailable) return;
    const connection = navigator.connection;
    if (!heroInView || document.hidden || motion.matches ||
        (connection && (connection.saveData || /2g/.test(connection.effectiveType || '')))) {
      if (film) film.pause();
      return;
    }
    if (!film) {
      film = document.createElement('video');
      film.defaultMuted = film.muted = true;
      film.playsInline = true;
      film.setAttribute('playsinline', '');
      film.setAttribute('aria-hidden', 'true');
      film.preload = 'none';
      film.addEventListener('playing', () => film.classList.add('is-ready'));
      film.addEventListener('error', () => {
        filmUnavailable = true;
        film.remove();
      });
      film.src = 'hero-autoplay.mp4';
      heroMedia.appendChild(film);
    }
    if (film.paused && !film.ended) film.play().catch(error => {
      if (error.name !== 'AbortError') {
        filmUnavailable = true;
        film.remove();
      }
    });
  }

  function queueFilm() {
    const enable = () => {
      filmAllowedToLoad = true;
      syncFilm();
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(enable, { timeout: 1500 });
    else window.setTimeout(enable, 200);
  }
  if (heroImage.complete) queueFilm();
  else {
    heroImage.addEventListener('load', queueFilm, { once: true });
    heroImage.addEventListener('error', queueFilm, { once: true });
  }
  document.addEventListener('visibilitychange', syncFilm);
  if (motion.addEventListener) motion.addEventListener('change', syncFilm);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      heroInView = entry.intersectionRatio >= 0.15;
      syncFilm();
    }, { threshold: 0.15 }).observe(hero);
  }

  const strip = document.querySelector('.service-strip');
  const track = document.getElementById('serviceTrack');
  const stripToggle = strip.querySelector('.strip-toggle');
  const stripCopy = track.firstElementChild.cloneNode(true);
  stripCopy.className = 'strip-copy';
  stripCopy.setAttribute('aria-hidden', 'true');
  track.appendChild(stripCopy);
  strip.classList.add('strip-enhanced');
  stripToggle.hidden = false;
  stripToggle.addEventListener('click', () => {
    const paused = strip.classList.toggle('strip-paused');
    stripToggle.setAttribute('aria-pressed', String(paused));
    stripToggle.title = paused ? 'Resume service strip' : 'Pause service strip';
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      strip.classList.toggle('strip-in-view', entry.isIntersecting);
    }).observe(strip);
  } else {
    strip.classList.add('strip-in-view');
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
})();
