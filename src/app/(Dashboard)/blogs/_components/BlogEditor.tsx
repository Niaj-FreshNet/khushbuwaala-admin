'use client';

import 'jodit/es5/jodit.min.css';
import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, ExternalLink, Eye, Loader2, Plus, Search, Sparkles, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import Thumb from '@/components/admin/Thumb';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { useResolvedTheme } from '@/lib/theme';
import { apiErrorMessage } from '@/lib/apiError';
import { uploadToCloudinary } from '@/lib/helper/uploadToCloudinary';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { useSearchProductsQuery } from '@/redux/store/api/product/productApi';
import {
  BLOG_CATEGORIES,
  useAddBlogMutation,
  useDraftBlogBanglaMutation,
  useUpdateBlogMutation,
  type AdminBlog,
  type BlogFaq,
} from '@/redux/store/api/blog/blogApi';

const JoditEditor = dynamic(() => import('jodit-react'), { ssr: false });

type PickedProduct = { slug: string; name: string; image?: string | null; published?: boolean };
type Lang = 'en' | 'bn';

const MAX_PRODUCTS = 8;
const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').split(/\s+/).filter(Boolean).length;
const emptyHtml = (html: string) => !html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, '').trim();
const cleanFaqs = (list: BlogFaq[]) => list.filter((f) => f.question.trim() && f.answer.trim());

function FaqList({ faqs, onChange, bangla }: { faqs: BlogFaq[]; onChange: (f: BlogFaq[]) => void; bangla?: boolean }) {
  const set = (i: number, field: keyof BlogFaq, v: string) => onChange(faqs.map((f, j) => (j === i ? { ...f, [field]: v } : f)));
  return (
    <div className="space-y-2">
      {faqs.map((f, i) => (
        <div key={i} className="space-y-1.5 rounded-lg border border-gray-200 bg-gray-50 p-2">
          <div className="flex gap-2">
            <Input value={f.question} onChange={(e) => set(i, 'question', e.target.value)} placeholder={bangla ? 'প্রশ্ন' : 'Question'} className="h-9 bg-white text-sm" />
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-gray-500" onClick={() => onChange(faqs.filter((_, j) => j !== i))} aria-label="Remove question">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <Textarea value={f.answer} onChange={(e) => set(i, 'answer', e.target.value)} placeholder={bangla ? 'উত্তর' : 'Answer'} rows={2} className="bg-white text-sm" />
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="h-9 gap-1 text-xs" onClick={() => onChange([...faqs, { question: '', answer: '' }])}>
        <Plus className="h-3.5 w-3.5" /> Add a question
      </Button>
    </div>
  );
}

function ProductPicker({ picked, onChange }: { picked: PickedProduct[]; onChange: (p: PickedProduct[]) => void }) {
  const [term, setTerm] = useState('');
  const q = term.trim();
  const { data, isFetching } = useSearchProductsQuery({ searchTerm: q, limit: 8 }, { skip: q.length < 2 });
  const hits = (data?.data ?? []).filter((h) => !picked.some((p) => p.slug === h.slug));
  const move = (i: number, d: number) => {
    const next = [...picked];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {picked.length > 0 && (
        <ul className="space-y-1.5">
          {picked.map((p, i) => (
            <li key={p.slug} className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white p-1.5">
              <Thumb src={p.image || '/images/placeholder.webp'} alt="" size={40} className="h-10 w-10 shrink-0 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{p.name}</p>
                <p className="truncate text-[11px] text-gray-500">
                  {p.slug}
                  {p.published === false && <span className="ml-1 font-semibold text-amber-700">· hidden in shop, not shown</span>}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</Button>
              <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" disabled={i === picked.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-gray-500" onClick={() => onChange(picked.filter((x) => x.slug !== p.slug))} aria-label="Remove product">
                <X className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {picked.length < MAX_PRODUCTS ? (
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search a product to show in the article" className="h-10 pl-8 text-sm" />
          {q.length >= 2 && (
            <div className="mt-1 max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-sm">
              {isFetching && <p className="p-2 text-xs text-gray-500">Searching…</p>}
              {!isFetching && hits.length === 0 && <p className="p-2 text-xs text-gray-500">No product found.</p>}
              {hits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className="flex w-full items-center gap-2 p-2 text-left hover:bg-emerald-50"
                  onClick={() => {
                    onChange([...picked, { slug: h.slug, name: h.name, image: h.primaryImage }]);
                    setTerm('');
                  }}
                >
                  <Thumb src={h.primaryImage || '/images/placeholder.webp'} alt="" size={32} className="h-8 w-8 shrink-0 rounded object-cover" />
                  <span className="truncate text-sm">{h.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-gray-500">At most {MAX_PRODUCTS} products per article.</p>
      )}
    </div>
  );
}

/** One editor for new and existing articles. New ones get the Bangla tab after the first save. */
export default function BlogEditor({ blog }: { blog?: AdminBlog }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { user } = useAuth();
  const canDraftBangla = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const theme = useResolvedTheme();

  const [addBlog, { isLoading: adding }] = useAddBlogMutation();
  const [updateBlog, { isLoading: updating }] = useUpdateBlogMutation();
  const [draftBangla, { isLoading: drafting }] = useDraftBlogBanglaMutation();
  const saving = adding || updating;

  const [lang, setLang] = useState<Lang>('en');
  const [title, setTitle] = useState(blog?.title ?? '');
  const [slug, setSlug] = useState(blog?.slug ?? '');
  const [category, setCategory] = useState(blog?.category ?? '');
  const [content, setContent] = useState(blog?.content ?? '');
  const [metaTitle, setMetaTitle] = useState(blog?.metaTitle ?? '');
  const [metaDescription, setMetaDescription] = useState(blog?.metaDescription ?? '');
  const [keywords, setKeywords] = useState(blog?.keywords ?? '');
  const [faqs, setFaqs] = useState<BlogFaq[]>(blog?.faqs?.length ? blog.faqs : []);
  const [imageUrl, setImageUrl] = useState<string | null>(blog?.imageUrl ?? null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageAltText, setImageAltText] = useState(blog?.imageAltText ?? '');
  const [isPublish, setIsPublish] = useState(blog?.isPublish ?? false);
  const [products, setProducts] = useState<PickedProduct[]>(
    (blog?.productSlugs ?? []).map((s) => {
      const p = blog?.products.find((x) => x.slug === s);
      return p ? { slug: s, name: p.name, image: p.primaryImage, published: p.published } : { slug: s, name: `${s} (not found)` };
    }),
  );

  const [bnTitle, setBnTitle] = useState(blog?.bn?.title ?? '');
  const [bnContent, setBnContent] = useState(blog?.bn?.content ?? '');
  const [bnMetaTitle, setBnMetaTitle] = useState(blog?.bn?.metaTitle ?? '');
  const [bnMetaDescription, setBnMetaDescription] = useState(blog?.bn?.metaDescription ?? '');
  const [bnFaqs, setBnFaqs] = useState<BlogFaq[]>(blog?.bn?.faqs ?? []);
  const [aiNote, setAiNote] = useState('');
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  // Jodit keeps its own copy of the text; the editors get their first value once and report changes on blur.
  const [editorKey, setEditorKey] = useState(0);
  const joditConfig = useMemo(
    () => ({
      readonly: false,
      theme: theme === 'dark' ? 'dark' : 'default',
      height: 460,
      toolbarButtonSize: 'middle' as const,
      toolbarAdaptive: true,
      showCharsCounter: false,
      showWordsCounter: true,
      showXPathInStatusbar: false,
      askBeforePasteHTML: false,
      buttons: ['paragraph', '|', 'bold', 'italic', '|', 'ul', 'ol', '|', 'link', 'image', 'table', '|', 'hr', 'undo', 'redo', '|', 'source', 'fullsize'],
    }),
    [theme],
  );

  const imagePreview = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : imageUrl), [imageFile, imageUrl]);

  const checks = useMemo(() => {
    const list: { ok: boolean; text: string }[] = [];
    const n = words(content);
    const effTitle = metaTitle.trim() || title.trim();
    list.push({ ok: !!category, text: category ? 'Category chosen' : 'Choose a category' });
    list.push({ ok: effTitle.length > 0 && effTitle.length <= 60, text: `Google title ${effTitle.length}/60 characters${effTitle.length > 60 ? ': Google will cut it' : ''}` });
    list.push({ ok: metaDescription.trim().length >= 70 && metaDescription.trim().length <= 155, text: `Google description ${metaDescription.trim().length}/155 characters${metaDescription.trim().length < 70 ? ': write at least 70' : ''}` });
    list.push({ ok: n >= 800, text: `${n} words${n < 800 ? ': guides do better at 800 or more' : ''}` });
    list.push({ ok: !!imagePreview, text: imagePreview ? 'Cover picture added' : 'Add a cover picture (1200 × 630)' });
    list.push({ ok: !imagePreview || !!imageAltText.trim(), text: imageAltText.trim() || !imagePreview ? 'Cover picture described' : 'Describe the cover picture (alt text)' });
    list.push({ ok: products.length > 0, text: products.length ? `${products.length} product${products.length > 1 ? 's' : ''} shown under the article` : 'Pick at least one product to show' });
    list.push({ ok: !/\[[^\]]{3,}\]/.test(content.replace(/<[^>]*>/g, '')), text: 'No [placeholder] text left in the article' });
    return list;
  }, [category, content, imageAltText, imagePreview, metaDescription, metaTitle, products.length, title]);

  const onImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return void toast.error('Only JPG, PNG or WebP pictures');
    if (file.size > 10 * 1024 * 1024) return void toast.error('The picture must be under 10 MB');
    setImageFile(file);
  };

  const save = async () => {
    if (!title.trim()) return void toast.error('Write a title first');
    if (emptyHtml(content)) return void toast.error('The article has no text yet');
    if (isPublish && !blog?.isPublish && checks.some((c) => !c.ok)) {
      const ok = await confirm({
        title: 'Publish with open points?',
        description: `Still open: ${checks.filter((c) => !c.ok).map((c) => c.text).join('; ')}.`,
      });
      if (!ok) return;
    }
    try {
      let cover = imageUrl;
      if (imageFile) {
        const t = toast.loading('Uploading the cover picture…');
        try {
          cover = await uploadToCloudinary(imageFile, 'blogs');
        } finally {
          toast.dismiss(t);
        }
        setImageUrl(cover);
        setImageFile(null);
      }
      const hasBnText = bnTitle.trim() || !emptyHtml(bnContent);
      const payload: Record<string, unknown> = {
        title: title.trim(),
        content,
        category: category || null,
        imageUrl: cover,
        imageAltText: imageAltText.trim() || null,
        metaTitle: metaTitle.trim() || null,
        metaDescription: metaDescription.trim() || null,
        keywords: keywords.trim() || null,
        faqs: cleanFaqs(faqs),
        productSlugs: products.map((p) => p.slug),
        isPublish,
      };
      if (slug.trim() && slug.trim() !== blog?.slug) payload.slug = slug.trim();
      if (blog) {
        payload.bn = hasBnText
          ? { title: bnTitle, content: bnContent, metaTitle: bnMetaTitle || null, metaDescription: bnMetaDescription || null, faqs: cleanFaqs(bnFaqs) }
          : null;
        const res = await updateBlog({ id: blog.id, data: payload }).unwrap();
        if (res.data?.slug) setSlug(res.data.slug);
        toast.success(isPublish ? 'Saved. The website shows it within two minutes.' : 'Saved as draft');
      } else {
        const res = await addBlog(payload).unwrap();
        toast.success('Article created');
        router.replace(`/blogs/${res.data.id}/edit`);
      }
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the article'));
    }
  };

  const runBanglaDraft = async () => {
    if (!blog) return;
    if (bnTitle.trim() || !emptyHtml(bnContent)) {
      const ok = await confirm({ title: 'Replace the Bangla text?', description: 'The AI draft replaces what is in the Bangla tab now. Nothing is saved until you press Save.' });
      if (!ok) return;
    }
    setAiMessage(null);
    try {
      const res = await draftBangla({ id: blog.id, note: aiNote.trim() || undefined }).unwrap();
      const d = res.data.draft;
      setBnTitle(d.title);
      setBnContent(d.content);
      setBnMetaTitle(d.metaTitle ?? '');
      setBnMetaDescription(d.metaDescription ?? '');
      setBnFaqs(d.faqs ?? []);
      setEditorKey((k) => k + 1);
      setAiMessage(`${d.note ? `Note from the AI: ${d.note} ` : ''}Read it through, then press Save. Drafts left today: ${res.data.left}.`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The AI could not write the Bangla draft'));
    }
  };

  const field = 'text-xs font-semibold text-gray-700';
  const counter = (n: number, max: number) => <span className={n > max ? 'text-rose-600' : 'text-gray-400'}>{n}/{max}</span>;

  return (
    <div className="w-full px-2 py-2 text-sm sm:px-4">
      <div className="mb-3 flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-base font-bold text-gray-900">{blog ? 'Edit article' : 'New article'}</h1>
          {blog && <p className="truncate text-xs text-gray-500">{blog.url}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {blog && (
            <>
              <a href={blog.previewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1 rounded-md border border-gray-200 px-3 text-xs font-medium text-gray-700 hover:bg-gray-50">
                <Eye className="h-4 w-4" /> Preview saved version
              </a>
              {blog.isPublish && (
                <a href={blog.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1 rounded-md border border-gray-200 px-3 text-xs font-medium text-gray-700 hover:bg-gray-50">
                  <ExternalLink className="h-4 w-4" /> Open on website
                </a>
              )}
            </>
          )}
          <label className="flex h-9 items-center gap-2 rounded-md border border-gray-200 px-3 text-xs font-semibold text-gray-700">
            <Switch checked={isPublish} onCheckedChange={setIsPublish} className="data-[state=checked]:bg-emerald-600" />
            {isPublish ? 'Published' : 'Draft'}
          </label>
          <Button onClick={save} disabled={saving} className="h-9 bg-emerald-600 px-4 text-xs text-white hover:bg-emerald-700">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-3">
          <div className="flex gap-1 rounded-lg border border-gray-200 bg-white p-1">
            {(['en', 'bn'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                disabled={l === 'bn' && !blog}
                className={`h-9 flex-1 rounded-md text-xs font-semibold disabled:opacity-40 ${lang === l ? 'bg-emerald-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
                title={l === 'bn' && !blog ? 'Save the English article first' : undefined}
              >
                {l === 'en' ? 'English' : `Bangla${bnTitle.trim() ? ' ✓' : ''}`}
              </button>
            ))}
          </div>

          {lang === 'en' ? (
            <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3">
              <div>
                <Label className={field}>Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-10 text-base font-semibold" placeholder="What the article answers, in plain words" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className={field}>Category</Label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-sm">
                    <option value="">Choose…</option>
                    {BLOG_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className={field}>Web address</Label>
                  <Input value={slug} onChange={(e) => setSlug(e.target.value)} className="mt-1 h-10 text-sm" placeholder="made from the title when empty" />
                  {blog?.isPublish && slug.trim() !== blog.slug && <p className="mt-1 text-[11px] text-amber-700">Changing it breaks links people already shared.</p>}
                </div>
              </div>
              <div>
                <Label className={field}>Article</Label>
                <div className="mt-1">
                  <JoditEditor key={`en-${editorKey}`} value={content} config={joditConfig} onBlur={(v: string) => setContent(v)} />
                </div>
                <p className="mt-1 text-[11px] text-gray-500">Use “Heading 2” for sections: they become the contents list. Prices and notes must come from the product pages, never from memory.</p>
              </div>
              <div>
                <Label className={field}>Questions and answers (shown at the end, and to Google)</Label>
                <div className="mt-1">
                  <FaqList faqs={faqs} onChange={setFaqs} />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3">
              {canDraftBangla && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                  <p className="text-xs font-semibold text-emerald-900">Draft the Bangla version with AI</p>
                  <p className="mb-2 text-[11px] text-emerald-800">It translates the saved English article. Save your English changes first.</p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input value={aiNote} onChange={(e) => setAiNote(e.target.value)} placeholder="Optional note, e.g. keep it short" className="h-9 bg-white text-sm" />
                    <Button type="button" onClick={runBanglaDraft} disabled={drafting} className="h-9 shrink-0 gap-1 bg-emerald-700 text-xs text-white hover:bg-emerald-800">
                      {drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      {drafting ? 'Writing… about a minute' : 'Draft Bangla'}
                    </Button>
                  </div>
                  {aiMessage && <p className="mt-2 text-[11px] text-emerald-900">{aiMessage}</p>}
                </div>
              )}
              <div>
                <Label className={field}>Bangla title</Label>
                <Input value={bnTitle} onChange={(e) => setBnTitle(e.target.value)} className="mt-1 h-10 text-base font-semibold" lang="bn" />
              </div>
              <div>
                <Label className={field}>Bangla article</Label>
                <div className="mt-1" lang="bn">
                  <JoditEditor key={`bn-${editorKey}`} value={bnContent} config={joditConfig} onBlur={(v: string) => setBnContent(v)} />
                </div>
                <p className="mt-1 text-[11px] text-gray-500">The Bangla page goes live only with both a title and text. Leave both empty to show English to Bangla readers.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className={field}>Bangla Google title {counter(bnMetaTitle.length, 60)}</Label>
                  <Input value={bnMetaTitle} onChange={(e) => setBnMetaTitle(e.target.value)} className="mt-1 h-10 text-sm" lang="bn" />
                </div>
                <div>
                  <Label className={field}>Bangla Google description {counter(bnMetaDescription.length, 155)}</Label>
                  <Textarea value={bnMetaDescription} onChange={(e) => setBnMetaDescription(e.target.value)} rows={2} className="mt-1 text-sm" lang="bn" />
                </div>
              </div>
              <div>
                <Label className={field}>Bangla questions and answers</Label>
                <div className="mt-1">
                  <FaqList faqs={bnFaqs} onChange={setBnFaqs} bangla />
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="mb-2 text-xs font-bold text-gray-900">Before you publish</p>
            <ul className="space-y-1.5">
              {checks.map((c) => (
                <li key={c.text} className="flex items-start gap-1.5 text-xs">
                  {c.ok ? <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-amber-600" />}
                  <span className={c.ok ? 'text-gray-600' : 'text-gray-900'}>{c.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-bold text-gray-900">Cover picture</p>
            {imagePreview ? (
              <div className="relative overflow-hidden rounded-lg border border-gray-200">
                <Thumb src={imagePreview} alt="" size={340} className="aspect-[1200/630] w-full object-cover" />
                <button type="button" onClick={() => { setImageFile(null); setImageUrl(null); }} className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white" aria-label="Remove picture">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex aspect-[1200/630] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 text-xs text-gray-500 hover:bg-gray-50">
                <Upload className="h-5 w-5" /> Upload 1200 × 630
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onImage} />
              </label>
            )}
            <Input value={imageAltText} onChange={(e) => setImageAltText(e.target.value)} placeholder="What the picture shows" className="h-9 text-sm" />
          </div>

          <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-bold text-gray-900">Products shown under the article</p>
            <ProductPicker picked={products} onChange={setProducts} />
          </div>

          <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-bold text-gray-900">Google</p>
            <div>
              <Label className={field}>Title {counter((metaTitle || title).length, 60)}</Label>
              <Input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="the article title when empty" className="mt-1 h-9 text-sm" />
            </div>
            <div>
              <Label className={field}>Description {counter(metaDescription.length, 155)}</Label>
              <Textarea value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} rows={3} className="mt-1 text-sm" />
            </div>
            <div>
              <Label className={field}>Search words (comma separated)</Label>
              <Input value={keywords} onChange={(e) => setKeywords(e.target.value)} className="mt-1 h-9 text-sm" />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
