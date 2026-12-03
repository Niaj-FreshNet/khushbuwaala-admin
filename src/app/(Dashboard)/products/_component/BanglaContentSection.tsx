'use client';

// Bangla text of a product for the storefront's Bangla pages (/bn/...).
// English (read only, for reference) on the left, Bangla on the right. Saved with its own button,
// separately from the English form above. "Draft with AI" only fills the fields: staff read,
// edit and then press Save; nothing reaches the shop before that.
import { useEffect, useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Languages, Loader2, Save, Sparkles, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDraftProductBanglaMutation, useSaveProductBanglaMutation } from '@/redux/store/api/product/productApi';
import type { IProductResponse, ProductBangla } from '@/types/product.types';
import { apiErrorMessage } from '@/lib/apiError';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { RichDescriptionEditor } from './RichDescriptionEditor';

type BanglaForm = {
  name: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  aliases: string;
};

const toForm = (bn: ProductBangla | null | undefined): BanglaForm => ({
  name: bn?.name ?? '',
  description: bn?.description ?? '',
  metaTitle: bn?.metaTitle ?? '',
  metaDescription: bn?.metaDescription ?? '',
  aliases: (bn?.aliases ?? []).join(', '),
});

const splitAliases = (text: string): string[] =>
  text
    .split(/[,\n]/)
    .map((a) => a.trim())
    .filter(Boolean);

const savedOn = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export function BanglaContentSection({ product }: { product: IProductResponse }) {
  const form = useForm<BanglaForm>({ defaultValues: toForm(product.bn) });
  const [saveBangla, { isLoading: saving }] = useSaveProductBanglaMutation();
  const [draftBangla, { isLoading: drafting }] = useDraftProductBanglaMutation();
  const confirm = useConfirm();
  const [note, setNote] = useState('');
  const [aiNote, setAiNote] = useState<string | null>(null);

  // when the product is loaded again after a save, show what the server kept
  useEffect(() => {
    form.reset(toForm(product.bn));
  }, [product.bn, form]);

  const englishHtml = useMemo(() => product.description || '', [product.description]);
  const dirty = form.formState.isDirty;
  const lastSaved = savedOn(product.bn?.updatedAt);

  const onDraft = async () => {
    if (dirty && !(await confirm({ title: 'Replace the Bangla text with a new AI draft?', description: 'Your unsaved changes in the Bangla boxes will be lost.', confirmText: 'Replace' }))) return;
    try {
      const res = await draftBangla({ id: product.id, note: note.trim() || undefined }).unwrap();
      const d = res.data.draft;
      form.reset(toForm(product.bn), { keepDefaultValues: true });
      form.setValue('name', d.name ?? '', { shouldDirty: true });
      form.setValue('description', d.description ?? '', { shouldDirty: true });
      form.setValue('metaTitle', d.metaTitle ?? '', { shouldDirty: true });
      form.setValue('metaDescription', d.metaDescription ?? '', { shouldDirty: true });
      form.setValue('aliases', (d.aliases ?? []).join(', '), { shouldDirty: true });
      setAiNote(d.note);
      toast.success(`AI draft ready. Read it, fix anything, then press Save Bangla. (${res.data.left} drafts left today)`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The AI could not write a draft. Try again.'));
    }
  };

  const onSave = form.handleSubmit(async (values) => {
    try {
      await saveBangla({
        id: product.id,
        body: {
          name: values.name.trim() || null,
          description: values.description.trim() || null,
          metaTitle: values.metaTitle.trim() || null,
          metaDescription: values.metaDescription.trim() || null,
          aliases: splitAliases(values.aliases),
        },
      }).unwrap();
      setAiNote(null);
      toast.success('Bangla text saved. The shop shows it within about two minutes.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the Bangla text.'));
    }
  });

  return (
    <FormProvider {...form}>
      <section className="rounded-xl border border-emerald-200 bg-white p-3 sm:p-4 space-y-3 text-xs shadow-2xs" aria-labelledby="bn-title">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-emerald-100 pb-2">
          <div className="min-w-0">
            <h2 id="bn-title" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-gray-900">
              <Languages className="h-4 w-4 text-emerald-600" /> Bangla (বাংলা) for the shop&apos;s Bangla pages
            </h2>
            <p className="mt-0.5 text-[11px] text-gray-500">
              Saved separately with its own button. Empty boxes show the English on the Bangla pages.
              {lastSaved ? ` Last saved ${lastSaved}${product.bn?.updatedBy ? ` by ${product.bn.updatedBy}` : ''}.` : ' Not written yet.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onDraft} disabled={drafting || saving} className="h-8 text-xs font-semibold">
              {drafting ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1 h-3.5 w-3.5" />}
              {drafting ? 'Writing… (up to a minute)' : 'Draft Bangla with AI'}
            </Button>
            <Button type="button" size="sm" onClick={onSave} disabled={saving || drafting || !dirty} className="h-8 bg-emerald-700 text-xs font-bold text-white hover:bg-emerald-800">
              {saving ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}
              Save Bangla
            </Button>
          </div>
        </div>

        <div>
          <Label htmlFor="bn-note" className="text-[11px] font-semibold text-gray-700">Note for the AI (optional)</Label>
          <Input
            id="bn-note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. mention it is popular for Eid gifts"
            className="mt-1 h-8 border-gray-300 text-xs"
          />
        </div>

        {aiNote && (
          <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span><strong>AI says check:</strong> {aiNote}</span>
          </p>
        )}
        {dirty && <p className="text-[11px] font-semibold text-amber-700">Unsaved Bangla changes: press Save Bangla to publish them.</p>}

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {/* English, for reference */}
          <div className="min-w-0 space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">English (from the form above)</p>
            <div>
              <p className="text-[11px] font-semibold text-gray-600">Name</p>
              <p className="text-sm font-semibold text-gray-900 break-words">{product.name}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-gray-600">Description</p>
              <div
                className="max-h-96 overflow-y-auto rounded border border-gray-200 bg-white p-2 text-xs leading-relaxed text-gray-800 break-words [&_li]:ml-4 [&_li]:list-disc [&_p]:mb-2"
                dangerouslySetInnerHTML={{ __html: englishHtml || '<p>(no description)</p>' }}
              />
            </div>
            {(product.metaTitle || product.metaDescription) && (
              <div>
                <p className="text-[11px] font-semibold text-gray-600">Google title / description</p>
                <p className="text-xs text-gray-800 break-words">{product.metaTitle}</p>
                <p className="text-xs text-gray-600 break-words">{product.metaDescription}</p>
              </div>
            )}
          </div>

          {/* Bangla, editable */}
          <div className="min-w-0 space-y-2.5" lang="bn">
            <div>
              <Label htmlFor="bn-name" className="text-[11px] font-semibold text-gray-700">Name in Bangla letters (for display and search)</Label>
              <Input id="bn-name" {...form.register('name')} maxLength={120} placeholder="যেমন: ডিওর সভাজ" className="mt-1 h-8 border-gray-300 text-sm" />
              <p className="mt-0.5 text-[10.5px] text-gray-500">The shop still shows the English name first; this is the Bangla spelling under it.</p>
            </div>
            <RichDescriptionEditor name="description" label="Story / description in Bangla" placeholder="বাংলায় পণ্যের গল্প লিখুন…" maxLength={6000} />
            <div>
              <Label htmlFor="bn-aliases" className="text-[11px] font-semibold text-gray-700">Other spellings customers type (search only)</Label>
              <Textarea
                id="bn-aliases"
                {...form.register('aliases')}
                rows={2}
                placeholder="সোভাজ, সাভেজ, sovaj"
                className="mt-1 border-gray-300 text-sm"
              />
              <p className="mt-0.5 text-[10.5px] text-gray-500">Separate with commas. Bangla or English letters. Up to 20.</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="bn-mt" className="text-[11px] font-semibold text-gray-700">Google title (Bangla)</Label>
                <Input id="bn-mt" {...form.register('metaTitle')} maxLength={90} className="mt-1 h-8 border-gray-300 text-sm" />
              </div>
              <div>
                <Label htmlFor="bn-md" className="text-[11px] font-semibold text-gray-700">Google description (Bangla)</Label>
                <Textarea id="bn-md" {...form.register('metaDescription')} maxLength={300} rows={2} className="mt-1 border-gray-300 text-sm" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </FormProvider>
  );
}
