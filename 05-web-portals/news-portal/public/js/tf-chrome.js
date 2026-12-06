(function () {
  function enforceAuthGate() {
    try {
      var loc = window.location;
      if (!loc) return;
      var host = String(loc.hostname || '').toLowerCase();
      var search = String(loc.search || '');
      var forceCheck = search.indexOf('enforce_auth=1') !== -1;
      var isProdTf = (host === 'tfunions.com' || host.endsWith('.tfunions.com')) && host !== 'auth.tfunions.com';
      if (!isProdTf && !forceCheck) return;
      if (host === 'auth.tfunions.com') return;

      var hasHint = /(?:^|;\s*)tf_user_hint=/.test(document.cookie || '');
      var hasLocal = false;
      try {
        hasLocal = Boolean(localStorage.getItem('tf_sso_user'));
      } catch (_) {}

      if (!hasHint && !hasLocal) {
        document.documentElement.style.visibility = 'hidden';
        loc.replace('https://auth.tfunions.com/?redirect_to=' + encodeURIComponent(loc.href));
      }
    } catch (_) {}
  }
  enforceAuthGate();

  var savedTheme = null;
  try {
    savedTheme = localStorage.getItem('tf-theme');
  } catch (_) {}
  if (savedTheme === 'light' || savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  function isDarkNow() {
    var cur = document.documentElement.getAttribute('data-theme');
    var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return cur ? cur === 'dark' : sysDark;
  }

  function syncThemeButtons() {
    var dark = isDarkNow();
    var ar = (document.documentElement.lang || '').toLowerCase().indexOf('ar') === 0;
    document.querySelectorAll('[data-tf-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      btn.setAttribute('aria-label', dark
        ? (ar ? 'التبديل إلى الوضع الفاتح' : 'Switch to light theme')
        : (ar ? 'التبديل إلى الوضع الداكن' : 'Switch to dark theme'));
      var sun = btn.querySelector('.tf-icon-sun, [data-icon-sun]');
      var moon = btn.querySelector('.tf-icon-moon, [data-icon-moon]');
      if (sun) sun.removeAttribute('style');
      if (moon) moon.removeAttribute('style');
    });
  }

  window.tfToggleTheme = function () {
    var next = isDarkNow() ? 'light' : 'dark';
    document.documentElement.classList.add('tf-theme-switching');
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('tf-theme', next);
    } catch (_) {}
    syncThemeButtons();
    void document.documentElement.offsetHeight;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        document.documentElement.classList.remove('tf-theme-switching');
      });
    });
  };

  var ALLOWED_EVENTS = {
    signup: true,
    signin: true,
    idea_submit: true,
    volunteer_apply: true,
    donation_receipt: true,
    certificate_verify: true,
  };

  window.tfTrack = function (eventName, props) {
    try {
      if (navigator && navigator.doNotTrack === '1') return;
      if (!ALLOWED_EVENTS[eventName]) return;
      if (window.umami && typeof window.umami.track === 'function') {
        window.umami.track(eventName, props || {});
      }
    } catch (_) {}
  };

  var PORTALS = [
    {
      host: 'www.tfunions.com',
      title: 'TF Unions',
      titleAr: 'TF Unions (الرئيسية)',
      desc: 'Home, About, Team & Open Ledger',
      descAr: 'الرئيسية، عن الاتحاد، الفريق والميزانية',
      url: 'https://www.tfunions.com/',
    },
    {
      host: 'news.tfunions.com',
      title: 'TF News',
      titleAr: 'TF News · المنح والأخبار',
      desc: 'Scholarships, competitions & admissions',
      descAr: 'المنح الدراسية والمسابقات والقبول الجامعي',
      url: 'https://news.tfunions.com/',
    },
    {
      host: 'guides.tfunions.com',
      title: 'TF Guides',
      titleAr: 'TF Guides · الأدلة وزين',
      desc: '158 study guides, roadmaps & Zain AI',
      descAr: '١٥٨ دليل دراسة ومسارات والمستشار زين',
      url: 'https://guides.tfunions.com/',
    },
    {
      host: 'connect.tfunions.com',
      title: 'TF Connect',
      titleAr: 'TF Connect · الفصول',
      desc: '27-governorate chapters & study circles',
      descAr: 'فصول المحافظات الـ ٢٧ وحلقات الدراسة',
      url: 'https://connect.tfunions.com/',
    },
    {
      host: 'verify.tfunions.com',
      title: 'TF Verify',
      titleAr: 'TF Verify · الشهادات',
      desc: 'Volunteer certificates verification',
      descAr: 'التحقق من شهادات المتطوعين',
      url: 'https://verify.tfunions.com/',
    },
  ];

  var GOV_NAMES = [
    ['Cairo', 'القاهرة'],
    ['Giza', 'الجيزة'],
    ['Qalyubia', 'القليوبية'],
    ['Alexandria', 'الإسكندرية'],
    ['Beheira', 'البحيرة'],
    ['Matrouh', 'مطروح'],
    ['Dakahlia', 'الدقهلية'],
    ['Sharqia', 'الشرقية'],
    ['Gharbia', 'الغربية'],
    ['Monufia', 'المنوفية'],
    ['Kafr El-Sheikh', 'كفر الشيخ'],
    ['Damietta', 'دمياط'],
    ['Ismailia', 'الإسماعيلية'],
    ['Port Said', 'بورسعيد'],
    ['Suez', 'السويس'],
    ['North Sinai', 'شمال سيناء'],
    ['South Sinai', 'جنوب سيناء'],
    ['Fayoum', 'الفيوم'],
    ['Beni Suef', 'بني سويف'],
    ['Minya', 'المنيا'],
    ['Assiut', 'أسيوط'],
    ['Sohag', 'سوهاج'],
    ['Qena', 'قنا'],
    ['Luxor', 'الأقصر'],
    ['Aswan', 'أسوان'],
    ['Red Sea', 'البحر الأحمر'],
    ['New Valley', 'الوادي الجديد'],
  ];

  var ITEMS = [
    { label: 'Opportunities & Scholarships (TF News)', ar: 'الفرص والمنح الدراسية', url: 'https://news.tfunions.com/', cat: 'Opportunities' },
    { label: '12-Month Prep Calendar', ar: 'تقويم الاستعداد للمنح ١٢ شهراً', url: 'https://news.tfunions.com/calendar', cat: 'Opportunities' },
    { label: 'Egyptian & Global Universities Directory', ar: 'دليل الجامعات المصرية والعالمية', url: 'https://news.tfunions.com/study/universities', cat: 'Opportunities' },
    { label: 'Bulletins & Closing Deadlines', ar: 'النشرات والمواعيد النهائية', url: 'https://news.tfunions.com/bulletins', cat: 'Opportunities' },
    { label: 'Interactive Research & Olympiad Roadmaps (TF Guides)', ar: 'الأدلة والمسارات التفاعلية', url: 'https://guides.tfunions.com/', cat: 'Guides' },
    { label: 'ISEF Complete Research Blueprint', ar: 'دليل البحث العلمي ISEF', url: 'https://guides.tfunions.com/guides/isef-blueprint', cat: 'Guides' },
    { label: 'Egyptian Olympiad in Informatics (EOI) Roadmap', ar: 'مسار أولمبياد المعلوماتية المصري', url: 'https://guides.tfunions.com/guides/ioi-informatics', cat: 'Guides' },
    { label: 'Ask Bilingual AI Advisor (AR + EN)', ar: 'اسأل المستشار الذكي', url: 'https://guides.tfunions.com/ask', cat: 'Guides' },
    { label: '5-Tap Blind-Spot Radar', ar: 'رادار النقاط العمياء', url: 'https://guides.tfunions.com/blind-spots', cat: 'Guides' },
    { label: 'Myth vs. Reality Wiki', ar: 'خرافات وحقائق القبول', url: 'https://guides.tfunions.com/myths', cat: 'Guides' },
    { label: 'Verified Resource Vault', ar: 'مكتبة الموارد الموثقة', url: 'https://guides.tfunions.com/vault', cat: 'Guides' },
    { label: '27-Governorate Chapters Atlas (TF Connect)', ar: 'فصول المحافظات الـ ٢٧', url: 'https://connect.tfunions.com/', cat: 'Chapters' },
    { label: 'Launch / Propose a Governorate Chapter', ar: 'أطلق فصلاً في محافظتك', url: 'https://connect.tfunions.com/propose', cat: 'Chapters' },
    { label: 'Foundation Home (EN)', ar: 'الرئيسية بالإنجليزية', url: 'https://www.tfunions.com/', cat: 'About & Ledger' },
    { label: 'Foundation Home (العربية)', ar: 'الصفحة الرئيسية للاتحاد', url: 'https://www.tfunions.com/ar/', cat: 'About & Ledger' },
    { label: 'Open Financial Ledger (EGP Public Audit)', ar: 'السجل المالي المفتوح', url: 'https://www.tfunions.com/transparency', cat: 'About & Ledger' },
    { label: 'Student Idea Incubator', ar: 'حاضنة أفكار الطلاب', url: 'https://www.tfunions.com/ideas', cat: 'About & Ledger' },
    { label: 'Team & Season 1–2 Directory', ar: 'دليل الفريق والمواسم', url: 'https://www.tfunions.com/team', cat: 'About & Ledger' },
    { label: 'Volunteer with TF Unions', ar: 'تطوّع معنا', url: 'https://www.tfunions.com/volunteer', cat: 'About & Ledger' },
    { label: 'State of Egyptian Youth 2026 Report', ar: 'تقرير حالة الشباب المصري ٢٠٢٦', url: 'https://www.tfunions.com/report-2026', cat: 'About & Ledger' },
    { label: 'Non-Profit Charter & Bylaws', ar: 'ميثاق الاتحاد غير الهادف للربح', url: 'https://www.tfunions.com/about#charter', cat: 'About & Ledger' },
    { label: 'Support TF Unions Infrastructure', ar: 'ادعم البنية التحتية للاتحاد', url: 'https://www.tfunions.com/transparency#support', cat: 'About & Ledger' },
    { label: 'Verify a Certificate (TF Verify)', ar: 'التحقق من شهادة رسمية', url: 'https://verify.tfunions.com/', cat: 'Verify' },
    { label: 'TF Passport Single Sign-On', ar: 'جواز الدخول الموحد', url: 'https://auth.tfunions.com/', cat: 'Account' },
    { label: 'Team Operations Dashboard', ar: 'لوحة عمليات الفريق', url: 'https://dashboard.tfunions.com/', cat: 'Account' },
  ].concat(
    GOV_NAMES.map(function (g) {
      return {
        label: g[0] + ' Chapter (' + g[1] + ')',
        ar: 'فرع ' + g[1] + ' (' + g[0] + ')',
        url: 'https://connect.tfunions.com/?gov=' + encodeURIComponent(g[0]),
        cat: 'Governorate',
      };
    })
  );

  var remoteNewsLoaded = false;
  var remoteNewsLoading = false;

  function loadNewsSearchIndex() {
    if (remoteNewsLoaded || remoteNewsLoading) return;
    remoteNewsLoading = true;
    var indexUrl = window.location.hostname === 'news.tfunions.com'
      ? '/search-index.json'
      : 'https://news.tfunions.com/search-index.json';
    fetch(indexUrl, { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (arr) {
        if (!Array.isArray(arr)) return;
        remoteNewsLoaded = true;
        var seenUrls = {};
        ITEMS.forEach(function (it) { seenUrls[it.url] = true; });
        arr.slice(0, 120).forEach(function (entry) {
          if (!entry || !entry.t || entry.t.indexOf('???') !== -1 || !entry.u) return;
          var fullUrl = entry.u.indexOf('http') === 0 ? entry.u : 'https://news.tfunions.com' + entry.u;
          if (seenUrls[fullUrl]) return;
          seenUrls[fullUrl] = true;
          ITEMS.push({
            label: entry.t,
            ar: entry.x || entry.k || 'TF News',
            url: fullUrl,
            cat: entry.k || 'Opportunity',
          });
        });
        if (backdrop && backdrop.classList.contains('is-open') && inputEl) {
          filterAndRender(inputEl.value);
        }
      })
      .catch(function () {});
  }

  var backdrop = null;
  var inputEl = null;
  var listEl = null;
  var filtered = ITEMS.slice(0, 24);
  var activeIdx = 0;

  function isRtlPage() {
    return document.documentElement.dir === 'rtl' ||
      (document.documentElement.lang || '').toLowerCase().indexOf('ar') === 0;
  }

  function renderList() {
    if (!listEl) return;
    listEl.innerHTML = '';
    var ar = isRtlPage();
    if (!filtered.length) {
      var empty = document.createElement('div');
      empty.style.padding = '1rem';
      empty.style.fontSize = '0.875rem';
      empty.style.color = 'var(--tf-text-muted)';
      empty.textContent = ar
        ? 'لا توجد نتائج مطابقة في منصات الاتحاد.'
        : 'No matching TF Unions destination.';
      listEl.appendChild(empty);
      return;
    }
    filtered.slice(0, 30).forEach(function (item, idx) {
      var a = document.createElement('a');
      a.className = 'tf-cmd-item';
      a.href = item.url;
      a.setAttribute('role', 'option');
      a.setAttribute('aria-selected', idx === activeIdx ? 'true' : 'false');
      var title = document.createElement('span');
      title.textContent = ar && item.ar ? item.ar : item.label;
      var cat = document.createElement('span');
      cat.className = 'tf-cmd-item__cat';
      cat.textContent = item.cat;
      a.appendChild(title);
      a.appendChild(cat);
      listEl.appendChild(a);
    });
  }

  function filterAndRender(rawVal) {
    var q = String(rawVal || '').trim();
    var ql = q.toLowerCase();
    var results = ql
      ? ITEMS.filter(function (i) {
          return i.label.toLowerCase().indexOf(ql) !== -1 ||
            (i.ar && i.ar.toLowerCase().indexOf(ql) !== -1) ||
            i.cat.toLowerCase().indexOf(ql) !== -1;
        })
      : ITEMS.slice(0, 22);

    var serialMatch = q.toUpperCase().match(/^TFU-\d{4}-[A-Z0-9]{2,12}$/);
    if (serialMatch) {
      var code = serialMatch[0];
      results = [{
        label: 'Verify certificate ' + code + ' on TF Verify',
        ar: 'التحقق من الشهادة ' + code + ' عبر TF Verify',
        url: 'https://verify.tfunions.com/?code=' + encodeURIComponent(code),
        cat: 'Serial',
      }].concat(results);
    }

    filtered = results.slice(0, 30);
    activeIdx = 0;
    renderList();
  }

  function ensurePalette() {
    if (backdrop) return;
    var ar = isRtlPage();
    backdrop = document.createElement('div');
    backdrop.id = 'tf-cmd-palette';
    backdrop.className = 'tf-cmd-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', ar ? 'البحث السريع في الاتحاد' : 'Jump across TF Unions');

    var dialog = document.createElement('div');
    dialog.className = 'tf-cmd-dialog';

    inputEl = document.createElement('input');
    inputEl.type = 'search';
    inputEl.className = 'tf-cmd-input';
    inputEl.placeholder = ar
      ? 'ابحث عن المنح، الأدلة، المحافظات الـ ٢٧، أو رقم شهادة TFU-... (Esc للإغلاق)'
      : 'Search opportunities, guides, 27 governorates, or TFU-YYYY-... (Esc to close)';
    inputEl.setAttribute('aria-label', ar ? 'ابحث في TF Unions' : 'Search TF Unions');

    listEl = document.createElement('div');
    listEl.className = 'tf-cmd-list';
    listEl.setAttribute('role', 'listbox');

    dialog.appendChild(inputEl);
    dialog.appendChild(listEl);
    backdrop.appendChild(dialog);
    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closePalette();
    });

    inputEl.addEventListener('input', function () {
      filterAndRender(inputEl.value);
    });

    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) activeIdx = (activeIdx + 1) % filtered.length;
        renderList();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
        renderList();
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        window.location.href = filtered[activeIdx].url;
      } else if (e.key === 'Escape') {
        closePalette();
      }
    });
  }

  function openPalette() {
    ensurePalette();
    loadNewsSearchIndex();
    inputEl.value = '';
    filterAndRender('');
    backdrop.classList.add('is-open');
    setTimeout(function () {
      inputEl.focus();
    }, 10);
  }

  function closePalette() {
    if (backdrop) backdrop.classList.remove('is-open');
  }

  window.tfOpenCommandPalette = openPalette;

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    var isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop && backdrop.classList.contains('is-open')) closePalette();
      else openPalette();
    } else if (!isInput && e.key === '/') {
      // Allow portals with a dedicated #docs-search or #serial-input to retain '/' focus
      var localSlash = document.getElementById('docs-search') || document.getElementById('serial-input');
      if (localSlash) return;
      e.preventDefault();
      openPalette();
    } else if (e.key === 'Escape') {
      if (backdrop && backdrop.classList.contains('is-open')) {
        closePalette();
      }
      closeAllSwitchers();
    }
  });

  function closeAllSwitchers() {
    document.querySelectorAll('[data-tf-switcher]').forEach(function (wrap) {
      var btn = wrap.querySelector('[data-tf-switcher-btn]');
      var menu = wrap.querySelector('.tf-switcher-menu');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      if (menu) menu.classList.remove('is-open');
    });
  }

  function initSwitchers() {
    var ar = isRtlPage();
    var host = (window.location && window.location.hostname) || '';
    document.querySelectorAll('[data-tf-switcher]').forEach(function (wrap) {
      if (wrap.dataset.tfInit) return;
      wrap.dataset.tfInit = '1';
      wrap.classList.add('tf-switcher-wrap');

      var btn = wrap.querySelector('[data-tf-switcher-btn]');
      if (!btn) return;
      btn.setAttribute('aria-haspopup', 'true');
      btn.setAttribute('aria-expanded', 'false');

      var menu = wrap.querySelector('.tf-switcher-menu');
      if (!menu) {
        menu = document.createElement('div');
        menu.className = 'tf-switcher-menu';
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', ar ? 'منصات TF Unions' : 'TF Unions Portals');
        PORTALS.forEach(function (p) {
          var a = document.createElement('a');
          a.className = 'tf-switcher-item';
          a.href = p.url;
          a.setAttribute('role', 'menuitem');
          if (host === p.host) a.setAttribute('aria-current', 'true');

          var left = document.createElement('span');
          var t = document.createElement('span');
          t.className = 'tf-switcher-item__title';
          t.setAttribute('data-portal-title-en', p.title);
          t.setAttribute('data-portal-title-ar', p.titleAr);
          t.textContent = ar ? p.titleAr : p.title;
          var d = document.createElement('span');
          d.className = 'tf-switcher-item__desc';
          d.setAttribute('data-portal-desc-en', p.desc);
          d.setAttribute('data-portal-desc-ar', p.descAr);
          d.textContent = ar ? p.descAr : p.desc;
          left.appendChild(t);
          left.appendChild(d);

          a.appendChild(left);
          menu.appendChild(a);
        });
        wrap.appendChild(menu);
      }

      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var willOpen = !menu.classList.contains('is-open');
        closeAllSwitchers();
        if (willOpen) {
          menu.classList.add('is-open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });

    if (!window.__tfSwitcherLangBound) {
      window.__tfSwitcherLangBound = true;
      document.addEventListener('tf:langchange', function (e) {
        var isArNow = (e && e.detail && e.detail.lang === 'ar') || isRtlPage();
        document.querySelectorAll('[data-portal-title-en]').forEach(function (el) {
          el.textContent = el.getAttribute(isArNow ? 'data-portal-title-ar' : 'data-portal-title-en') || el.textContent;
        });
        document.querySelectorAll('[data-portal-desc-en]').forEach(function (el) {
          el.textContent = el.getAttribute(isArNow ? 'data-portal-desc-ar' : 'data-portal-desc-en') || el.textContent;
        });
      });
    }
  }

  function hydrateSsoSlots() {
    var slots = document.querySelectorAll('[data-tf-sso-slot], #sso-nav-slot');
    if (!slots.length) return;
    var hint = null;
    try {
      var match = document.cookie.match(/(?:^|;\s*)tf_user_hint=([^;]*)/);
      var localUser = localStorage.getItem('tf_sso_user');
      if (match) {
        hint = JSON.parse(decodeURIComponent(match[1]));
      } else if (localUser) {
        var parsed = JSON.parse(localUser);
        hint = { name: parsed.full_name || parsed.firstName || parsed.name };
      }
    } catch (_) {}
    if (!hint || !hint.name) return;

    var ar = isRtlPage();
    slots.forEach(function (slot) {
      if (slot.dataset.tfSsoDone) return;
      slot.dataset.tfSsoDone = '1';
      slot.replaceChildren();

      var badge = document.createElement('a');
      badge.href = 'https://auth.tfunions.com';
      badge.className = 'text-[13px] font-medium text-tf-ink hover:text-tf-brand transition truncate max-w-[130px]';
      badge.textContent = String(hint.name).slice(0, 32);

      var signOutBtn = document.createElement('button');
      signOutBtn.type = 'button';
      signOutBtn.className = 'text-[12.5px] font-medium text-tf-muted hover:text-tf-ink transition cursor-pointer';
      signOutBtn.textContent = ar ? 'خروج' : 'Sign out';
      signOutBtn.addEventListener('click', function () {
        document.cookie = 'tf_user_hint=; Secure; SameSite=Lax; Domain=.tfunions.com; Path=/; Max-Age=0';
        try {
          localStorage.removeItem('tf_sso_token');
          localStorage.removeItem('tf_sso_user');
        } catch (_) {}
        var h = String((window.location && window.location.hostname) || '').toLowerCase();
        if ((h === 'tfunions.com' || h.endsWith('.tfunions.com')) && h !== 'auth.tfunions.com') {
          window.location.replace('https://auth.tfunions.com/');
        } else {
          window.location.reload();
        }
      });

      slot.appendChild(badge);
      slot.appendChild(signOutBtn);
    });
  }

  document.addEventListener('click', function (e) {
    var cmdTrigger = e.target && e.target.closest ? e.target.closest('[data-tf-cmd-open]') : null;
    if (cmdTrigger) {
      e.preventDefault();
      openPalette();
      return;
    }
    var themeTrigger = e.target && e.target.closest ? e.target.closest('[data-tf-theme-toggle]') : null;
    if (themeTrigger) {
      e.preventDefault();
      window.tfToggleTheme();
      return;
    }
    if (!e.target.closest || !e.target.closest('[data-tf-switcher]')) {
      closeAllSwitchers();
    }
  });

  function initAtmosphericBackdrop() {
    if (!document.body) return;
    if (!document.getElementById('scroll-progress')) {
      var bar = document.createElement('div');
      bar.id = 'scroll-progress';
      bar.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(bar, document.body.firstChild);
    }

    var progressBar = document.getElementById('scroll-progress');
    if (progressBar && !window.__tfScrollBound) {
      window.__tfScrollBound = true;
      function updateScrollBar() {
        var scrollTop = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
        var docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight;
        var pct = docH > 0 ? Math.min(100, (scrollTop / docH) * 100) : 0;
        progressBar.style.width = pct.toFixed(2) + '%';
      }
      window.addEventListener('scroll', updateScrollBar, { passive: true });
      window.addEventListener('resize', updateScrollBar, { passive: true });
      updateScrollBar();
    }
  }

  function bootChrome() {
    initAtmosphericBackdrop();
    initSwitchers();
    hydrateSsoSlots();
    syncThemeButtons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootChrome);
  } else {
    bootChrome();
  }

  // Live visual copy + global text replacement hydration from Firestore siteCopy/{pageKey}
  if (typeof document !== 'undefined' && !document.getElementById('dash-shell')) {
    var lastCopyFetch = 0;
    function applyCachedSiteCopy() {
      var flat = window.__tfCopyFlat || {};
      var globalRules = window.__tfGlobalRules || [];
      var isAr = document.documentElement && document.documentElement.lang === 'ar';

      document.querySelectorAll('[data-tf-copy]').forEach(function (el) {
        var isInput = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA';
        if (!el.dataset.tfOrigSet) {
          el.dataset.tfOrig = isInput ? (el.getAttribute('placeholder') || '') : (el.textContent || '');
          el.dataset.tfOrigSet = '1';
        }
        var key = el.getAttribute('data-tf-copy');
        var val = null;
        var hasArFallback = el.hasAttribute('data-i18n-ar') || (isInput && el.hasAttribute('data-i18n-ph-ar'));
        if (key) {
          if (isAr) {
            var dotIdx = key.indexOf('.');
            var arKey = dotIdx !== -1 ? (key.slice(0, dotIdx) + '_ar' + key.slice(dotIdx)) : '';
            if (arKey && Object.prototype.hasOwnProperty.call(flat, arKey)) {
              val = flat[arKey];
            } else if (Object.prototype.hasOwnProperty.call(flat, key) && !hasArFallback) {
              val = flat[key];
            } else if (hasArFallback) {
              val = (isInput ? el.getAttribute('data-i18n-ph-ar') : null) || el.getAttribute('data-i18n-ar') || el.dataset.tfOrig;
            }
          } else {
            if (Object.prototype.hasOwnProperty.call(flat, key)) {
              val = flat[key];
            } else if (el.hasAttribute('data-i18n-en') || (isInput && el.hasAttribute('data-i18n-ph-en'))) {
              val = (isInput ? el.getAttribute('data-i18n-ph-en') : null) || el.getAttribute('data-i18n-en') || el.dataset.tfOrig;
            }
          }
        }
        if (val === null) val = el.dataset.tfOrig;
        if (isInput) {
          if (el.getAttribute('placeholder') !== val) el.setAttribute('placeholder', val);
        } else {
          if (el.textContent !== val) el.textContent = val;
        }
      });

      if ((globalRules.length > 0 || window.__tfHadGlobalRules) && document.body && document.createTreeWalker) {
        window.__tfHadGlobalRules = globalRules.length > 0;
        var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
        var textNodes = [];
        var current;
        while ((current = walker.nextNode())) {
          var parent = current.parentElement;
          if (!parent || parent.closest('script, style, noscript, input, textarea, code, pre')) continue;
          textNodes.push(current);
        }
        textNodes.forEach(function (node) {
          if (typeof node.__tfOrigText !== 'string') {
            node.__tfOrigText = node.nodeValue || '';
          }
          var baseTxt = node.__tfOrigText;
          if (!baseTxt || !baseTxt.trim()) return;
          var nextTxt = baseTxt;
          globalRules.forEach(function (rule) {
            if (nextTxt.indexOf(rule.from) !== -1) {
              nextTxt = nextTxt.split(rule.from).join(rule.to);
            }
          });
          if (node.nodeValue !== nextTxt) node.nodeValue = nextTxt;
        });
      }
    }

    function hydrateSiteCopy(force) {
      if (document.getElementById('dash-shell')) return;
      var now = Date.now();
      if (!force && now - lastCopyFetch < 1500) return;
      lastCopyFetch = now;
      var url = 'https://firestore.googleapis.com/v1/projects/tf-unions/databases/(default)/documents/siteCopy?pageSize=200';
      fetch(url, { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || !Array.isArray(data.documents)) return;
          var flat = {};
          var globalRules = [];
          data.documents.forEach(function (doc) {
            var pageKey = doc.name.split('/').pop();
            var fields = doc.fields || {};
            if (pageKey === '_global') {
              var rawJson = fields.replacementsJson && fields.replacementsJson.stringValue;
              if (rawJson) {
                try {
                  var parsed = JSON.parse(rawJson);
                  if (Array.isArray(parsed)) {
                    parsed.forEach(function (rule) {
                      if (rule && typeof rule.from === 'string' && rule.from && typeof rule.to === 'string') {
                        globalRules.push({ from: rule.from, to: rule.to });
                      }
                    });
                  }
                } catch (_) {}
              }
              return;
            }
            Object.keys(fields).forEach(function (k) {
              var v = fields[k];
              if (v && typeof v.stringValue === 'string' && v.stringValue.trim()) {
                flat[pageKey + '.' + k] = v.stringValue;
              }
            });
          });

          window.__tfCopyFlat = flat;
          window.__tfGlobalRules = globalRules;
          applyCachedSiteCopy();
        })
        .catch(function () {});
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { hydrateSiteCopy(true); });
    } else {
      hydrateSiteCopy(true);
    }
    window.addEventListener('focus', function () { hydrateSiteCopy(false); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) hydrateSiteCopy(false);
    });
    document.addEventListener('tf:langchange', applyCachedSiteCopy);
    window.tfRefreshCopy = function () { hydrateSiteCopy(true); };
  }
})();
