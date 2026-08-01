/* =====================================================================
   OVERWATCH TALLY — script.js
   Single namespace, named init functions, everything feature-detected.
   Degrades to a fully readable static page with no JS, no GSAP,
   no video files, or prefers-reduced-motion.
   ===================================================================== */
(function () {
  'use strict';

  var OT = {
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    hasGsap: typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined',
    hasLenis: typeof window.Lenis !== 'undefined',
    lenis: null,
    mm: null,
    navH: 76
  };

  function isDesktop() { return window.innerWidth >= 900; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  if (OT.hasGsap) { gsap.registerPlugin(ScrollTrigger); }

  /* ---------- keyframe helpers (telemetry rail + hero readout) ---------- */
  function interp(frames) {
    // frames: [[progress, number], ...] sorted — linear interpolation
    return function (p) {
      if (p <= frames[0][0]) return frames[0][1];
      for (var i = 1; i < frames.length; i++) {
        if (p <= frames[i][0]) {
          var a = frames[i - 1], b = frames[i];
          var t = (p - a[0]) / (b[0] - a[0] || 1);
          return a[1] + (b[1] - a[1]) * t;
        }
      }
      return frames[frames.length - 1][1];
    };
  }
  function steps(frames) {
    // frames: [[progress, string], ...] — step function
    return function (p) {
      var v = frames[0][1];
      for (var i = 0; i < frames.length; i++) {
        if (p >= frames[i][0]) v = frames[i][1];
      }
      return v;
    };
  }
  function fmtClock(mins) {
    var h = Math.floor(mins / 60), m = Math.floor(mins % 60);
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }
  function setVal(el, text) {
    // swap with a fast cross-fade that holds during rapid scrubbing;
    // fixed-width tabular mono prevents reflow
    if (!el || el.textContent === text) return;
    el.classList.add('is-tick');
    clearTimeout(el._tickTimer);
    el._tickTimer = setTimeout(function () { el.classList.remove('is-tick'); }, 140);
    el.textContent = text;
  }

  /* video readiness with timeout fallback to poster */
  function loadVideo(video, timeout) {
    return new Promise(function (resolve) {
      if (!video) { resolve(false); return; }
      if (video.readyState >= 1 && video.duration) { resolve(true); return; }
      var done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        resolve(ok && !!video.duration);
      }
      video.addEventListener('loadedmetadata', function () { finish(true); }, { once: true });
      video.addEventListener('error', function () { finish(false); }, { once: true });
      var src = video.querySelector('source');
      if (src) src.addEventListener('error', function () {
        // a source error can come from an ABORTED fetch when load() restarts
        // selection — only fail once the element has truly given up
        setTimeout(function () {
          if (video.readyState >= 1) { finish(true); }
          else if (video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) { finish(false); }
          // otherwise still selecting/fetching — loadedmetadata or timeout decides
        }, 0);
      });
      // restart resource selection so a preload fetch that failed BEFORE init
      // fires fresh error events instead of stalling to the timeout
      try { video.load(); } catch (e) { finish(false); }
      setTimeout(function () { finish(video.readyState >= 1); }, timeout || 4000);
    });
  }
  function hideVideo(video) { if (video) video.classList.add('is-hidden'); }

  /* ---------- init functions ---------- */

  function initReducedMotion() {
    if (OT.reduced) document.documentElement.classList.add('reduced-motion');
  }

  function initLenis() {
    if (OT.reduced || !OT.hasLenis) return;
    OT.lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 1,
      smoothWheel: true,
      smoothTouch: false,
      syncTouch: false
    });
    if (OT.hasGsap) {
      OT.lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (time) { OT.lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      (function raf(time) { OT.lenis.raf(time); requestAnimationFrame(raf); })(0);
    }
  }

  function onScrollY(fn) {
    // unified scroll-position listener for Lenis or native scroll
    if (OT.lenis) {
      OT.lenis.on('scroll', function (e) { fn(e.scroll); });
    } else {
      window.addEventListener('scroll', function () { fn(window.scrollY); }, { passive: true });
    }
    fn(window.scrollY);
  }

  function setBackgroundInert(on) {
    // keep obscured page content out of the tab order while the menu is open
    ['main', '.footer', '#rail'].forEach(function (sel) {
      var el = $(sel);
      if (el) { try { el.inert = on; } catch (e) { /* inert unsupported — overlay still covers */ } }
    });
  }

  function initNav() {
    var nav = $('#nav');
    if (!nav) return;
    OT.navH = nav.offsetHeight || 76;
    onScrollY(function (y) { nav.classList.toggle('is-solid', y > 80); });

    var burger = $('#nav-burger');
    var menu = $('#mobile-menu');
    if (!burger || !menu) return;

    function openMenu() {
      menu.hidden = false;
      requestAnimationFrame(function () { menu.classList.add('is-open'); });
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Close menu');
      nav.classList.add('is-menu-open');
      document.body.style.overflow = 'hidden';
      setBackgroundInert(true);
      if (OT.lenis) OT.lenis.stop();
    }
    function closeMenu(returnFocus) {
      if (!menu.classList.contains('is-open')) return;
      menu.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Open menu');
      nav.classList.remove('is-menu-open');
      document.body.style.overflow = '';
      setBackgroundInert(false);
      if (OT.lenis) OT.lenis.start();
      if (returnFocus !== false) burger.focus();
      setTimeout(function () { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 380);
    }
    OT.closeMenu = closeMenu;
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      open ? closeMenu() : openMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') closeMenu();
    });
    $$('a', menu).forEach(function (a) {
      a.addEventListener('click', function () { closeMenu(false); });
    });
  }

  function initAnchors() {
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        if (id.length < 2) return;
        var target = $(id);
        if (!target) return;
        e.preventDefault();
        if (OT.closeMenu) OT.closeMenu(false);
        if (OT.lenis) {
          OT.lenis.scrollTo(target, { offset: -(OT.navH + 16), duration: 1.4 });
        } else {
          target.scrollIntoView({ behavior: OT.reduced ? 'auto' : 'smooth' });
        }
        // move the sequential-focus starting point with the scroll (skip link included)
        if (!/^(?:a|button|input|select|textarea)$/i.test(target.tagName)) {
          target.setAttribute('tabindex', '-1');
        }
        target.focus({ preventScroll: true });
      });
    });
  }

  function initWordSplit() {
    // split headline lines into words (never characters) for kinetic reveals
    if (!OT.hasGsap || OT.reduced) return;
    $$('[data-split]').forEach(function (line) {
      var words = line.textContent.trim().split(/\s+/);
      line.innerHTML = words.map(function (w) {
        return '<span class="word"><span class="word-inner">' + w + '</span></span>';
      }).join(' ');
    });
    // one reveal per heading block, staggered across all of its words
    var blocks = [];
    $$('[data-split]').forEach(function (line) {
      var block = line.closest('h1, h2, h3') || line;
      if (blocks.indexOf(block) === -1) blocks.push(block);
    });
    blocks.forEach(function (block) {
      var targets = $$('.word-inner', block);
      if (!targets.length) return;
      if (block.closest('.hero')) {
        gsap.from(targets, {
          y: '110%', duration: 1, ease: 'power3.out', stagger: 0.06, delay: 0.25
        });
      } else {
        gsap.from(targets, {
          y: '110%', duration: 0.9, ease: 'power3.out', stagger: 0.06,
          scrollTrigger: { trigger: block, start: 'top 86%', once: true }
        });
      }
    });
  }

  function initReveals() {
    if (!OT.hasGsap || OT.reduced) return;
    $$('[data-reveal]').forEach(function (el) {
      gsap.from(el, {
        y: 32, opacity: 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });
  }

  function initPillarReveals() {
    if (!OT.hasGsap || OT.reduced) return;
    $$('[data-reveal-group]').forEach(function (group) {
      var items = Array.prototype.slice.call(group.children);
      if (!items.length) return;
      gsap.from(items, {
        y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12,
        scrollTrigger: { trigger: group, start: 'top 85%', once: true }
      });
    });
  }

  /* Hero readout keyframes — dawn feeding, local to the hero scrub */
  var heroRO = {
    bunk: interp([[0, 0], [1, 1240]]),
    troughPct: interp([[0, 82], [1, 78]]),
    troughTemp: interp([[0, 52], [1, 54]]),
    gate: steps([[0, 'CLOSED 05:41'], [0.35, 'OPEN 06:14']]),
    truck: steps([[0, 'IDLE · BARN'], [0.2, 'MOVING · PEN 4→6']])
  };
  function updateHeroReadout(p) {
    var q = function (n, s) { return Math.round(n / s) * s; };
    setVal($('[data-ro="bunk"]'), q(heroRO.bunk(p), 20).toLocaleString('en-US') + ' lb dispensed');
    setVal($('[data-ro="trough"]'), Math.round(heroRO.troughPct(p)) + '% · ' + Math.round(heroRO.troughTemp(p)) + '°F');
    setVal($('[data-ro="gate"]'), heroRO.gate(p));
    setVal($('[data-ro="truck"]'), heroRO.truck(p));
  }

  function playLoop(video) {
    video.loop = true;
    video.muted = true;
    var p = video.play();
    if (p && p.catch) p.catch(function () { /* poster remains */ });
  }
  function allowMotionMedia() {
    return !(navigator.connection || {}).saveData;
  }

  function initHeroScrub() {
    // client direction: the dawn film plays immediately on load (no scrub, no pin)
    var hero = $('.hero');
    var video = $('[data-video="scene-1"]');
    if (!hero) return;
    if (OT.reduced) { hideVideo(video); return; }

    function readoutOnScroll() {
      if (!OT.hasGsap) return;
      ScrollTrigger.create({
        trigger: hero, start: 'top top', end: 'bottom 40%', scrub: true,
        onUpdate: function (self) { updateHeroReadout(self.progress); }
      });
    }

    if (!video || !allowMotionMedia()) { readoutOnScroll(); return; }

    video.setAttribute('preload', 'auto');
    loadVideo(video, 4000).then(function (ok) {
      if (!ok) { hideVideo(video); readoutOnScroll(); return; }
      playLoop(video);
      // the live readout tracks the film in real time, not the scroll
      video.addEventListener('timeupdate', function () {
        if (video.duration) updateHeroReadout(video.currentTime / video.duration);
      });
    });
  }

  function initStatCounters() {
    if (!OT.hasGsap || OT.reduced) return;
    $$('[data-count]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count'));
      if (isNaN(target)) return;
      var obj = { v: 0 };
      el.textContent = '0';
      gsap.to(obj, {
        v: target, duration: 1.4, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onUpdate: function () { el.textContent = Math.round(obj.v).toLocaleString('en-US'); }
      });
    });
  }

  function initStickySteps() {
    var section = $('.how');
    if (!section) return;
    var stepsWrap = $('.how__steps', section);
    var stepEls = $$('.step', section);
    var video = $('[data-video="scene-2"]');
    if (!stepEls.length) return;

    if (OT.reduced) { hideVideo(video); return; }

    // client direction: the clip loops quietly while in view instead of scrubbing
    if (video && allowMotionMedia()) {
      loadVideo(video, 6000).then(function (ok) {
        if (!ok) { hideVideo(video); return; }
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) { playLoop(video); }
              else { video.pause(); }
            });
          }, { threshold: 0.25 });
          io.observe(video);
        } else {
          playLoop(video);
        }
      });
    }

    if (!OT.hasGsap || !OT.mm) return;
    OT.mm.add('(min-width: 900px)', function () {
      stepsWrap.classList.add('is-enhanced');
      function setActive(i) {
        stepEls.forEach(function (el, j) { el.classList.toggle('is-active', i === j); });
      }
      setActive(0);
      stepEls.forEach(function (el, i) {
        ScrollTrigger.create({
          trigger: el, start: 'top 55%', end: 'bottom 55%',
          onToggle: function (self) { if (self.isActive) setActive(i); }
        });
      });
      return function () { stepsWrap.classList.remove('is-enhanced'); };
    });
  }

  function initFieldStill() {
    // client direction: the aerial stays a still frame — poster only, no playback
    hideVideo($('[data-video="scene-3"]'));
  }

  function initBandWipes() {
    // navy/paper bands meet with a scroll-driven clip-path wipe (768px and up)
    if (!OT.hasGsap || OT.reduced || !OT.mm) return;
    OT.mm.add('(min-width: 768px)', function () {
      var strips = [];
      $$('[data-wipe]').forEach(function (section) {
        var color = section.getAttribute('data-wipe');
        if (color !== 'navy' && color !== 'paper') return;
        var strip = document.createElement('div');
        strip.className = 'wipe wipe--' + color;
        strip.setAttribute('aria-hidden', 'true');
        strip.style.clipPath = 'inset(0 0 0 0)';
        section.prepend(strip);
        strips.push(strip);
        gsap.to(strip, {
          clipPath: 'inset(0 0 0 100%)', ease: 'none',
          scrollTrigger: { trigger: section, start: 'top 94%', end: 'top 45%', scrub: true }
        });
      });
      return function () {
        strips.forEach(function (s) { if (s.parentNode) s.parentNode.removeChild(s); });
      };
    });
  }

  /* Telemetry rail — the one bold move. Keyframed against full-page scroll. */
  var railKF = {
    clock: interp([[0, 340], [1, 620]]),                       // 05:40 → 10:20
    bunk: interp([[0, 0], [0.16, 1240], [0.5, 2480], [0.85, 3720], [1, 3720]]),
    troughPct: interp([[0, 82], [0.3, 74], [0.62, 68], [0.78, 71], [1, 76]]),
    gate: steps([
      [0, 'CLOSED'], [0.08, 'OPEN 06:14'], [0.3, 'CLOSED 07:02'],
      [0.58, 'OPEN 08:40'], [0.82, 'CLOSED 08:47']
    ]),
    truck: steps([
      [0, 'PARKED'], [0.06, 'PEN 4→6'], [0.3, 'PEN 6→9'],
      [0.55, 'BARN'], [0.8, 'PARKED']
    ])
  };

  function initTelemetryRail() {
    var rail = $('#rail');
    if (!rail) return;
    document.body.classList.add('has-rail');
    var els = {
      clock: $('[data-rail="clock"]', rail),
      bunk: $('[data-rail="bunk"]', rail),
      trough: $('[data-rail="trough"]', rail),
      gate: $('[data-rail="gate"]', rail),
      truck: $('[data-rail="truck"]', rail),
      dot: $('.rail__dot', rail),
      dashClock: $('[data-dash="clock"]')
    };
    var q = function (n, s) { return Math.round(n / s) * s; };

    function update(p) {
      p = Math.min(Math.max(p, 0), 1);
      var clock = fmtClock(railKF.clock(p));
      setVal(els.clock, clock);
      if (els.dashClock) setVal(els.dashClock, clock);
      setVal(els.bunk, q(railKF.bunk(p), 20).toLocaleString('en-US') + ' lb');
      setVal(els.trough, Math.round(railKF.troughPct(p)) + '%');
      setVal(els.gate, railKF.gate(p));
      setVal(els.truck, railKF.truck(p));
      if (els.dot) els.dot.style.top = (p * 100).toFixed(2) + '%';
    }

    // the mobile bottom bar shows two readouts — assign before any early return
    // so reduced-motion users still get static values
    var items = $$('.rail__item', rail);
    items.forEach(function (el, i) { el.classList.toggle('is-shown', i < 2); });

    if (OT.reduced) { update(0.35); return; }

    onScrollY(function (y) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      update(max > 0 ? y / max : 0);
    });

    var pair = 0;
    setInterval(function () {
      if (window.innerWidth >= 900) return;
      pair = (pair + 1) % 2;
      items.forEach(function (el, i) {
        el.classList.toggle('is-shown', Math.floor(i / 2) === pair);
      });
    }, 4000);
  }

  function initDashboardTick() {
    // one live-looking value on a slow interval
    var el = $('[data-dash="rate"]');
    if (!el || OT.reduced) return;
    var v = 412;
    setInterval(function () {
      var drift = (Math.random() * 14 - 7);
      v = Math.min(428, Math.max(396, v + drift));
      el.textContent = String(Math.round(v));
    }, 2600);
  }

  function initFaq() {
    $$('details.faq__item').forEach(function (details) {
      var summary = $('summary', details);
      var body = $('.faq__body', details);
      if (!summary || !body) return;
      if (OT.reduced || !body.animate) return; // native toggle
      summary.addEventListener('click', function (e) {
        e.preventDefault();
        if (details.open) {
          var h = body.scrollHeight;
          var anim = body.animate(
            [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
            { duration: 260, easing: 'ease-out' }
          );
          anim.onfinish = function () { details.open = false; };
        } else {
          details.open = true;
          var h2 = body.scrollHeight;
          body.animate(
            [{ height: '0px', opacity: 0 }, { height: h2 + 'px', opacity: 1 }],
            { duration: 300, easing: 'ease-out' }
          );
        }
      });
    });
  }

  function initResizeHandler() {
    if (!OT.hasGsap) return;
    var timer;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var nav = $('#nav');
        if (nav) OT.navH = nav.offsetHeight || OT.navH;
        ScrollTrigger.refresh();
      }, 250);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    }
  }

  function init() {
    initReducedMotion();
    if (OT.hasGsap && !OT.reduced) OT.mm = gsap.matchMedia();
    initLenis();
    initNav();
    initAnchors();
    initWordSplit();
    initReveals();
    initPillarReveals();
    initHeroScrub();
    initStatCounters();
    initStickySteps();
    initFieldStill();
    initBandWipes();
    initTelemetryRail();
    initDashboardTick();
    initFaq();
    initResizeHandler();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
