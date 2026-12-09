// Live Firestore CMS sync for TF News (overlays dashboard.tfunions.com edits onto static pages)
(function () {
  const BASE = 'https://firestore.googleapis.com/v1/projects/tf-unions/databases/(default)/documents/newsCms';

  function decodeVal(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeVal);
    if ('mapValue' in v) {
      const out = {};
      const fields = v.mapValue.fields || {};
      for (const k of Object.keys(fields)) out[k] = decodeVal(fields[k]);
      return out;
    }
    return null;
  }

  async function fetchDoc(col, id) {
    try {
      const key = encodeURIComponent(String(id)).replace(/%/g, '_');
      const res = await fetch(`${BASE}/${col}/items/${encodeURIComponent(key)}`, { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      return decodeVal({ mapValue: { fields: json.fields || {} } });
    } catch {
      return null;
    }
  }

  const p = window.location.pathname.replace(/\/+$/, '');

  // 1. University profile live sync
  const uniMatch = /^\/admissions\/university\/(\d+)$/.exec(p);
  if (uniMatch) {
    fetchDoc('universities', uniMatch[1]).then((ov) => {
      if (!ov) return;
      if (ov.action === 'delete') {
        const art = document.querySelector('main article');
        if (art) art.innerHTML = '<div class="panel-grad p-8 text-center"><h1 class="font-display text-[22px] font-bold">Entry Removed</h1><p class="text-tf-muted mt-2">This university profile was removed via TF Dashboard.</p></div>';
        return;
      }
      const d = ov.data;
      if (!d) return;
      const h1 = document.querySelector('main article h1');
      if (h1 && d.name) h1.textContent = d.name;
      if (d.distinctive_pitch && h1?.nextElementSibling?.tagName === 'P') {
        h1.nextElementSibling.textContent = d.distinctive_pitch;
      }
      if (d.banner_url) {
        const bannerImg = document.querySelector('main article section img[alt$=" campus"]');
        if (bannerImg) bannerImg.src = d.banner_url;
      }
      if (d.logo_url) {
        const logoImg = document.querySelector('main article section img[alt="' + (h1?.textContent || '').replace(/"/g, '') + '"], main article section .tf-logo-stage img, main article section .tf-logo-stage-dark img');
        if (logoImg) logoImg.src = d.logo_url;
      }
    });
    return;
  }

  // 2. Activity detail live sync
  const actMatch = /^\/activities\/([^/]+)$/.exec(p);
  if (actMatch) {
    fetchDoc('extracurriculars', actMatch[1]).then((ov) => {
      if (!ov) return;
      if (ov.action === 'delete' || ov.data?.active === false) {
        const art = document.querySelector('main article');
        if (art) art.innerHTML = '<div class="panel-grad p-8 text-center"><h1 class="font-display text-[22px] font-bold">Activity Unavailable</h1><p class="text-tf-muted mt-2">This activity was removed or deactivated via TF Dashboard.</p></div>';
        return;
      }
      const d = ov.data;
      if (!d) return;
      const h1 = document.querySelector('main article h1');
      if (h1 && d.name) h1.textContent = d.name;
      if (d.description && h1?.nextElementSibling?.tagName === 'P') {
        h1.nextElementSibling.textContent = d.description;
      }
    });
  }
})();
