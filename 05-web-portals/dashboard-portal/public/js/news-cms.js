// TF News CMS — Full CRUD workspace for all TF News datasets
// Backed by /news-data/*.json baseline + Firestore newsCms/{collection}/items/{id}

const COLLECTIONS = {
  universities: {
    label: 'Universities',
    file: '/news-data/universities.json',
    exportName: 'universities.json',
    idField: 'uniId',
    idType: 'number',
    getTitle: (r) => r.name || `University #${r.uniId}`,
    getSubtitle: (r) =>
      `${r.country || '—'} · ${r.qsRankText ? 'QS ' + r.qsRankText : r.uni_type || 'University'} · ${r.wayCount || 0} ways${r.tf_partner ? ' · ★ TF Partner' : ''}`,
    getSearchText: (r) =>
      `${r.uniId} ${r.name || ''} ${r.name_ar || ''} ${r.country || ''} ${r.uni_type || ''} ${r.qsRankText || ''}`.toLowerCase(),
    createDefault: (rows) => {
      const maxId = rows.reduce((m, r) => Math.max(m, Number(r.uniId) || 0), 0);
      return {
        uniId: maxId + 1,
        name: '',
        name_ar: '',
        country: 'Egypt',
        qsRank: null,
        qsRankText: '',
        uni_type: 'Private',
        website: '',
        logo_url: '',
        logo_bg: '',
        banner_url: '',
        tf_partner: false,
        acceptance_rate_paid: '',
        acceptance_rate_scholarship: '',
        distinctive_pitch: '',
        distinctive_highlights: [],
        wayCount: 0,
        fullCount: 0,
        partialCount: 0,
      };
    },
    fields: [
      { key: 'uniId', label: 'University ID', type: 'number', readonlyOnEdit: true },
      { key: 'name', label: 'University Name (EN)', type: 'text', span: 2 },
      { key: 'name_ar', label: 'Arabic Name', type: 'text' },
      { key: 'country', label: 'Country', type: 'text' },
      { key: 'uni_type', label: 'University Type', type: 'text', placeholder: 'Public, Private, National (Ahleya)...' },
      { key: 'qsRank', label: 'QS Rank (Number)', type: 'number', nullable: true },
      { key: 'qsRankText', label: 'QS Rank Label', type: 'text', placeholder: 'e.g. 381 or 1401+' },
      { key: 'website', label: 'Official Website', type: 'url' },
      { key: 'tf_partner', label: 'TF Unions Official Partner', type: 'checkbox' },
      { key: 'logo_url', label: 'Logo Image URL', type: 'url', preview: true, span: 2 },
      { key: 'logo_bg', label: 'Logo Backdrop', type: 'select', options: ['', 'dark', 'light'] },
      { key: 'banner_url', label: 'Campus Banner URL', type: 'url', preview: true, span: 3 },
      { key: 'acceptance_rate_paid', label: 'Paid / General Acceptance Rate', type: 'text', span: 2 },
      { key: 'acceptance_rate_scholarship', label: 'Scholarship Acceptance Rate', type: 'text', span: 2 },
      { key: 'distinctive_pitch', label: 'Distinctive Pitch / Summary', type: 'textarea', rows: 3, span: 3 },
      { key: 'distinctive_highlights', label: 'Distinctive Highlights (one per line)', type: 'lines', rows: 4, span: 3 },
      { key: 'wayCount', label: 'Way Count', type: 'number' },
      { key: 'fullCount', label: 'Full-Funding Count', type: 'number' },
      { key: 'partialCount', label: 'Partial-Funding Count', type: 'number' },
    ],
  },

  ways: {
    label: 'Scholarship Ways',
    file: '/news-data/ways.json',
    exportName: 'ways.json',
    idField: 'wayNo',
    idType: 'number',
    getTitle: (r) => r.title || `Way #${r.wayNo}`,
    getSubtitle: (r) => `Uni #${r.uniId} · ${r.coverage || 'unknown'} · ${r.provider || 'No provider'}`,
    getSearchText: (r) => `${r.wayNo} uni:${r.uniId} ${r.uniId} ${r.title || ''} ${r.provider || ''} ${r.coverage || ''}`.toLowerCase(),
    createDefault: (rows) => {
      const maxId = rows.reduce((m, r) => Math.max(m, Number(r.wayNo) || 0), 0);
      return {
        wayNo: maxId + 1,
        uniId: 1502,
        title: '',
        provider: '',
        coverage: 'full',
        sourceUrls: [],
        markdown: '### Overview\n\n### Eligibility\n\n### Benefits\n',
      };
    },
    fields: [
      { key: 'wayNo', label: 'Way No (ID)', type: 'number', readonlyOnEdit: true },
      { key: 'uniId', label: 'University ID (uniId)', type: 'number' },
      { key: 'coverage', label: 'Coverage', type: 'select', options: ['full', 'partial', 'unknown'] },
      { key: 'title', label: 'Scholarship / Way Title', type: 'text', span: 2 },
      { key: 'provider', label: 'Provider / Foundation', type: 'text' },
      { key: 'sourceUrls', label: 'Official Source URLs (one per line)', type: 'lines', rows: 3, span: 3 },
      { key: 'markdown', label: 'Full Details (Markdown)', type: 'textarea', rows: 10, span: 3 },
    ],
  },

  admissions: {
    label: 'Admissions Profiles',
    file: '/news-data/university-admissions.json',
    exportName: 'university-admissions.json',
    idField: 'uniId',
    idType: 'number',
    getTitle: (r) => `Admissions · Uni #${r.uniId}${r.university_name ? ' — ' + r.university_name : ''}`,
    getSubtitle: (r) => r.admissions_portal_url || 'No portal URL set',
    getSearchText: (r) => `${r.uniId} ${r.university_name || ''} ${r.admissions_portal_url || ''}`.toLowerCase(),
    createDefault: () => ({
      uniId: 0,
      admissions_portal_url: '',
      bachelor: { open_date: '', deadline: '', intake_months: [], apply_url: '', requirements: [], notes: '' },
      master: { open_date: '', deadline: '', intake_months: [], apply_url: '', requirements: [], notes: '' },
      phd: { open_date: '', deadline: '', intake_months: [], apply_url: '', requirements: [], notes: '' },
    }),
    fields: [
      { key: 'uniId', label: 'University ID (uniId)', type: 'number', readonlyOnEdit: true },
      { key: 'admissions_portal_url', label: 'Admissions Portal URL', type: 'url', span: 2 },
      { key: 'bachelor', label: 'Bachelor Profile (JSON)', type: 'json', rows: 6, span: 3 },
      { key: 'master', label: 'Master Profile (JSON)', type: 'json', rows: 6, span: 3 },
      { key: 'phd', label: 'PhD Profile (JSON)', type: 'json', rows: 6, span: 3 },
    ],
  },

  extracurriculars: {
    label: 'Extracurriculars & ECs',
    file: '/news-data/annual-extracurriculars.json',
    exportName: 'annual-extracurriculars.json',
    idField: 'id',
    idType: 'string',
    getTitle: (r) => r.name || r.id,
    getSubtitle: (r) =>
      `${r.pillar || '01_extracurriculars'} · ${r.category || 'General'} · Rating ${r.rating_score ?? '—'}${r.active === false ? ' · INACTIVE' : ''}`,
    getSearchText: (r) =>
      `${r.id} ${r.name || ''} ${r.category || ''} ${r.pillar || ''} ${r.location || ''} ${r.description || ''}`.toLowerCase(),
    createDefault: () => ({
      id: 'new-activity-' + Date.now().toString(36),
      name: '',
      pillar: '01_extracurriculars',
      category: 'Science & Math',
      active: true,
      description: '',
      duration: '',
      benefits: '',
      requirements: '',
      acceptance_rate: '',
      acceptance_rate_paid: '',
      acceptance_rate_funded: '',
      importance_score: 7,
      popularity_score: 7,
      rating_score: 7,
      evaluation_rationale: '',
      open_date: '',
      deadline: '',
      is_rolling: false,
      location: 'Global',
      eligible_countries: 'Global (including Egypt)',
      website: '',
      apply_url: '',
      image_url: '',
    }),
    fields: [
      { key: 'id', label: 'Slug ID', type: 'text', readonlyOnEdit: true },
      { key: 'name', label: 'Activity Name', type: 'text', span: 2 },
      { key: 'pillar', label: 'Pillar', type: 'select', options: ['01_extracurriculars', '02_prep_work', '04_scholarships'] },
      { key: 'category', label: 'Category', type: 'text' },
      { key: 'active', label: 'Active (Visible)', type: 'checkbox' },
      { key: 'website', label: 'Official Website', type: 'url' },
      { key: 'apply_url', label: 'Official Apply URL', type: 'url' },
      { key: 'is_rolling', label: 'Rolling Admissions', type: 'checkbox' },
      { key: 'open_date', label: 'Open Date (YYYY-MM-DD)', type: 'text' },
      { key: 'deadline', label: 'Deadline (YYYY-MM-DD)', type: 'text' },
      { key: 'duration', label: 'Duration', type: 'text' },
      { key: 'location', label: 'Location', type: 'text' },
      { key: 'eligible_countries', label: 'Eligible Countries', type: 'text', span: 2 },
      { key: 'image_url', label: 'Banner / Logo Image URL', type: 'url', preview: true, span: 3 },
      { key: 'acceptance_rate', label: 'Overall Acceptance Rate', type: 'text' },
      { key: 'acceptance_rate_paid', label: 'Paid Acceptance Rate', type: 'text' },
      { key: 'acceptance_rate_funded', label: 'Funded / Scholarship Acceptance Rate', type: 'text' },
      { key: 'importance_score', label: 'Importance Score (1-10)', type: 'number' },
      { key: 'popularity_score', label: 'Popularity Score (1-10)', type: 'number' },
      { key: 'rating_score', label: 'Rating Score (1-10)', type: 'number' },
      { key: 'description', label: 'Description', type: 'textarea', rows: 4, span: 3 },
      { key: 'benefits', label: 'Benefits', type: 'textarea', rows: 3, span: 3 },
      { key: 'requirements', label: 'Requirements', type: 'textarea', rows: 3, span: 3 },
      { key: 'evaluation_rationale', label: 'Evaluation Rationale', type: 'textarea', rows: 2, span: 3 },
    ],
  },

  opportunities: {
    label: 'Open Opportunities',
    file: '/news-data/one-off-active-opportunities.json',
    exportName: 'one-off-active-opportunities.json',
    idField: 'id',
    idType: 'string',
    getTitle: (r) => r.title || r.name || r.id,
    getSubtitle: (r) => `${r.pillar || ''} · ${r.category || ''} · Due ${r.deadline || 'Rolling'}`,
    getSearchText: (r) => `${r.id} ${r.title || ''} ${r.provider || ''} ${r.category || ''} ${r.country || ''}`.toLowerCase(),
    createDefault: () => ({
      id: 'opp-' + Date.now().toString(36),
      title: '',
      pillar: '04_scholarships',
      category: 'Foundations & NGOs',
      provider: '',
      country: 'Global',
      open_date: '',
      deadline: '',
      description: '',
      apply_url: '',
      image_url: '',
      active: true,
    }),
    fields: [
      { key: 'id', label: 'Opportunity ID', type: 'text', readonlyOnEdit: true },
      { key: 'title', label: 'Title', type: 'text', span: 2 },
      { key: 'pillar', label: 'Pillar', type: 'select', options: ['01_extracurriculars', '02_prep_work', '04_scholarships'] },
      { key: 'category', label: 'Category', type: 'text' },
      { key: 'active', label: 'Active', type: 'checkbox' },
      { key: 'provider', label: 'Provider', type: 'text' },
      { key: 'country', label: 'Country / Region', type: 'text' },
      { key: 'open_date', label: 'Open Date', type: 'text' },
      { key: 'deadline', label: 'Deadline', type: 'text' },
      { key: 'apply_url', label: 'Apply URL', type: 'url', span: 2 },
      { key: 'image_url', label: 'Banner Image URL', type: 'url', preview: true, span: 3 },
      { key: 'description', label: 'Description', type: 'textarea', rows: 4, span: 3 },
    ],
  },

  countries: {
    label: 'Country Pages',
    file: '/news-data/country-media.json',
    exportName: 'country-media.json',
    idField: 'country',
    idType: 'string',
    isObjectMap: true,
    getTitle: (r) => r.country,
    getSubtitle: (r) => `ISO2: ${r.iso2 || '—'}${r.isFlagFallback ? ' · Flag Fallback' : ' · Landmark Banner'}`,
    getSearchText: (r) => `${r.country} ${r.iso2 || ''}`.toLowerCase(),
    createDefault: () => ({
      country: '',
      iso2: '',
      flagUrl: '',
      bannerUrl: '',
      isFlagFallback: false,
    }),
    fields: [
      { key: 'country', label: 'Country Name', type: 'text', readonlyOnEdit: true },
      { key: 'iso2', label: 'ISO2 Code', type: 'text' },
      { key: 'isFlagFallback', label: 'Uses Flag Fallback', type: 'checkbox' },
      { key: 'flagUrl', label: 'Flag URL', type: 'url', preview: true, span: 3 },
      { key: 'bannerUrl', label: 'Country Hero Banner URL', type: 'url', preview: true, span: 3 },
    ],
  },
};

export function initNewsCmsWorkspace(ctx) {
  const { db, firestore, getActorEmail, showToast, writeAudit } = ctx;
  const { collection, doc, getDocs, setDoc, deleteDoc, serverTimestamp } = firestore;

  const root = document.getElementById('view-news');
  if (!root || root.dataset.initialized === '1') return;
  root.dataset.initialized = '1';

  let activeCol = 'universities';
  let page = 1;
  const PAGE_SIZE = 40;
  let editorMode = 'form'; // 'form' | 'json'
  let editingId = null; // null = creating new
  let editingDraft = null;

  const state = {}; // col -> { baselineMap, baselineOrder, overridesMap, mergedList, loaded }

  const tabsEl = document.getElementById('news-col-tabs');
  const searchEl = document.getElementById('news-search');
  const filterExtraEl = document.getElementById('news-filter-extra');
  const listEl = document.getElementById('news-list');
  const statsEl = document.getElementById('news-stats');
  const pagerEl = document.getElementById('news-pager');
  const editorPanel = document.getElementById('news-editor-panel');
  const editorTitle = document.getElementById('news-editor-title');
  const editorFormWrap = document.getElementById('news-editor-form-wrap');
  const editorJsonWrap = document.getElementById('news-editor-json-wrap');
  const editorJsonInput = document.getElementById('news-editor-json');

  function esc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function docKeyFor(col, idVal) {
    return encodeURIComponent(String(idVal)).replace(/%/g, '_');
  }

  async function ensureLoaded(col) {
    if (state[col]?.loaded) return state[col];
    const cfg = COLLECTIONS[col];
    listEl.innerHTML = `<div class="p-8 text-center text-[13.5px] text-[#525866]">Loading ${cfg.label} dataset &amp; live Firestore overrides...</div>`;

    const res = await fetch(cfg.file);
    if (!res.ok) throw new Error(`Failed to fetch ${cfg.file}`);
    const raw = await res.json();
    const baseArr = cfg.isObjectMap ? Object.values(raw) : Array.isArray(raw) ? raw : [];

    const baselineMap = new Map();
    const baselineOrder = [];
    for (const item of baseArr) {
      const id = String(item[cfg.idField]);
      baselineMap.set(id, item);
      baselineOrder.push(id);
    }

    const overridesMap = new Map();
    const snap = await getDocs(collection(db, 'newsCms', col, 'items'));
    snap.forEach((d) => {
      const val = d.data();
      const targetId = String(val.targetId ?? d.id);
      overridesMap.set(targetId, { docId: d.id, ...val });
    });

    const entry = { baselineMap, baselineOrder, overridesMap, mergedList: [], loaded: true };
    state[col] = entry;
    rebuildMerged(col);
    return entry;
  }

  function rebuildMerged(col) {
    const cfg = COLLECTIONS[col];
    const st = state[col];
    const list = [];
    const seen = new Set();

    for (const id of st.baselineOrder) {
      seen.add(id);
      const ov = st.overridesMap.get(id);
      if (ov?.action === 'delete') continue;
      const item = ov?.action === 'upsert' && ov.data ? ov.data : st.baselineMap.get(id);
      list.push({ id, item, status: ov ? 'edited' : 'baseline' });
    }

    for (const [id, ov] of st.overridesMap.entries()) {
      if (seen.has(id) || ov.action === 'delete' || !ov.data) continue;
      list.unshift({ id, item: ov.data, status: 'added' });
    }

    st.mergedList = list;
  }

  function renderColTabs() {
    tabsEl.replaceChildren();
    Object.entries(COLLECTIONS).forEach(([key, cfg]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = key === activeCol;
      btn.className =
        'px-3.5 py-1.5 rounded-lg text-[13px] transition ' +
        (active ? 'bg-[#1B365D] text-white font-semibold' : 'text-[#525866] hover:text-[#161A22] font-medium');
      const st = state[key];
      const countText = st?.loaded ? ` (${st.mergedList.length})` : '';
      btn.textContent = `${cfg.label}${countText}`;
      btn.addEventListener('click', () => {
        activeCol = key;
        page = 1;
        searchEl.value = '';
        filterExtraEl.value = '';
        closeEditor();
        loadActiveCollection();
      });
      tabsEl.appendChild(btn);
    });
  }

  function renderFilterOptions() {
    const prev = filterExtraEl.value;
    filterExtraEl.replaceChildren();
    const opts = [['', 'All entries']];
    opts.push(['__overrides__', 'Modified / Added in CMS only']);
    if (activeCol === 'universities') {
      opts.push(['__partner__', 'TF Partner Only']);
      opts.push(['__no_logo__', 'Missing Logo']);
      opts.push(['__no_banner__', 'Missing Banner']);
    } else if (activeCol === 'extracurriculars') {
      opts.push(['01_extracurriculars', 'Pillar 01: Extracurriculars']);
      opts.push(['02_prep_work', 'Pillar 02: Prep & Work']);
      opts.push(['04_scholarships', 'Pillar 04: Scholarships']);
      opts.push(['__inactive__', 'Inactive / Hidden']);
    } else if (activeCol === 'ways') {
      opts.push(['full', 'Full Funding']);
      opts.push(['partial', 'Partial Funding']);
    }
    opts.forEach(([v, l]) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = l;
      filterExtraEl.appendChild(o);
    });
    filterExtraEl.value = prev;
  }

  function renderList() {
    const cfg = COLLECTIONS[activeCol];
    const st = state[activeCol];
    if (!st?.loaded) return;

    const q = (searchEl.value || '').trim().toLowerCase();
    const fx = filterExtraEl.value;

    const filtered = st.mergedList.filter(({ item, status }) => {
      if (fx === '__overrides__' && status === 'baseline') return false;
      if (activeCol === 'universities') {
        if (fx === '__partner__' && !item.tf_partner) return false;
        if (fx === '__no_logo__' && item.logo_url) return false;
        if (fx === '__no_banner__' && item.banner_url) return false;
      } else if (activeCol === 'extracurriculars') {
        if (fx === '__inactive__' && item.active !== false) return false;
        if (fx && !fx.startsWith('__') && item.pillar !== fx) return false;
      } else if (activeCol === 'ways') {
        if (fx && !fx.startsWith('__') && item.coverage !== fx) return false;
      }
      if (!q) return true;
      return cfg.getSearchText(item).includes(q);
    });

    const ovCount = st.overridesMap.size;
    statsEl.textContent = `${filtered.length} matching · ${st.mergedList.length} total · ${ovCount} live override(s)`;

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page > totalPages) page = totalPages;
    const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    listEl.replaceChildren();
    if (slice.length === 0) {
      listEl.innerHTML = `<div class="p-8 text-center text-[13.5px] text-[#767D8C]">No entries match your filter.</div>`;
    } else {
      slice.forEach(({ id, item, status }) => {
        const row = document.createElement('div');
        row.className = 'p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6] transition';

        const badge =
          status === 'added'
            ? '<span class="px-2 py-0.5 rounded text-[11px] font-code bg-[#EDF7F5] text-[#0B5F58] border border-[#BCE3DC]">NEW</span>'
            : status === 'edited'
              ? '<span class="px-2 py-0.5 rounded text-[11px] font-code bg-[#E4EAF2] text-[#1B365D] border border-[#C6D2E3]">EDITED</span>'
              : '';

        row.innerHTML = `
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-code text-[11.5px] text-[#767D8C]">#${esc(id)}</span>
              ${badge}
              <span class="font-semibold text-[14.5px] text-[#161A22] truncate">${esc(cfg.getTitle(item))}</span>
            </div>
            <div class="text-[12.5px] text-[#525866] mt-0.5 truncate">${esc(cfg.getSubtitle(item))}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-act="edit" class="h-8 px-3 rounded-lg border border-[#DFDDD6] hover:border-[#1B365D] text-[12.5px] font-medium text-[#161A22] bg-white">Edit</button>
            ${
              status !== 'baseline'
                ? '<button type="button" data-act="revert" class="h-8 px-2.5 rounded-lg border border-[#DFDDD6] text-[12px] text-[#525866] hover:text-[#161A22]">Revert</button>'
                : ''
            }
            <button type="button" data-act="delete" class="h-8 px-2.5 rounded-lg border border-[#FECDCA] text-[12px] text-[#B42318] hover:bg-[#FEF3F2]">Delete</button>
          </div>
        `;

        row.querySelector('[data-act="edit"]').addEventListener('click', () => openEditor(id, item));
        row.querySelector('[data-act="delete"]').addEventListener('click', () => handleDelete(id, item));
        row.querySelector('[data-act="revert"]')?.addEventListener('click', () => handleRevert(id));
        listEl.appendChild(row);
      });
    }

    pagerEl.replaceChildren();
    if (totalPages > 1) {
      pagerEl.innerHTML = `
        <button type="button" id="news-pg-prev" ${page <= 1 ? 'disabled' : ''} class="h-8 px-3 rounded-lg border border-[#DFDDD6] text-[12.5px] disabled:opacity-40">← Prev</button>
        <span class="font-code text-[12px] text-[#525866]">Page ${page} / ${totalPages}</span>
        <button type="button" id="news-pg-next" ${page >= totalPages ? 'disabled' : ''} class="h-8 px-3 rounded-lg border border-[#DFDDD6] text-[12.5px] disabled:opacity-40">Next →</button>
      `;
      pagerEl.querySelector('#news-pg-prev')?.addEventListener('click', () => {
        if (page > 1) { page--; renderList(); }
      });
      pagerEl.querySelector('#news-pg-next')?.addEventListener('click', () => {
        if (page < totalPages) { page++; renderList(); }
      });
    }
  }

  function openEditor(id, existingItem) {
    const cfg = COLLECTIONS[activeCol];
    const st = state[activeCol];
    editingId = id;
    editingDraft = existingItem
      ? JSON.parse(JSON.stringify(existingItem))
      : cfg.createDefault(st.mergedList.map((m) => m.item));

    editorTitle.textContent = id === null ? `New ${cfg.label} Entry` : `Edit ${cfg.label} · #${id}`;
    renderFormFields();
    editorJsonInput.value = JSON.stringify(editingDraft, null, 2);
    setEditorMode('form');
    editorPanel.classList.remove('hidden');
    editorPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closeEditor() {
    editingId = null;
    editingDraft = null;
    editorPanel.classList.add('hidden');
  }

  function setEditorMode(mode) {
    if (mode === 'json' && editorMode === 'form') {
      syncDraftFromForm();
      editorJsonInput.value = JSON.stringify(editingDraft, null, 2);
    } else if (mode === 'form' && editorMode === 'json') {
      try {
        editingDraft = JSON.parse(editorJsonInput.value);
        renderFormFields();
      } catch (e) {
        alert('Invalid JSON: ' + e.message);
        return;
      }
    }
    editorMode = mode;
    editorFormWrap.classList.toggle('hidden', mode !== 'form');
    editorJsonWrap.classList.toggle('hidden', mode !== 'json');
    document.getElementById('news-mode-form').className =
      'h-8 px-3 rounded-lg text-[12.5px] font-medium ' +
      (mode === 'form' ? 'bg-[#1B365D] text-white' : 'border border-[#DFDDD6] text-[#525866]');
    document.getElementById('news-mode-json').className =
      'h-8 px-3 rounded-lg text-[12.5px] font-medium ' +
      (mode === 'json' ? 'bg-[#1B365D] text-white' : 'border border-[#DFDDD6] text-[#525866]');
  }

  function renderFormFields() {
    const cfg = COLLECTIONS[activeCol];
    editorFormWrap.replaceChildren();
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-3 gap-3';

    cfg.fields.forEach((f) => {
      const wrap = document.createElement('div');
      wrap.className = f.span === 3 ? 'sm:col-span-3' : f.span === 2 ? 'sm:col-span-2' : '';
      const val = editingDraft[f.key];
      const disabled = f.readonlyOnEdit && editingId !== null ? 'disabled' : '';

      if (f.type === 'checkbox') {
        wrap.className += ' flex items-center gap-2 pt-5';
        wrap.innerHTML = `
          <input type="checkbox" data-field="${esc(f.key)}" ${val ? 'checked' : ''} class="w-4 h-4 accent-[#1B365D]" />
          <label class="text-[13px] font-medium text-[#161A22]">${esc(f.label)}</label>
        `;
      } else if (f.type === 'select') {
        wrap.innerHTML = `
          <label class="block text-[11.5px] font-medium text-[#525866] mb-1">${esc(f.label)}</label>
          <select data-field="${esc(f.key)}" class="w-full h-9 px-2.5 rounded-lg bg-[#F3F2EE] border border-[#DFDDD6] text-[13px]">
            ${f.options.map((opt) => `<option value="${esc(opt)}" ${val === opt ? 'selected' : ''}>${esc(opt || '(none)')}</option>`).join('')}
          </select>
        `;
      } else if (f.type === 'textarea') {
        wrap.innerHTML = `
          <label class="block text-[11.5px] font-medium text-[#525866] mb-1">${esc(f.label)}</label>
          <textarea data-field="${esc(f.key)}" rows="${f.rows || 3}" class="w-full p-2.5 rounded-lg bg-[#F3F2EE] border border-[#DFDDD6] text-[13px]">${esc(val ?? '')}</textarea>
        `;
      } else if (f.type === 'lines') {
        const text = Array.isArray(val) ? val.join('\n') : String(val ?? '');
        wrap.innerHTML = `
          <label class="block text-[11.5px] font-medium text-[#525866] mb-1">${esc(f.label)}</label>
          <textarea data-field="${esc(f.key)}" data-lines="1" rows="${f.rows || 3}" class="w-full p-2.5 rounded-lg bg-[#F3F2EE] border border-[#DFDDD6] text-[12.5px] font-code">${esc(text)}</textarea>
        `;
      } else if (f.type === 'json') {
        const text = val ? JSON.stringify(val, null, 2) : '{}';
        wrap.innerHTML = `
          <label class="block text-[11.5px] font-medium text-[#525866] mb-1">${esc(f.label)}</label>
          <textarea data-field="${esc(f.key)}" data-json="1" rows="${f.rows || 5}" class="w-full p-2.5 rounded-lg bg-[#F3F2EE] border border-[#DFDDD6] text-[12px] font-code">${esc(text)}</textarea>
        `;
      } else {
        wrap.innerHTML = `
          <label class="block text-[11.5px] font-medium text-[#525866] mb-1">${esc(f.label)}</label>
          <div class="flex items-center gap-2">
            <input type="${f.type === 'number' ? 'number' : 'text'}" data-field="${esc(f.key)}" value="${esc(val ?? '')}" placeholder="${esc(f.placeholder || '')}" ${disabled} class="w-full h-9 px-2.5 rounded-lg bg-[#F3F2EE] border border-[#DFDDD6] text-[13px] disabled:opacity-60" />
            ${f.preview && val ? `<img src="${esc(val)}" alt="" class="h-9 w-14 object-contain rounded border border-[#DFDDD6] bg-white shrink-0" onerror="this.style.display='none'" />` : ''}
          </div>
        `;
      }
      grid.appendChild(wrap);
    });

    editorFormWrap.appendChild(grid);
  }

  function syncDraftFromForm() {
    const cfg = COLLECTIONS[activeCol];
    cfg.fields.forEach((f) => {
      const el = editorFormWrap.querySelector(`[data-field="${f.key}"]`);
      if (!el) return;
      if (f.type === 'checkbox') {
        editingDraft[f.key] = Boolean(el.checked);
      } else if (f.type === 'number') {
        const raw = el.value.trim();
        editingDraft[f.key] = raw === '' ? (f.nullable ? null : 0) : Number(raw);
      } else if (f.type === 'lines') {
        editingDraft[f.key] = el.value
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (f.type === 'json') {
        try {
          editingDraft[f.key] = JSON.parse(el.value || '{}');
        } catch {
          throw new Error(`Invalid JSON in field "${f.label}"`);
        }
      } else {
        editingDraft[f.key] = el.value.trim();
      }
    });
  }

  async function saveEditor() {
    const cfg = COLLECTIONS[activeCol];
    if (editorMode === 'json') {
      try {
        editingDraft = JSON.parse(editorJsonInput.value);
      } catch (e) {
        alert('Invalid JSON: ' + e.message);
        return;
      }
    } else {
      try {
        syncDraftFromForm();
      } catch (e) {
        alert(e.message);
        return;
      }
    }

    const rawId = editingDraft[cfg.idField];
    if (rawId === undefined || rawId === null || String(rawId).trim() === '') {
      alert(`Field "${cfg.idField}" is required.`);
      return;
    }
    const id = String(rawId);
    const dKey = docKeyFor(activeCol, id);
    const payload = {
      action: 'upsert',
      targetId: id,
      data: editingDraft,
      updatedBy: getActorEmail(),
      updatedAt: serverTimestamp(),
      updatedIso: new Date().toISOString(),
    };

    await setDoc(doc(db, 'newsCms', activeCol, 'items', dKey), payload);
    state[activeCol].overridesMap.set(id, { docId: dKey, ...payload });
    rebuildMerged(activeCol);
    await writeAudit('news_cms', editingId === null ? 'create' : 'update', `${activeCol}:${id}`, cfg.getTitle(editingDraft));
    closeEditor();
    renderColTabs();
    renderList();
    showToast(`Saved ${cfg.label} #${id} to Firestore (live on TF News)`);
  }

  async function handleDelete(id, item) {
    const cfg = COLLECTIONS[activeCol];
    if (!confirm(`Delete ${cfg.getTitle(item)} (#${id}) from TF News?`)) return;
    const st = state[activeCol];
    const dKey = docKeyFor(activeCol, id);

    if (st.baselineMap.has(id)) {
      const payload = {
        action: 'delete',
        targetId: id,
        updatedBy: getActorEmail(),
        updatedAt: serverTimestamp(),
        updatedIso: new Date().toISOString(),
      };
      await setDoc(doc(db, 'newsCms', activeCol, 'items', dKey), payload);
      st.overridesMap.set(id, { docId: dKey, ...payload });
    } else {
      await deleteDoc(doc(db, 'newsCms', activeCol, 'items', dKey));
      st.overridesMap.delete(id);
    }

    rebuildMerged(activeCol);
    await writeAudit('news_cms', 'delete', `${activeCol}:${id}`, cfg.getTitle(item));
    renderColTabs();
    renderList();
    showToast(`Deleted #${id} from ${cfg.label}`);
  }

  async function handleRevert(id) {
    const cfg = COLLECTIONS[activeCol];
    const st = state[activeCol];
    const ov = st.overridesMap.get(id);
    const dKey = ov?.docId || docKeyFor(activeCol, id);
    await deleteDoc(doc(db, 'newsCms', activeCol, 'items', dKey));
    st.overridesMap.delete(id);
    rebuildMerged(activeCol);
    await writeAudit('news_cms', 'revert', `${activeCol}:${id}`, `Reverted #${id} to baseline`);
    renderColTabs();
    renderList();
    showToast(`Reverted #${id} to baseline`);
  }

  function exportActiveJson() {
    const cfg = COLLECTIONS[activeCol];
    const st = state[activeCol];
    if (!st?.loaded) return;
    let out;
    if (cfg.isObjectMap) {
      out = {};
      st.mergedList.forEach(({ id, item }) => { out[id] = item; });
    } else {
      out = st.mergedList.map(({ item }) => item);
    }
    const blob = new Blob([JSON.stringify(out, null, 2) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = cfg.exportName;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast(`Exported ${cfg.exportName} (${st.mergedList.length} entries)`);
  }

  async function loadActiveCollection() {
    renderColTabs();
    renderFilterOptions();
    await ensureLoaded(activeCol);
    renderColTabs();
    renderList();
  }

  searchEl.addEventListener('input', () => { page = 1; renderList(); });
  filterExtraEl.addEventListener('change', () => { page = 1; renderList(); });
  document.getElementById('news-add-btn').addEventListener('click', () => openEditor(null, null));
  document.getElementById('news-export-btn').addEventListener('click', exportActiveJson);
  document.getElementById('news-save-btn').addEventListener('click', saveEditor);
  document.getElementById('news-cancel-btn').addEventListener('click', closeEditor);
  document.getElementById('news-mode-form').addEventListener('click', () => setEditorMode('form'));
  document.getElementById('news-mode-json').addEventListener('click', () => setEditorMode('json'));

  loadActiveCollection().catch((err) => {
    listEl.innerHTML = `<div class="p-6 text-[13px] text-[#B42318]">Error loading News CMS: ${esc(err.message)}</div>`;
  });
}
