'use client';

// Policy pages (shipping, exchange, refund, privacy, terms): the Super Admin edits the shop's text
// here instead of asking for a code change. English and Bangla are kept apart; a Bangla page with
// no Bangla version shows the English text. Every save keeps the earlier version, so a bad edit
// can be undone with "Restore". The backend checks every save (no HTML, safe links only).
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { AlertTriangle, ExternalLink, FileText, History, Info, Loader2, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage } from '@/lib/apiError';
import { checkPolicyText } from '@/lib/policyText';
import { useAuth } from '@/redux/store/hooks/useAuth';
import {
  useGetPolicyPageQuery,
  useGetPolicyPagesQuery,
  useRestorePolicyPageMutation,
  useSavePolicyPageMutation,
} from '@/redux/store/api/policyPages/policyPagesApi';
import type { PolicyContent, PolicyLang, PolicyPageAdmin, PolicyVersion } from '@/types/policyPages.types';
import PolicyPreview from './PolicyPreview';

const SHOP = 'https://khushbuwaala.com';
const LIMITS = { title: 120, seoTitle: 70, seoDescription: 200, badge: 40 };
/** shipping is drawn left-aligned on the shop, the others centered */
const CENTERED = (slug: string) => slug !== 'shipping-policy';

const EMPTY: PolicyContent = { title: '', seoTitle: '', seoDescription: '', badge: '', lastUpdated: '', body: '' };
const contentOf = (v: PolicyContent | null): PolicyContent =>
  v ? { title: v.title, seoTitle: v.seoTitle, seoDescription: v.seoDescription, badge: v.badge, lastUpdated: v.lastUpdated, body: v.body } : EMPTY;
const same = (a: PolicyContent, b: PolicyContent) => (Object.keys(EMPTY) as (keyof PolicyContent)[]).every((k) => a[k] === b[k]);

const when = (iso: string) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '';

const GUIDE: [string, string][] = [
  ['## Heading', 'a section heading'],
  ['### Smaller heading', 'a heading inside a section'],
  ['- item', 'a list (one item per line)'],
  ['1. item', 'a numbered list'],
  ['**bold**', 'bold words'],
  ['[Track Order](/track-order)', 'a link: a shop page, https://, tel:+880… or mailto:'],
  ['> text', 'green note box'],
  ['!> text', 'amber warning box'],
  ['!! text', 'red important line'],
  ['~ text', 'small grey text'],
  ['---', 'a divider line'],
  ['| Inside Dhaka | ৳60 | Within 1 day |', 'a row of boxes (delivery charges)'],
];

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={id} className="text-xs font-semibold text-gray-700">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
}

function Editor({ page, lang, isSuperAdmin, onDirty }: { page: PolicyPageAdmin; lang: PolicyLang; isSuperAdmin: boolean; onDirty: (d: boolean) => void }) {
  const confirm = useConfirm();
  const current = page[lang];
  const english = page.en;
  const [draft, setDraft] = useState<PolicyContent>(contentOf(current));
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [savePage, { isLoading: saving }] = useSavePolicyPageMutation();
  const [restorePage, { isLoading: restoring }] = useRestorePolicyPageMutation();
  const [warnings, setWarnings] = useState<string[]>(page.warnings[lang]);

  const base = contentOf(current);
  const dirty = !same(draft, base);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const problems = useMemo(() => {
    const out = [...checkPolicyText(draft.body).problems];
    if (!draft.title.trim()) out.push('The page heading is empty.');
    if (!draft.seoDescription.trim()) out.push('The Google description is empty.');
    return out;
  }, [draft]);

  const set = (k: keyof PolicyContent) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const shopUrl = `${SHOP}${lang === 'bn' ? '/bn' : ''}/${page.slug}`;

  const load = async (content: PolicyContent, what: string) => {
    if (dirty && !(await confirm({ title: `Replace your changes with ${what}?`, description: 'What you typed here and did not save will be lost.', confirmText: 'Replace' }))) return;
    setDraft(content);
    setView('edit');
  };

  const save = async () => {
    const ok = await confirm({
      title: `Publish this ${lang === 'bn' ? 'Bangla' : 'English'} page?`,
      description: 'Customers see it on the shop within about 2 minutes. The version showing now is kept, so you can restore it.',
      confirmText: 'Publish',
    });
    if (!ok) return;
    try {
      const res = await savePage({ slug: page.slug, lang, content: draft, baseSavedAt: current?.savedAt ?? '' }).unwrap();
      setWarnings(res.warnings[lang]);
      toast.success(res.saved ? 'Saved. The shop shows it within about 2 minutes.' : 'Nothing changed.');
      if (res.warnings[lang].length) toast.warning('Saved, but check the warning on this page.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the page'));
    }
  };

  const restore = async (v: PolicyVersion) => {
    const ok = await confirm({
      title: 'Put this earlier version back on the shop?',
      description: `The version from ${when(v.savedAt)} (${v.savedByName}) becomes the live page. The one showing now is kept in this list.`,
      confirmText: 'Restore',
    });
    if (!ok) return;
    try {
      const res = await restorePage({ slug: page.slug, lang, savedAt: v.savedAt, baseSavedAt: current?.savedAt ?? '' }).unwrap();
      setDraft(contentOf(res[lang]));
      setWarnings(res.warnings[lang]);
      toast.success('Restored. The shop shows it within about 2 minutes.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not restore that version'));
    }
  };

  const removeBangla = async () => {
    const ok = await confirm({
      title: 'Remove the Bangla version?',
      description: 'The Bangla page will show the English text again. The Bangla text is kept in the earlier versions, so it can be restored.',
      confirmText: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      await savePage({ slug: page.slug, lang: 'bn', remove: true, baseSavedAt: current?.savedAt ?? '' }).unwrap();
      setDraft(EMPTY);
      toast.success('Bangla version removed.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not remove the Bangla version'));
    }
  };

  const history = page.history[lang];

  return (
    <div className="space-y-3">
      {/* status line */}
      <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs text-gray-600">
        {current ? (
          <p>
            Last changed by <span className="font-semibold text-gray-900">{current.savedByName || 'someone'}</span> on{' '}
            <span className="font-semibold text-gray-900">{when(current.savedAt)}</span>
          </p>
        ) : lang === 'bn' ? (
          <p className="flex items-start gap-1.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
            <span>No Bangla version yet: the Bangla page shows the English text. Write one here, or start from the English text.</span>
          </p>
        ) : (
          <p>Not saved yet: the shop shows the built-in text.</p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={shopUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline">
            <ExternalLink className="h-3.5 w-3.5" /> Open on the shop
          </a>
        </div>
      </div>

      {warnings.length ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      ) : null}

      {/* edit / preview switch (side by side from xl) */}
      <div className="flex gap-1 rounded-lg bg-gray-100 p-1 xl:hidden">
        {(['edit', 'preview'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold ${view === v ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'}`}
          >
            {v === 'edit' ? 'Edit' : 'Preview'}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-3 xl:grid-cols-2">
        <div className={`min-w-0 space-y-3 rounded-xl border border-gray-200 bg-white p-3 sm:p-4 ${view === 'edit' ? '' : 'hidden xl:block'}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="pp-title" label="Page heading">
              <Input id="pp-title" value={draft.title} maxLength={LIMITS.title} onChange={set('title')} disabled={!isSuperAdmin} />
            </Field>
            <Field id="pp-badge" label="Small label (optional)" hint='e.g. "7-Day Window"'>
              <Input id="pp-badge" value={draft.badge} maxLength={LIMITS.badge} onChange={set('badge')} disabled={!isSuperAdmin} />
            </Field>
            <Field id="pp-date" label='"Last updated" date (optional)' hint="Shown under the heading. Leave empty to hide it.">
              <Input id="pp-date" type="date" value={draft.lastUpdated} onChange={set('lastUpdated')} disabled={!isSuperAdmin} />
            </Field>
            <Field id="pp-seo-title" label="Google title" hint={`${draft.seoTitle.length}/${LIMITS.seoTitle}. Empty = the heading.`}>
              <Input id="pp-seo-title" value={draft.seoTitle} maxLength={LIMITS.seoTitle} onChange={set('seoTitle')} disabled={!isSuperAdmin} />
            </Field>
          </div>
          <Field id="pp-seo-desc" label="Google description" hint={`${draft.seoDescription.length}/${LIMITS.seoDescription}. About 150 characters works best.`}>
            <Textarea id="pp-seo-desc" rows={2} value={draft.seoDescription} maxLength={LIMITS.seoDescription} onChange={set('seoDescription')} disabled={!isSuperAdmin} />
          </Field>
          <Field id="pp-body" label="Page text">
            <Textarea
              id="pp-body"
              rows={18}
              lang={lang}
              value={draft.body}
              onChange={set('body')}
              disabled={!isSuperAdmin}
              className="min-h-[320px] font-mono text-[13px] leading-relaxed"
            />
          </Field>

          <details className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 text-xs text-gray-700">
            <summary className="cursor-pointer font-semibold text-gray-900">How to write the page text</summary>
            <p className="mt-2">An empty line starts a new paragraph. HTML is not allowed.</p>
            <dl className="mt-2 space-y-1.5">
              {GUIDE.map(([code, what]) => (
                <div key={code} className="min-w-0">
                  <dt className="break-all font-mono text-[12px] text-gray-900">{code}</dt>
                  <dd className="text-gray-600">{what}</dd>
                </div>
              ))}
            </dl>
          </details>

          {problems.length ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
              {problems.map((p) => (
                <p key={p}>• {p}</p>
              ))}
            </div>
          ) : null}

          {isSuperAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={save} disabled={!dirty || problems.length > 0 || saving} className="h-10 sm:h-9">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
              </Button>
              {dirty ? (
                <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={() => load(base, 'the saved version')}>
                  <RotateCcw className="h-4 w-4" /> Undo my changes
                </Button>
              ) : null}
              {lang === 'bn' && english ? (
                <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={() => load(contentOf(english), 'the English text')}>
                  Start from English text
                </Button>
              ) : null}
              {lang === 'en' ? (
                <Button type="button" variant="outline" className="h-10 sm:h-9" onClick={() => load(page.builtIn, 'the original built-in text')}>
                  Load original text
                </Button>
              ) : null}
              {lang === 'bn' && current ? (
                <Button type="button" variant="outline" className="h-10 text-rose-700 sm:h-9" onClick={removeBangla} disabled={saving}>
                  <Trash2 className="h-4 w-4" /> Remove Bangla
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-gray-500">Only the Super Admin can change these pages.</p>
          )}
        </div>

        <div className={`min-w-0 ${view === 'preview' ? '' : 'hidden xl:block'}`}>
          <p className="mb-1.5 text-xs font-semibold text-gray-500">Preview (how the shop shows it)</p>
          {draft.body.trim() ? (
            <PolicyPreview content={draft} centered={CENTERED(page.slug)} />
          ) : (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">Nothing to preview yet.</p>
          )}
        </div>
      </div>

      {page.factPlaces.length ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
          <p className="font-semibold">The same facts are also stated here. Change them too if a rule changes:</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {page.factPlaces.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
          <History className="h-4 w-4 text-gray-500" /> Earlier versions ({lang === 'bn' ? 'Bangla' : 'English'})
        </h3>
        {history.length === 0 ? (
          <p className="mt-1 text-xs text-gray-500">None yet. Each save keeps the version it replaces (the last 10).</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {history.map((v) => (
              <li key={v.savedAt} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-gray-900">{when(v.savedAt)}</p>
                  <p className="truncate text-gray-500">
                    {v.savedByName || 'someone'} · {v.body.length.toLocaleString('en-US')} characters
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => load(contentOf(v), 'this earlier version')}>
                    Open in editor
                  </Button>
                  {isSuperAdmin ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => restore(v)} disabled={restoring}>
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function PolicyPagesPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const confirm = useConfirm();
  const { data: pages, isLoading } = useGetPolicyPagesQuery();
  const [slug, setSlug] = useState('shipping-policy');
  const [lang, setLang] = useState<PolicyLang>('en');
  const [dirty, setDirty] = useState(false);
  const { data: page, isFetching, isError, error } = useGetPolicyPageQuery(slug);

  // leaving with unsaved text asks first (other page, other language, closing the tab)
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);

  const go = async (nextSlug: string, nextLang: PolicyLang) => {
    if (nextSlug === slug && nextLang === lang) return;
    if (dirty && !(await confirm({ title: 'Leave without saving?', description: 'Your changes on this page will be lost.', confirmText: 'Leave' }))) return;
    setDirty(false);
    setSlug(nextSlug);
    setLang(nextLang);
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-3 p-3 sm:p-4">
      <div className="flex items-start gap-2.5">
        <div className="shrink-0 rounded-lg border border-green-100 bg-green-50 p-1.5 text-green-700">
          <FileText className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-bold leading-tight text-gray-900">Policy pages</h1>
          <p className="mt-0.5 text-xs text-gray-500">
            The shop&apos;s shipping, exchange, refund, privacy and terms pages, in English and Bangla. Changes show on the shop within about 2 minutes.
          </p>
        </div>
      </div>

      {!isSuperAdmin ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          You can read these pages here; only the Super Admin can change them.
        </p>
      ) : null}

      {/* which page */}
      {isLoading ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {(pages ?? []).map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => go(p.slug, lang)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                p.slug === slug ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {p.title.replace(/ — Khushbuwaala$/, '')}
              {p.bn ? <span className="ml-1 font-normal opacity-80">· বাংলা</span> : null}
            </button>
          ))}
        </div>
      )}

      {/* which language */}
      <div className="flex gap-1 border-b border-gray-200">
        {(
          [
            ['en', 'English'],
            ['bn', 'বাংলা (Bangla)'],
          ] as const
        ).map(([l, label]) => (
          <button
            key={l}
            type="button"
            onClick={() => go(slug, l)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${lang === l ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-500'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {isError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{apiErrorMessage(error, 'Could not load the page')}</p>
      ) : !page || (isFetching && page.slug !== slug) ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        // a new editor (fresh draft) for each page, language and saved version
        <Editor key={`${page.slug}:${lang}:${page[lang]?.savedAt ?? 'none'}`} page={page} lang={lang} isSuperAdmin={isSuperAdmin} onDirty={setDirty} />
      )}

      <p className="text-[11px] text-gray-500">
        The home page banners and announcement bar are in <Link href="/storefront" className="font-semibold text-emerald-700 hover:underline">Website → Homepage</Link>.
      </p>
    </div>
  );
}
