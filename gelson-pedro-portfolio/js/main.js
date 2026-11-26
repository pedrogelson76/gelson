(function () {
  var root = document.documentElement;

  /* 0. Scroll-scrubbed intro video */
  var videoScrolly = document.getElementById('video-intro');
  var introVideo = document.getElementById('intro-video');
  var videoProgressFill = document.querySelector('.video-scrolly__progress-fill');
  var videoCue = document.querySelector('.video-scrolly__cue');

  if (videoScrolly && introVideo) {
    var targetVideoRatio = 0;
    var smoothVideoRatio = 0;
    var videoDuration = 0;
    var videoRaf = 0;

    function computeVideoTarget() {
      var rect = videoScrolly.getBoundingClientRect();
      var maxDist = videoScrolly.offsetHeight - window.innerHeight;
      if (maxDist <= 0) return 0;
      return Math.min(1, Math.max(0, -rect.top / maxDist));
    }

    function applyVideoFrame() {
      videoRaf = 0;
      var diff = targetVideoRatio - smoothVideoRatio;
      if (Math.abs(diff) < 0.0005) {
        smoothVideoRatio = targetVideoRatio;
      } else {
        smoothVideoRatio += diff * 0.22;
      }

      if (videoProgressFill) {
        videoProgressFill.style.transform = 'scaleX(' + smoothVideoRatio.toFixed(4) + ')';
      }

      if (videoDuration > 0 && !introVideo.seeking) {
        var desiredTime = Math.min(videoDuration - 0.001, Math.max(0.001, smoothVideoRatio * videoDuration));
        if (Math.abs(introVideo.currentTime - desiredTime) > 0.016) {
          try {
            introVideo.currentTime = desiredTime;
          } catch (err) {}
        }
      }

      if (Math.abs(targetVideoRatio - smoothVideoRatio) >= 0.0005) {
        videoRaf = requestAnimationFrame(applyVideoFrame);
      }
    }

    function scheduleVideoScrub() {
      targetVideoRatio = computeVideoTarget();
      if (videoCue) {
        videoCue.classList.toggle('is-scrolled', window.scrollY > 24);
      }
      document.body.classList.toggle(
        'in-video-intro',
        videoScrolly.getBoundingClientRect().bottom > window.innerHeight * 0.4
      );
      if (!videoRaf) {
        videoRaf = requestAnimationFrame(applyVideoFrame);
      }
    }

    scheduleVideoScrub();

    function initVideoMetadata() {
      if (introVideo.duration && isFinite(introVideo.duration)) {
        videoDuration = introVideo.duration;
        introVideo.pause();
        scheduleVideoScrub();
      }
    }

    if (introVideo.readyState >= 1) {
      initVideoMetadata();
    } else {
      introVideo.addEventListener('loadedmetadata', initVideoMetadata);
    }

    introVideo.addEventListener('seeked', function () {
      if (Math.abs(targetVideoRatio - smoothVideoRatio) >= 0.0005 && !videoRaf) {
        videoRaf = requestAnimationFrame(applyVideoFrame);
      }
    });

    window.addEventListener('scroll', scheduleVideoScrub, { passive: true });
    window.addEventListener('resize', scheduleVideoScrub, { passive: true });
  }

  /* 1. Sync paper grid metrics (matching Money in Check formula) */
  function syncGrid() {
    var dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100 || 1;
    var snap = function (v) { return Math.round(Math.round(v * dpr) / dpr * 1000) / 1000; };
    var rem = parseFloat(getComputedStyle(root).fontSize) || 10;
    var mobile = window.matchMedia('(max-width: 1080px)').matches;
    var cell = snap(mobile ? window.innerWidth * 0.25 : 20 * rem);
    var pageW = Math.min(window.innerWidth, 172.8 * rem);
    var ox = snap(mobile ? window.innerWidth * 0.125 : (window.innerWidth - pageW) / 2 + 16.4 * rem);
    var oy = snap(cell / 2);
    var line = snap(Math.max(1, Math.round(dpr)) / dpr);
    root.style.setProperty('--g-px', cell + 'px');
    root.style.setProperty('--g-py', cell + 'px');
    root.style.setProperty('--g-ox', ox + 'px');
    root.style.setProperty('--g-oy', oy + 'px');
    root.style.setProperty('--g-line', line + 'px');
  }
  syncGrid();
  window.addEventListener('resize', syncGrid, { passive: true });

  /* 2. Live visitor date & time in magazine meta line */
  var dateEl = document.getElementById('live-date');
  if (dateEl) {
    try {
      var now = new Date();
      var dateStr = new Intl.DateTimeFormat('pt-BR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(now);
      var timeStr = new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit'
      }).format(now);
      dateEl.textContent = dateStr + ', ' + timeStr;
    } catch (err) {
      dateEl.textContent = '2026';
    }
  }

  /* 3. Scroll compass + active nav highlight + manifesto word reveal */
  var compassFill = document.querySelector('.decor__compass-fill');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.header__link'));
  var trackedSections = navLinks
    .map(function (a) {
      var id = a.getAttribute('href').slice(1);
      return { link: a, el: document.getElementById(id) };
    })
    .filter(function (item) { return Boolean(item.el); });

  var manifestoTokens = Array.prototype.slice.call(
    document.querySelectorAll('.intro__paragraph .word, .intro__inline-mark')
  );
  var claimLines = Array.prototype.slice.call(document.querySelectorAll('.claim__line'));

  function onScroll() {
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    var progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;

    if (compassFill) {
      compassFill.style.transform = 'scaleY(' + progress.toFixed(4) + ')';
    }

    /* Active nav link */
    var current = trackedSections[0];
    var probeY = window.innerHeight * 0.35;
    trackedSections.forEach(function (item) {
      if (item.el.getBoundingClientRect().top <= probeY) {
        current = item;
      }
    });
    navLinks.forEach(function (a) { a.classList.remove('header__link--active'); });
    if (current) current.link.classList.add('header__link--active');

    /* Manifesto scrub reveal */
    var intro = document.querySelector('.intro__manifesto');
    if (intro && manifestoTokens.length) {
      var rect = intro.getBoundingClientRect();
      var start = window.innerHeight * 0.85;
      var end = -rect.height * 0.35;
      var ratio = Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
      var activeCount = Math.floor(ratio * manifestoTokens.length);
      manifestoTokens.forEach(function (tok, idx) {
        tok.classList.toggle('is-inked', idx <= activeCount);
      });
    }

    /* Claim reveal */
    claimLines.forEach(function (line) {
      var r = line.getBoundingClientRect();
      line.classList.toggle('is-reveal', r.top < window.innerHeight * 0.72 && r.bottom > 0);
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 4. Subtle green pop on handwritten coordinates */
  var coords = Array.prototype.slice.call(document.querySelectorAll('.coord'));
  if (coords.length) {
    setInterval(function () {
      var pick = coords[Math.floor(Math.random() * coords.length)];
      pick.classList.add('is-pop');
      setTimeout(function () { pick.classList.remove('is-pop'); }, 1100);
    }, 1600);
  }

  /* 5. Showcase slider + zoom dialog */
  var track = document.querySelector('.book__track');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.book__slide-card'));
  var prevBtn = document.querySelector('.book__arrow--prev');
  var nextBtn = document.querySelector('.book__arrow--next');
  var slideIndex = 0;

  function maxSlideIndex() {
    if (!track || !slides.length) return 0;
    var visible = window.innerWidth > 1080 ? 2 : 1;
    return Math.max(0, slides.length - visible);
  }

  function updateSlider() {
    if (!track || !slides.length) return;
    var maxIdx = maxSlideIndex();
    slideIndex = Math.min(slideIndex, maxIdx);
    var gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 24;
    var step = slides[0].getBoundingClientRect().width + gap;
    track.style.transform = 'translateX(' + (-slideIndex * step) + 'px)';
    if (prevBtn) {
      prevBtn.disabled = slideIndex <= 0;
      prevBtn.classList.toggle('is-disabled', slideIndex <= 0);
    }
    if (nextBtn) {
      nextBtn.disabled = slideIndex >= maxIdx;
      nextBtn.classList.toggle('is-disabled', slideIndex >= maxIdx);
    }
  }

  if (prevBtn) prevBtn.addEventListener('click', function () { slideIndex = Math.max(0, slideIndex - 1); updateSlider(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { slideIndex = Math.min(maxSlideIndex(), slideIndex + 1); updateSlider(); });
  window.addEventListener('resize', updateSlider, { passive: true });
  updateSlider();

  /* Zoom overlay */
  var zoomModal = document.getElementById('card-zoom');
  var zoomTag = document.getElementById('zoom-tag');
  var zoomTitle = document.getElementById('zoom-title');
  var zoomBody = document.getElementById('zoom-body');
  var zoomClose = document.getElementById('zoom-close');

  function openZoom(card) {
    if (!zoomModal) return;
    zoomTag.textContent = card.getAttribute('data-zoom-tag') || '';
    zoomTitle.textContent = card.getAttribute('data-zoom-title') || '';
    zoomBody.textContent = card.getAttribute('data-zoom-body') || '';
    zoomModal.classList.add('is-open');
    zoomModal.setAttribute('aria-hidden', 'false');
    if (zoomClose) zoomClose.focus();
  }

  function closeZoom() {
    if (!zoomModal) return;
    zoomModal.classList.remove('is-open');
    zoomModal.setAttribute('aria-hidden', 'true');
  }

  slides.forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      openZoom(card);
    });
    card.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('a')) {
        e.preventDefault();
        openZoom(card);
      }
    });
  });
  if (zoomClose) zoomClose.addEventListener('click', closeZoom);
  if (zoomModal) {
    zoomModal.addEventListener('click', function (e) {
      if (e.target === zoomModal) closeZoom();
    });
  }

  /* 6. Language Overlay */
  var langBtn = document.querySelector('.header__lang');
  var langOverlay = document.getElementById('language');
  var langClose = document.getElementById('lang-close');
  var langItems = Array.prototype.slice.call(document.querySelectorAll('.language__item'));
  var langLevel = document.getElementById('lang-level');

  function openLang() {
    if (!langOverlay) return;
    langOverlay.classList.add('is-open');
    langOverlay.setAttribute('aria-hidden', 'false');
    if (langBtn) langBtn.setAttribute('aria-expanded', 'true');
    if (langClose) langClose.focus();
  }

  function closeLang() {
    if (!langOverlay) return;
    langOverlay.classList.remove('is-open');
    langOverlay.setAttribute('aria-hidden', 'true');
    if (langBtn) {
      langBtn.setAttribute('aria-expanded', 'false');
      langBtn.focus();
    }
  }

  if (langBtn) langBtn.addEventListener('click', openLang);
  if (langClose) langClose.addEventListener('click', closeLang);

  langItems.forEach(function (item) {
    item.addEventListener('click', function () {
      langItems.forEach(function (el) {
        el.classList.remove('language__item--active');
        el.classList.add('language__item--ghost');
      });
      item.classList.add('language__item--active');
      item.classList.remove('language__item--ghost');
      if (langLevel) {
        langLevel.textContent = item.getAttribute('data-note') || '';
      }
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeLang();
      closeZoom();
    }
  });

  /* 7. Polaroid tap toggle on mobile */
  var polaroids = Array.prototype.slice.call(document.querySelectorAll('.author__polaroid'));
  polaroids.forEach(function (pol) {
    pol.addEventListener('click', function () {
      pol.classList.toggle('is-colored');
    });
  });

  /* 8. Contact Form 2.4s green progress sweep */
  var form = document.querySelector('.book__form');
  if (form) {
    var input = form.querySelector('.book__input');
    var status = form.querySelector('.book__status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!input || !input.value.trim()) {
        input.focus();
        return;
      }
      if (form.classList.contains('is-submitting') || form.classList.contains('is-sent')) return;
      form.classList.add('is-submitting');
      setTimeout(function () {
        form.classList.remove('is-submitting');
        form.classList.add('is-sent');
        if (status) status.textContent = 'Contato registrado. Obrigado!';
      }, 2400);
    });
  }
})();
