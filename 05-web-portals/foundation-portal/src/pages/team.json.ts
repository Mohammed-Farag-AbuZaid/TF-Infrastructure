import type { APIRoute } from 'astro';
import teamData from '../data/team-nodes.json';

type RawMember = (typeof teamData)[number] & {
  arabicName?: string;
  subTrack?: string;
  isAI?: boolean;
  school?: string;
  grade?: string;
  cohortDate?: string;
  cohortLabel?: string;
  startDate?: string;
  endDate?: string;
  replacedBy?: string;
  replaces?: string;
  bio?: string;
  parent?: string;
  hub?: string;
};

export function sanitizeBio(text: string): string {
  return String(text || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/(^|\s)__(.*?)__(\s|$)/g, '$1$2$3')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/\*/g, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\s*->\s*/g, ' — ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toPublicMember(m: RawMember) {
  const startDate = m.startDate ?? m.cohortDate ?? '2025-07-01';
  const endDate = m.endDate ?? '';
  return {
    id: m.id,
    name: m.name,
    arabicName: m.arabicName ?? '',
    role: m.role,
    team: m.team,
    subTrack: m.subTrack ?? '',
    tier: m.tier,
    isAI: Boolean(m.isAI),
    school: m.school ?? 'TF Unions',
    grade: m.grade ?? '',
    cohortDate: startDate,
    startDate,
    endDate,
    status: endDate ? 'alumni' : 'active',
    replacedBy: m.replacedBy ?? '',
    replaces: m.replaces ?? '',
    cohortLabel: m.cohortLabel ?? '',
    bio: sanitizeBio(m.bio ?? ''),
    x: m.x,
    y: m.y,
    r: m.r,
    parent: m.parent ?? null,
    hub: m.hub ?? m.team,
  };
}

export const GET: APIRoute = () => {
  const members = (teamData as RawMember[]).map(toPublicMember);
  return new Response(
    JSON.stringify({
      count: members.length,
      teams: [...new Set(members.map((m) => m.team))],
      members,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    },
  );
};
