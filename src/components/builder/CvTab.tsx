import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Locale, SiratyPage } from '../../types/siraty';
import { useI18n } from '../../lib/i18n';

interface CvTabProps {
  page: SiratyPage;
  onChange: (updates: Partial<SiratyPage>) => void;
}

export const CvTab: React.FC<CvTabProps> = ({ page, onChange }) => {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const [skillInput, setSkillInput] = useState('');
  const updateExperienceTranslation = (language: Locale, id: string, field: 'role' | 'company' | 'period' | 'description', value: string) => {
    const current = page.translations?.[language];
    onChange({
      translations: {
        ...page.translations,
        [language]: {
          ...current,
          experiences: {
            ...current?.experiences,
            [id]: { ...current?.experiences?.[id], [field]: value },
          },
        },
      },
    });
  };
  const updateProjectTranslation = (language: Locale, id: string, field: 'title' | 'description', value: string) => {
    const current = page.translations?.[language];
    onChange({
      translations: {
        ...page.translations,
        [language]: {
          ...current,
          projects: { ...current?.projects, [id]: { ...current?.projects?.[id], [field]: value } },
        },
      },
    });
  };
  const updateEducationTranslation = (language: Locale, id: string, field: 'degree' | 'school', value: string) => {
    const current = page.translations?.[language];
    onChange({
      translations: {
        ...page.translations,
        [language]: {
          ...current,
          education: { ...current?.education, [id]: { ...current?.education?.[id], [field]: value } },
        },
      },
    });
  };

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean || page.skills.includes(clean)) return;
    onChange({ skills: [...page.skills, clean] });
    setSkillInput('');
  };

  return (
    <div className="space-y-6 text-sm">
      {/* Skills */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <h3 className="text-xs font-extrabold text-slate-800">{isAr ? 'المهارات' : 'Skills'}</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSkill();
              }
            }}
            placeholder={isAr ? 'أضف مهارة واضغط Enter' : 'Add skill and press Enter'}
            className="h-9 flex-1 rounded-lg border border-slate-300 px-3 text-xs focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={addSkill}
            className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {page.skills.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800"
            >
              {s}
              <button
                type="button"
                onClick={() => onChange({ skills: page.skills.filter((k) => k !== s) })}
                aria-label={`Remove ${s}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Experience */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-slate-800">{isAr ? 'الخبرات العملية' : 'Experience'}</h3>
          <button
            type="button"
            onClick={() =>
              onChange({
                experiences: [
                  ...page.experiences,
                  { id: `exp-${Date.now()}`, role: '', company: '', period: '', description: '' },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
          >
            <Plus className="h-3 w-3" /> {isAr ? 'إضافة' : 'Add'}
          </button>
        </div>
        {page.experiences.map((exp) => (
          <div key={exp.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={exp.role}
                onChange={(e) =>
                  onChange({
                    experiences: page.experiences.map((it) =>
                      it.id === exp.id ? { ...it, role: e.target.value } : it
                    ),
                  })
                }
                placeholder={isAr ? 'المسمى الوظيفي' : 'Role'}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              />
              <input
                type="text"
                value={exp.company}
                onChange={(e) =>
                  onChange({
                    experiences: page.experiences.map((it) =>
                      it.id === exp.id ? { ...it, company: e.target.value } : it
                    ),
                  })
                }
                placeholder={isAr ? 'اسم الشركة' : 'Company'}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={exp.period}
                onChange={(e) =>
                  onChange({
                    experiences: page.experiences.map((it) =>
                      it.id === exp.id ? { ...it, period: e.target.value } : it
                    ),
                  })
                }
                placeholder={isAr ? '2022 - الآن' : '2022 - Present'}
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              />
              <button
                type="button"
                onClick={() => onChange({ experiences: page.experiences.filter((it) => it.id !== exp.id) })}
                className="rounded-lg px-2.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={exp.description}
              onChange={(e) =>
                onChange({
                  experiences: page.experiences.map((it) =>
                    it.id === exp.id ? { ...it, description: e.target.value } : it
                  ),
                })
              }
              placeholder={isAr ? 'وصف مختصر للإنجازات' : 'Key achievements & impact'}
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              {(['ar', 'en'] as const).map((language) => (
                <div key={language} className="space-y-2">
                  <input
                    type="text"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    aria-label={`${language} role`}
                    value={page.translations?.[language]?.experiences?.[exp.id]?.role || ''}
                    onChange={(event) => updateExperienceTranslation(language, exp.id, 'role', event.target.value)}
                    placeholder={language === 'ar' ? 'المسمى بالعربية' : 'Role in English'}
                    className={`h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                  <textarea
                    rows={2}
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    aria-label={`${language} experience description`}
                    value={page.translations?.[language]?.experiences?.[exp.id]?.description || ''}
                    onChange={(event) => updateExperienceTranslation(language, exp.id, 'description', event.target.value)}
                    placeholder={language === 'ar' ? 'وصف الخبرة بالعربية' : 'Experience description in English'}
                    className={`w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Projects */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-slate-800">{isAr ? 'المشاريع والبورتفوليو' : 'Projects & Portfolio'}</h3>
          <button
            type="button"
            onClick={() =>
              onChange({
                projects: [
                  ...page.projects,
                  { id: `proj-${Date.now()}`, title: '', description: '', url: '', tags: [] },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
          >
            <Plus className="h-3 w-3" /> {isAr ? 'إضافة' : 'Add'}
          </button>
        </div>
        {page.projects.map((proj) => (
          <div key={proj.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={proj.title}
                onChange={(e) =>
                  onChange({
                    projects: page.projects.map((it) =>
                      it.id === proj.id ? { ...it, title: e.target.value } : it
                    ),
                  })
                }
                placeholder={isAr ? 'اسم المشروع' : 'Project title'}
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              />
              <button
                type="button"
                onClick={() => onChange({ projects: page.projects.filter((it) => it.id !== proj.id) })}
                className="rounded-lg px-2.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={2}
              value={proj.description}
              onChange={(e) =>
                onChange({
                  projects: page.projects.map((it) =>
                    it.id === proj.id ? { ...it, description: e.target.value } : it
                  ),
                })
              }
              placeholder={isAr ? 'وصف المشروع' : 'Project description'}
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              {(['ar', 'en'] as const).map((language) => (
                <div key={language} className="space-y-2">
                  <input
                    type="text"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    value={page.translations?.[language]?.projects?.[proj.id]?.title || ''}
                    onChange={(event) => updateProjectTranslation(language, proj.id, 'title', event.target.value)}
                    placeholder={language === 'ar' ? 'اسم المشروع بالعربية' : 'Project title in English'}
                    className={`h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                  <textarea
                    rows={2}
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    value={page.translations?.[language]?.projects?.[proj.id]?.description || ''}
                    onChange={(event) => updateProjectTranslation(language, proj.id, 'description', event.target.value)}
                    placeholder={language === 'ar' ? 'وصف المشروع بالعربية' : 'Project description in English'}
                    className={`w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                </div>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                dir="ltr"
                value={proj.url}
                onChange={(e) =>
                  onChange({
                    projects: page.projects.map((it) =>
                      it.id === proj.id ? { ...it, url: e.target.value } : it
                    ),
                  })
                }
                placeholder="https://project-url.com"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono"
              />
              <input
                type="text"
                value={proj.tags.join(', ')}
                onChange={(e) =>
                  onChange({
                    projects: page.projects.map((it) =>
                      it.id === proj.id
                        ? {
                            ...it,
                            tags: e.target.value
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean),
                          }
                        : it
                    ),
                  })
                }
                placeholder={isAr ? 'تاجات مفصولة بفاصلة' : 'Tags (comma separated)'}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              />
            </div>
          </div>
        ))}
      </section>

      {/* Education */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold text-slate-800">{isAr ? 'التعليم' : 'Education'}</h3>
          <button
            type="button"
            onClick={() =>
              onChange({
                education: [...page.education, { id: `edu-${Date.now()}`, degree: '', school: '', period: '' }],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
          >
            <Plus className="h-3 w-3" /> {isAr ? 'إضافة' : 'Add'}
          </button>
        </div>
        {page.education.map((ed) => (
          <div key={ed.id} className="grid gap-2 sm:grid-cols-12 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <input
              type="text"
              value={ed.degree}
              onChange={(e) =>
                onChange({
                  education: page.education.map((it) => (it.id === ed.id ? { ...it, degree: e.target.value } : it)),
                })
              }
              placeholder={isAr ? 'الدرجة العلمية' : 'Degree'}
              className="sm:col-span-5 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
            <div className="sm:col-span-9 grid gap-2 sm:grid-cols-2">
              {(['ar', 'en'] as const).map((language) => (
                <div key={language} className="grid gap-2">
                  <input
                    type="text"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    value={page.translations?.[language]?.education?.[ed.id]?.degree || ''}
                    onChange={(event) => updateEducationTranslation(language, ed.id, 'degree', event.target.value)}
                    placeholder={language === 'ar' ? 'المؤهل بالعربية' : 'Degree in English'}
                    className={`h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                  <input
                    type="text"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    value={page.translations?.[language]?.education?.[ed.id]?.school || ''}
                    onChange={(event) => updateEducationTranslation(language, ed.id, 'school', event.target.value)}
                    placeholder={language === 'ar' ? 'الجامعة بالعربية' : 'School in English'}
                    className={`h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs ${language === 'ar' ? 'font-profile-cairo' : 'font-profile-inter'}`}
                  />
                </div>
              ))}
            </div>
            <input
              type="text"
              value={ed.school}
              onChange={(e) =>
                onChange({
                  education: page.education.map((it) => (it.id === ed.id ? { ...it, school: e.target.value } : it)),
                })
              }
              placeholder={isAr ? 'الجامعة' : 'University'}
              className="sm:col-span-4 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            />
            <div className="sm:col-span-3 flex gap-1">
              <input
                type="text"
                value={ed.period}
                onChange={(e) =>
                  onChange({
                    education: page.education.map((it) => (it.id === ed.id ? { ...it, period: e.target.value } : it)),
                  })
                }
                placeholder="2020"
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              />
              <button
                type="button"
                onClick={() => onChange({ education: page.education.filter((it) => it.id !== ed.id) })}
                className="rounded-lg px-1.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};
