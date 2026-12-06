import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { PILLARS } from '../data/pillars';

export const GET: APIRoute = async () => {
  const allGuides = await getCollection('guides');
  const sorted = [...allGuides].sort((a, b) => a.data.slug.localeCompare(b.data.slug));

  const buildList = (lang: 'ar' | 'en') => {
    const isEn = lang === 'en';
    const pfx = isEn ? '/en' : '';

    const guideItems = sorted.map((g) => {
      const d = g.data;
      const slugWords = d.slug.replace(/_/g, ' ');
      return {
        label: isEn ? d.titleEn || d.title : d.title,
        meta: isEn ? 'Guide' : 'دليل',
        href: `${pfx}/guide/${d.slug}`,
        keywords: `${d.slug} ${slugWords} ${d.title} ${d.titleEn || ''} ${d.pillarTitle} ${d.subtitle}`.toLowerCase(),
      };
    });

    const pillarItems = PILLARS.map((p) => ({
      label: isEn ? p.titleEn : p.title,
      meta: isEn ? `${p.count} guides` : `${p.count} دليل`,
      href: `${pfx}/pillar/${p.slug}`,
      keywords: `${p.slug} ${p.title} ${p.titleEn} ${p.keywords}`.toLowerCase(),
    }));

    const archiveItems = [
      {
        label: isEn ? 'Myths & blind spots' : 'الشائعات والنقاط العمياء',
        meta: isEn ? 'Archive' : 'أرشيف',
        href: `${pfx}/myths`,
        keywords: 'myths blind spots شائعات نقاط عمياء',
      },
      {
        label: isEn ? 'Verified vault' : 'الخزنة الموثقة',
        meta: isEn ? 'Archive' : 'أرشيف',
        href: `${pfx}/vault`,
        keywords: 'vault خزنة مصادر drive dropbox',
      },
      {
        label: isEn ? 'Ask TF Advisor' : 'اسأل مستشار TF',
        meta: isEn ? 'AI Advisor' : 'مستشار ذكي',
        href: `${pfx}/ask`,
        keywords: 'ask advisor rag سؤال مستشار زين',
      },
    ];

    return [...guideItems, ...pillarItems, ...archiveItems];
  };

  const payload = {
    totalGuides: sorted.length,
    ar: buildList('ar'),
    en: buildList('en'),
  };

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
