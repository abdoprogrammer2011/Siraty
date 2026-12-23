import {
  CertificationItem,
  EducationItem,
  ExperienceItem,
  LanguageItem,
  LinkPlatform,
  Locale,
  ProfileLink,
  ProjectItem,
} from '../types/siraty';
import { isSupabaseConfigured, supabase } from './supabase';
import { z } from 'zod';

const parsedProfileSchema = z.object({
  display_name: z.string().max(120).optional(),
  headline: z.string().max(300).optional(),
  bio: z.string().max(3000).optional(),
  location: z.string().max(300).optional(),
  availability: z.string().max(300).optional(),
  email: z.string().max(254).optional(),
  phone: z.string().max(50).optional(),
  whatsapp: z.string().max(50).optional(),
  website: z.string().max(1000).optional(),
  links: z.array(z.object({
    platform: z.string().max(40),
    label: z.string().max(120),
    url: z.string().max(1000),
  })).max(100).optional(),
  experiences: z.array(z.object({
    role: z.string().max(200),
    company: z.string().max(200),
    period: z.string().max(80),
    description: z.string().max(3000),
  })).max(100).optional(),
  education: z.array(z.object({
    degree: z.string().max(200),
    school: z.string().max(200),
    period: z.string().max(80),
  })).max(100).optional(),
  skills: z.array(z.string().max(100)).max(100).optional(),
  languages: z.array(z.object({
    name: z.string().max(100),
    level: z.string().max(100),
  })).max(100).optional(),
  projects: z.array(z.object({
    title: z.string().max(200),
    description: z.string().max(3000),
    url: z.string().max(1000),
    tags: z.array(z.string().max(80)).max(30),
  })).max(100).optional(),
  certifications: z.array(z.object({
    title: z.string().max(200),
    issuer: z.string().max(200),
    year: z.string().max(20),
  })).max(100).optional(),
}).strict();

const suspiciousText = (value: string) =>
  /^[\s\p{P}\p{S}]*$/u.test(value) ||
  /^(سيب|ليس|الصف الأول|صف الأول|الصف الاول|first grade)$/iu.test(value.trim());

export interface ParsedProfileData {
  display_name?: string;
  headline?: string;
  bio?: string;
  location?: string;
  availability?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  website?: string;
  links?: ProfileLink[];
  experiences?: ExperienceItem[];
  education?: EducationItem[];
  skills?: string[];
  languages?: LanguageItem[];
  projects?: ProjectItem[];
  certifications?: CertificationItem[];
  source: 'supabase-edge' | 'gemini-direct' | 'smart-local';
}

function makeId(prefix: string, idx: number) {
  return `${prefix}-${Date.now()}-${idx}`;
}

function detectPlatform(url: string): LinkPlatform {
  const u = url.toLowerCase();
  if (u.includes('wa.me') || u.includes('whatsapp')) return 'whatsapp';
  if (u.includes('linkedin.com')) return 'linkedin';
  if (u.includes('github.com')) return 'github';
  if (u.includes('behance.net')) return 'behance';
  if (u.includes('instagram.com')) return 'instagram';
  if (u.includes('facebook.com') || u.includes('fb.com')) return 'facebook';
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('x.com') || u.includes('twitter.com')) return 'x';
  if (u.includes('t.me') || u.includes('telegram')) return 'telegram';
  if (u.includes('maps.google') || u.includes('goo.gl/maps')) return 'maps';
  if (u.includes('instapay') || u.includes('ipn.eg')) return 'instapay';
  return 'website';
}

function normalizeParsedResult(
  raw: Record<string, unknown>,
  source: ParsedProfileData['source']
): ParsedProfileData {
  const linksRaw = Array.isArray(raw.links) ? raw.links : [];
  const expRaw = Array.isArray(raw.experiences) ? raw.experiences : [];
  const eduRaw = Array.isArray(raw.education) ? raw.education : [];
  const langRaw = Array.isArray(raw.languages) ? raw.languages : [];
  const projRaw = Array.isArray(raw.projects) ? raw.projects : [];
  const certRaw = Array.isArray(raw.certifications) ? raw.certifications : [];
  const skillsRaw = Array.isArray(raw.skills) ? raw.skills : [];

  const profileRaw = raw.profile && typeof raw.profile === 'object' && !Array.isArray(raw.profile)
    ? raw.profile as Record<string, unknown>
    : null;
  const normalizedName = profileRaw && typeof profileRaw.name === 'string'
    ? profileRaw.name.trim()
    : typeof raw.display_name === 'string'
      ? raw.display_name.trim()
      : undefined;

  return {
    display_name: normalizedName,
    headline: profileRaw && typeof profileRaw.headline === 'string'
      ? profileRaw.headline.trim()
      : typeof raw.headline === 'string' ? raw.headline.trim() : undefined,
    bio: profileRaw && typeof profileRaw.bio === 'string'
      ? profileRaw.bio.trim()
      : typeof raw.bio === 'string' ? raw.bio.trim() : undefined,
    location: profileRaw && typeof profileRaw.location === 'string'
      ? profileRaw.location.trim()
      : typeof raw.location === 'string' ? raw.location.trim() : undefined,
    availability: typeof raw.availability === 'string' ? raw.availability.trim() : undefined,
    email: profileRaw && typeof profileRaw.email === 'string'
      ? profileRaw.email.trim()
      : typeof raw.email === 'string' ? raw.email.trim() : undefined,
    phone: profileRaw && typeof profileRaw.phone === 'string'
      ? profileRaw.phone.trim()
      : typeof raw.phone === 'string' ? raw.phone.trim() : undefined,
    whatsapp: typeof raw.whatsapp === 'string' ? raw.whatsapp.replace(/[^\d]/g, '') : undefined,
    website: typeof raw.website === 'string' ? raw.website.trim() : undefined,
    links: linksRaw
      .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
      .map((l, idx) => {
        const url = String(l.url ?? '').trim();
        const normalizedUrl = url && !/^https?:|^mailto:|^tel:/i.test(url) ? `https://${url}` : url;
        const platform = (l.platform as LinkPlatform) || detectPlatform(normalizedUrl);
        return {
          id: makeId('ai-lnk', idx),
          platform,
          label: String(l.label || platform).trim(),
          url: normalizedUrl,
          enabled: true,
          highlight: idx === 0,
          clicks: 0,
        };
      })
      .filter((l) => Boolean(l.url)),
    experiences: expRaw
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .map((e, idx) => ({
        id: makeId('ai-exp', idx),
        role: String(e.role ?? '').trim(),
        company: String(e.company ?? '').trim(),
        period: String(e.period ?? '').trim(),
        description: String(e.description ?? '').trim(),
      }))
      .filter((e) => e.role || e.company),
    education: eduRaw
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .map((e, idx) => ({
        id: makeId('ai-edu', idx),
        degree: String(e.degree ?? '').trim(),
        school: String(e.school ?? '').trim(),
        period: String(e.period ?? '').trim(),
      }))
      .filter((e) => e.degree || e.school),
    skills: skillsRaw.map((s) => String(s).trim()).filter(Boolean).slice(0, 24),
    languages: langRaw
      .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
      .map((l, idx) => ({
        id: makeId('ai-lang', idx),
        name: String(l.name ?? '').trim(),
        level: String(l.level ?? '').trim(),
      }))
      .filter((l) => l.name),
    projects: projRaw
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx) => ({
        id: makeId('ai-proj', idx),
        title: String(p.title ?? '').trim(),
        description: String(p.description ?? '').trim(),
        url: String(p.url ?? '').trim(),
        tags: Array.isArray(p.tags) ? p.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      }))
      .filter((p) => p.title),
    certifications: certRaw
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c, idx) => ({
        id: makeId('ai-cert', idx),
        title: String(c.title ?? '').trim(),
        issuer: String(c.issuer ?? '').trim(),
        year: String(c.year ?? '').trim(),
      }))
      .filter((c) => c.title),
    source,
  };
}

/**
 * Smart deterministic bilingual (AR/EN) CV parser fallback when Gemini API / Edge Function
 * isn't configured yet. Ensures the AI builder works reliably out of the box.
 */
function smartLocalParse(rawText: string, targetLocale: Locale): ParsedProfileData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?20|0)?\s*1[0125]\d[\s-]?\d{3}[\s-]?\d{4}|\+\d{1,3}[\s-]?\d{6,12}/);
  const urlMatches = rawText.match(/(?:https?:\/\/)?(?:www\.)?(?:linkedin|github|behance|instagram|facebook|tiktok|youtube|x|twitter|t\.me|wa\.me|[\w-]+\.(?:com|io|dev|app|eg|net|org))[^\s,;)]*/gi) || [];

  const email = emailMatch?.[0] || '';
  const phone = phoneMatch?.[0]?.replace(/\s+/g, ' ').trim() || '';
  const digits = phone.replace(/[^\d]/g, '');
  const whatsapp = digits.startsWith('01') && digits.length === 11 ? `20${digits.slice(1)}` : digits;

  // Name & headline heuristics (first non-meta lines)
  const cleanTopLines = lines.filter(
    (l) =>
      !l.includes('@') &&
      !l.toLowerCase().startsWith('http') &&
      !/^(\+?\d[\d\s-]{6,})$/.test(l) &&
      l.length >= 3 &&
      l.length <= 80
  );

  const display_name = cleanTopLines[0]?.replace(/^(name|الاسم)\s*[:\-–]\s*/i, '').trim() || '';
  const headline = cleanTopLines[1]?.replace(/^(title|role|المسمى|الوظيفة)\s*[:\-–]\s*/i, '').trim() || '';

  // Location detection
  const locationLine = lines.find((l) =>
    /(cairo|alexandria|giza|mansoura|egypt|dubai|riyadh|القاهرة|الإسكندرية|الاسكندرية|الجيزة|المنصورة|مصر|دبي|الرياض|جدة)/i.test(l)
  );
  const location = locationLine && locationLine.length <= 50 ? locationLine.replace(/^(location|العنوان|المكان)\s*[:\-–]\s*/i, '').trim() : '';

  // Skills extraction
  const skills: string[] = [];
  const skillSectionIdx = lines.findIndex((l) => /^(skills|technical skills|المهارات|مهارات)/i.test(l));
  if (skillSectionIdx >= 0) {
    for (let i = skillSectionIdx + 1; i < Math.min(skillSectionIdx + 5, lines.length); i++) {
      const l = lines[i];
      if (/^(experience|education|projects|languages|certifications|الخبرات|التعليم|المشاريع|اللغات|الشهادات)/i.test(l)) break;
      l.split(/[,،|•·/]/).forEach((s) => {
        const clean = s.replace(/^[-*]\s*/, '').trim();
        if (clean.length >= 2 && clean.length <= 32 && !skills.includes(clean)) skills.push(clean);
      });
    }
  }
  if (skills.length === 0) {
    const knownKeywords = [
      'React', 'Next.js', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Flutter', 'Supabase',
      'Firebase', 'PostgreSQL', 'SQL', 'Figma', 'UI/UX', 'Photoshop', 'Illustrator', 'SEO',
      'Digital Marketing', 'Sales', 'Excel', 'Project Management', 'Product Management', 'Docker',
      'AWS', 'Tailwind', 'Laravel', 'PHP', 'Java', 'C#', 'Marketing', 'Copywriting', 'Branding',
      'التسويق', 'تصميم', 'برمجة', 'تحليل البيانات', 'إدارة المشاريع', 'مبيعات',
    ];
    for (const kw of knownKeywords) {
      if (new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(rawText) || (kw.match(/[\u0600-\u06FF]/) && rawText.includes(kw))) {
        skills.push(kw);
      }
    }
  }

  // Experience extraction
  const experiences: ExperienceItem[] = [];
  const expIdx = lines.findIndex((l) => /^(experience|work experience|employment|الخبرات|الخبرة)/i.test(l));
  if (expIdx >= 0) {
    let current: ExperienceItem | null = null;
    for (let i = expIdx + 1; i < lines.length; i++) {
      const l = lines[i];
      if (/^(education|skills|projects|languages|certifications|التعليم|المهارات|المشاريع|اللغات|الشهادات)/i.test(l)) break;
      const periodMatch = l.match(/((?:19|20)\d{2}\s*[-–—]\s*(?:(?:19|20)\d{2}|present|now|الآن|حتى الآن))/i);
      if (periodMatch || /^[•\-*]/.test(l) === false && l.includes('|')) {
        if (current) experiences.push(current);
        const parts = l.replace(periodMatch?.[0] ?? '', '').split(/[|–—@]/).map((s) => s.trim()).filter(Boolean);
        current = {
          id: makeId('loc-exp', experiences.length),
          role: parts[0] || l.slice(0, 60),
          company: parts[1] || '',
          period: periodMatch?.[0]?.trim() || '',
          description: '',
        };
      } else if (current) {
        current.description = [current.description, l.replace(/^[•\-*]\s*/, '')].filter(Boolean).join(' ');
      }
    }
    if (current) experiences.push(current);
  }

  // Education extraction
  const education: EducationItem[] = [];
  const eduIdx = lines.findIndex((l) => /^(education|التعليم|المؤهل)/i.test(l));
  if (eduIdx >= 0) {
    for (let i = eduIdx + 1; i < Math.min(eduIdx + 4, lines.length); i++) {
      const l = lines[i];
      if (/^(experience|skills|projects|languages|certifications|الخبرات|المهارات|المشاريع|اللغات|الشهادات)/i.test(l)) break;
      const periodMatch = l.match(/((?:19|20)\d{2}(?:\s*[-–—]\s*(?:19|20)\d{2})?)/);
      const parts = l.replace(periodMatch?.[0] ?? '', '').split(/[|–—,-]/).map((s) => s.trim()).filter(Boolean);
      if (parts[0]) {
        education.push({
          id: makeId('loc-edu', education.length),
          degree: parts[0],
          school: parts[1] || '',
          period: periodMatch?.[0]?.trim() || '',
        });
      }
    }
  }

  // Projects extraction
  const projects: ProjectItem[] = [];
  const projIdx = lines.findIndex((l) => /^(projects|portfolio|المشاريع|أعمال|الأعمال)/i.test(l));
  if (projIdx >= 0) {
    for (let i = projIdx + 1; i < Math.min(projIdx + 6, lines.length); i++) {
      const l = lines[i];
      if (/^(experience|education|skills|languages|certifications|الخبرات|التعليم|المهارات|اللغات|الشهادات)/i.test(l)) break;
      const clean = l.replace(/^[•\-*]\s*/, '').trim();
      const [title, ...rest] = clean.split(/[:\-–—]/);
      if (title?.trim()) {
        projects.push({
          id: makeId('loc-proj', projects.length),
          title: title.trim().slice(0, 60),
          description: rest.join(' - ').trim(),
          url: '',
          tags: skills.slice(0, 2),
        });
      }
    }
  }

  // Links deduplicated
  const seen = new Set<string>();
  const links: ProfileLink[] = [];
  if (whatsapp) {
    links.push({
      id: makeId('loc-lnk', 0),
      platform: 'whatsapp',
      label: targetLocale === 'ar' ? 'تواصل عبر واتساب' : 'Chat on WhatsApp',
      url: `https://wa.me/${whatsapp}`,
      enabled: true,
      highlight: true,
      clicks: 0,
    });
    seen.add('whatsapp');
  }
  for (const rawUrl of urlMatches) {
    if (rawUrl.includes('@')) continue;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const platform = detectPlatform(normalized);
    if (seen.has(normalized.toLowerCase()) || (platform === 'whatsapp' && seen.has('whatsapp'))) continue;
    seen.add(normalized.toLowerCase());
    const prettyLabel =
      platform === 'linkedin' ? 'LinkedIn'
      : platform === 'github' ? 'GitHub'
      : platform === 'behance' ? 'Behance'
      : platform === 'instagram' ? 'Instagram'
      : platform === 'facebook' ? 'Facebook'
      : platform === 'tiktok' ? 'TikTok'
      : platform === 'youtube' ? 'YouTube'
      : platform === 'x' ? 'X'
      : platform === 'telegram' ? 'Telegram'
      : targetLocale === 'ar' ? 'الموقع الشخصي' : 'Website';
    links.push({
      id: makeId('loc-lnk', links.length + 1),
      platform,
      label: prettyLabel,
      url: normalized,
      enabled: true,
      clicks: 0,
    });
  }

  const summaryLine = lines.find(
    (l) =>
      l.length >= 45 &&
      l.length <= 260 &&
      l !== display_name &&
      l !== headline &&
      !l.includes('@') &&
      !/^(experience|education|skills|projects|الخبرات|التعليم|المهارات|المشاريع)/i.test(l)
  );

  return {
    display_name,
    headline,
    bio: summaryLine || '',
    location,
    availability: targetLocale === 'ar' ? 'متاح للفرص والتعاون' : 'Open to opportunities',
    email,
    phone,
    whatsapp,
    website: links.find((l) => l.platform === 'website')?.url || '',
    links: links.slice(0, 8),
    experiences: experiences.slice(0, 6),
    education: education.slice(0, 4),
    skills: skills.slice(0, 16),
    languages: [],
    projects: projects.slice(0, 6),
    certifications: [],
    source: 'smart-local',
  };
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const res = String(reader.result || '');
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.readAsDataURL(file);
  });
}

export async function readFileTextIfPlain(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (
    file.type.startsWith('text/') ||
    name.endsWith('.txt') ||
    name.endsWith('.md') ||
    name.endsWith('.json') ||
    name.endsWith('.csv')
  ) {
    return await file.text();
  }
  return '';
}

export async function parseCvWithAI(options: {
  text: string;
  file?: File | null;
  targetLocale: Locale;
  existingPage?: import('../types/siraty').SiratyPage;
}): Promise<ParsedProfileData> {
  const { text, file, targetLocale, existingPage } = options;

  // 1) Try Supabase Edge Function `parse-cv` (recommended production flow)
  if (supabase && isSupabaseConfigured) {
    const body: Record<string, unknown> = { text, targetLocale, idempotencyKey: crypto.randomUUID() };
    if (existingPage) {
      body.existingPage = {
        display_name: existingPage.display_name,
        headline: existingPage.headline,
        bio: existingPage.bio,
        location: existingPage.location,
        email: existingPage.email,
        phone: existingPage.phone,
        links: existingPage.links,
        experiences: existingPage.experiences,
        education: existingPage.education,
        skills: existingPage.skills,
        projects: existingPage.projects,
        certifications: existingPage.certifications,
      };
    }
    if (file) {
      if (file.size > 5 * 1024 * 1024) throw new Error('CV files must be 5 MB or smaller');
      body.fileBase64 = await fileToBase64(file);
      const fileMimeTypes: Record<string, string> = {
        pdf: 'application/pdf',
        txt: 'text/plain',
        md: 'text/markdown',
        json: 'application/json',
        csv: 'text/csv',
      };
      const extension = file.name.toLowerCase().split('.').pop() || '';
      body.fileMimeType =
        file.type && file.type !== 'application/octet-stream'
          ? file.type
          : fileMimeTypes[extension] || 'application/octet-stream';
    }
    const { data, error } = await supabase.functions.invoke('parse-cv', { body });
    if (error) throw new Error(error.message || 'CV analysis failed');
    if (!data?.data) throw new Error('The CV analysis service returned an invalid response');
    const validation = parsedProfileSchema.safeParse(data.data);
    if (!validation.success) throw new Error('The CV analysis response did not match the required format');
    const safeData = validation.data;
    for (const [field, value] of Object.entries(safeData)) {
      if (typeof value === 'string' && suspiciousText(value)) {
        throw new Error(`The CV analysis returned invalid data for ${field}`);
      }
    }
    return normalizeParsedResult(safeData as unknown as Record<string, unknown>, 'supabase-edge');
  }

  // Smart bilingual deterministic parser for local preview mode.
  const combinedText = text.trim() || (file ? await readFileTextIfPlain(file) : '');
  if (!combinedText) {
    throw new Error(
      targetLocale === 'ar'
        ? 'لو بتجرب بدون مفتاح AI، الصق نص الـ CV أو ارفع ملف TXT/MD.'
        : 'In offline preview mode without an AI key, paste your CV text or upload a TXT/MD file.'
    );
  }
  // Brief realistic UX delay
  await new Promise((r) => setTimeout(r, 650));
  return smartLocalParse(combinedText, targetLocale);
}
