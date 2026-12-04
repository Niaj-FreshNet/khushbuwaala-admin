'use client';

// Check the AI's research, add photo and prices, then create the product.
// Scent facts are saved to Scent review: the Super Admin may approve them here at once,
// otherwise they wait there. Staff (Admin) create the product hidden; the owner publishes.
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FormProvider, useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ImagePlus, Loader2, Plus, Save, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import Thumb from '@/components/admin/Thumb';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage } from '@/lib/apiError';
import { uploadToCloudinary } from '@/lib/helper/uploadToCloudinary';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { useCreateStudioProductMutation, useLazyGetStudioPriceGuideQuery, useUpdateStudioDraftMutation } from '@/redux/store/api/productStudio/productStudioApi';
import type { CreateBody, DraftDetail, PriceGuideRow, VariantInput } from '@/types/productStudio.types';
import type { Gender, ScentDecision } from '@/types/scentReview.types';
import { RichDescriptionEditor } from '../../_component/RichDescriptionEditor';
import { DecisionEditor } from '../../../scent-review/_components/DecisionEditor';
import { Box, startDecision } from '../../../scent-review/_components/shared';

type FormShape = {
  name: string;
  categoryId: string;
  brand: string;
  origin: string;
  gender: Gender;
  supplier: string;
  stock: number;
  description: string;
  metaTitle: string;
  metaDescription: string;
  tags: string;
  bnName: string;
  aliases: string;
  published: boolean;
  approveScent: boolean;
  notDuplicate: boolean;
  primaryImage: string;
  otherImages: string[];
  variants: VariantInput[];
};

const split = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

const startForm = (d: DraftDetail): FormShape => {
  const r = d.draft.research;
  const e = d.draft.edits ?? {};
  return {
    name: e.name ?? r?.name ?? d.draft.name,
    categoryId: e.categoryId ?? r?.categoryId ?? d.draft.categoryId ?? '',
    brand: e.brand ?? r?.brand ?? '',
    origin: e.origin ?? r?.origin ?? '',
    gender: e.gender ?? r?.gender ?? 'UNISEX',
    supplier: e.supplier ?? '',
    stock: e.stock ?? 0,
    description: e.description ?? r?.description ?? '',
    metaTitle: e.metaTitle ?? r?.metaTitle ?? '',
    metaDescription: e.metaDescription ?? r?.metaDescription ?? '',
    tags: (e.tags ?? r?.tags ?? []).join(', '),
    bnName: e.bnName ?? r?.bnName ?? '',
    aliases: (e.aliases ?? r?.aliases ?? []).join(', '),
    published: false,
    approveScent: false,
    notDuplicate: e.notDuplicate ?? false,
    primaryImage: e.primaryImage ?? '',
    otherImages: e.otherImages ?? [],
    variants: e.variants ?? [],
  };
};

const fromGuide = (rows: PriceGuideRow[]): VariantInput[] =>
  rows
    .filter((g) => g.count >= 2 || rows.length <= 3)
    .slice(0, 6)
    .map((g) => ({ size: g.size, unit: (['ML', 'GM', 'PCS'].includes(g.unit) ? g.unit : 'ML') as VariantInput['unit'], price: g.median }));

export function CreateForm({ detail }: { detail: DraftDetail }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { user } = useAuth();
  const isSuper = user?.role === 'SUPER_ADMIN';
  const r = detail.draft.research;
  const isFragrance = (r?.productType ?? 'FRAGRANCE') === 'FRAGRANCE';

  const form = useForm<FormShape>({ defaultValues: startForm(detail) });
  const variants = useFieldArray({ control: form.control, name: 'variants' });
  const [decision, setDecision] = useState<ScentDecision>(() =>
    startDecision({ ...(r?.decision ?? {}) }, (detail.draft.edits?.decision as Partial<ScentDecision> | undefined) ?? null, r?.gender ?? null),
  );
  const [guide, setGuide] = useState<PriceGuideRow[]>(detail.priceGuide);
  const [uploading, setUploading] = useState(false);
  const [loadGuide] = useLazyGetStudioPriceGuideQuery();
  const [save, { isLoading: saving }] = useUpdateStudioDraftMutation();
  const [create, { isLoading: creating }] = useCreateStudioProductMutation();

  const categoryId = form.watch('categoryId');
  const primaryImage = form.watch('primaryImage');
  const otherImages = form.watch('otherImages');
  const published = form.watch('published');
  const approveScent = form.watch('approveScent');

  // price guide follows the chosen category
  useEffect(() => {
    if (!categoryId || categoryId === (detail.draft.edits?.categoryId ?? r?.categoryId ?? detail.draft.categoryId)) return;
    loadGuide(categoryId).unwrap().then(setGuide).catch(() => setGuide([]));
  }, [categoryId, loadGuide, detail.draft.edits?.categoryId, detail.draft.categoryId, r?.categoryId]);

  const catName = useMemo(() => detail.categories.find((c) => c.id === categoryId)?.name ?? '', [detail.categories, categoryId]);

  const body = (v: FormShape): CreateBody => ({
    name: v.name.trim(),
    categoryId: v.categoryId,
    brand: v.brand.trim() || null,
    origin: v.origin.trim() || null,
    gender: v.gender,
    description: v.description,
    metaTitle: v.metaTitle.trim() || null,
    metaDescription: v.metaDescription.trim() || null,
    tags: split(v.tags).slice(0, 25),
    supplier: v.supplier.trim() || null,
    stock: Number(v.stock) || 0,
    published: isSuper ? v.published : false,
    primaryImage: v.primaryImage,
    otherImages: v.otherImages,
    variants: v.variants.map((x) => ({ size: Number(x.size), unit: x.unit, price: Math.round(Number(x.price)), compareAtPrice: x.compareAtPrice ? Math.round(Number(x.compareAtPrice)) : null })),
    decision: isFragrance ? { ...decision, gender: v.gender } : null,
    approveScent: isSuper && isFragrance ? v.approveScent : false,
    bnName: v.bnName.trim() || null,
    aliases: split(v.aliases).slice(0, 20),
    notDuplicate: v.notDuplicate,
  });

  const upload = async (files: FileList | null, primary: boolean) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(Array.from(files).slice(0, primary ? 1 : 8).map((f) => uploadToCloudinary(f, 'khushbuwaala_images/products')));
      if (primary) form.setValue('primaryImage', urls[0], { shouldDirty: true });
      else form.setValue('otherImages', [...form.getValues('otherImages'), ...urls].slice(0, 10), { shouldDirty: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The picture could not be uploaded.'));
    } finally {
      setUploading(false);
    }
  };

  const onSave = async () => {
    try {
      await save({ id: detail.draft.id, edits: body(form.getValues()) }).unwrap();
      form.reset(form.getValues());
      toast.success('Saved. Nothing on the shop changed.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save.'));
    }
  };

  const onCreate = form.handleSubmit(async (v) => {
    const missing: string[] = [];
    if (!v.name.trim()) missing.push('the name');
    if (!v.categoryId) missing.push('the category');
    if (!v.primaryImage) missing.push('the main photo');
    if (!v.variants.length) missing.push('at least one size with a price');
    if (v.variants.some((x) => !(Number(x.size) > 0) || !(Number(x.price) > 0))) missing.push('a size and price on every row');
    if (detail.duplicates.length && !v.notDuplicate) missing.push('the tick "It is a different product" (or discard this draft)');
    if (missing.length) { toast.error(`Add ${missing.join(', ')}.`); return; }
    const ok = await confirm({
      title: v.published && isSuper ? 'Create and publish this product?' : 'Create this product (hidden)?',
      description: [
        v.published && isSuper ? 'It shows on the shop within about two minutes.' : 'It stays hidden until it is published in Products.',
        isFragrance ? (v.approveScent && isSuper ? 'The scent facts are approved and written to the product now.' : 'The scent facts wait in Scent review for approval.') : '',
      ].filter(Boolean).join(' '),
      confirmText: 'Create',
    });
    if (!ok) return;
    try {
      const res = await create({ id: detail.draft.id, body: body(v) }).unwrap();
      toast.success(res.published ? 'Product created and published.' : 'Product created (hidden).', {
        description: res.reviewId && !res.scentApproved ? 'Its scent facts are waiting in Scent review.' : undefined,
      });
      router.push(`/products/${res.productId}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The product could not be created.'));
    }
  });

  const field = 'h-9 w-full rounded-md border border-gray-300 bg-white px-2.5 text-sm';
  const label = 'text-xs font-semibold text-gray-700';

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => { e.preventDefault(); void onCreate(); }} className="space-y-3">
        <Box title="1. Name and category">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="space-y-1"><span className={label}>Product name</span><Input {...form.register('name')} maxLength={120} className="h-9 border-gray-300" /></label>
            <label className="space-y-1">
              <span className={label}>Category</span>
              <select {...form.register('categoryId')} className={field}>
                <option value="">Choose…</option>
                {detail.categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.published ? '' : ' (hidden)'}</option>)}
              </select>
            </label>
            <label className="space-y-1"><span className={label}>Brand</span><Input {...form.register('brand')} placeholder="Khushbuwaala (our own oils)" maxLength={100} className="h-9 border-gray-300" /></label>
            <label className="space-y-1">
              <span className={label}>For</span>
              <select {...form.register('gender')} className={field}>
                <option value="UNISEX">Everyone</option><option value="MALE">Men</option><option value="FEMALE">Women</option>
              </select>
            </label>
            <label className="space-y-1"><span className={label}>Origin country</span><Input {...form.register('origin')} maxLength={100} className="h-9 border-gray-300" /></label>
            <label className="space-y-1"><span className={label}>Supplier (staff only)</span><Input {...form.register('supplier')} maxLength={100} className="h-9 border-gray-300" /></label>
          </div>
        </Box>

        <Box title="2. Description" right={<span className="text-[11px] text-gray-500">Written by the AI from the sources. Read it once.</span>}>
          <RichDescriptionEditor name="description" label="Shop description" maxLength={3000} />
        </Box>

        {isFragrance && (
          <div className="space-y-2">
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-2.5 text-xs text-sky-900">
              <b>3. Scent facts.</b> These go to Scent review. They reach the shop only after the Super Admin approves them
              {isSuper ? ' (you can tick "approve now" at the bottom).' : '.'} Longevity and strength are set only after you smell our own oil.
              {r && !r.decisionOk && r.decisionProblems.length > 0 && <span className="mt-1 block text-amber-800">Still missing: {r.decisionProblems.join(' ')}</span>}
            </div>
            <div className="@container">
              <DecisionEditor value={decision} onChange={setDecision} vocab={detail.vocab} readOnly={false} />
            </div>
          </div>
        )}

        <Box title={isFragrance ? '4. Photos' : '3. Photos'} right={uploading ? <Loader2 className="h-4 w-4 animate-spin text-gray-500" /> : null}>
          <div className="flex flex-wrap items-start gap-3">
            <div className="space-y-1">
              <p className={label}>Main photo (required)</p>
              {primaryImage ? (
                <div className="relative">
                  <Thumb src={primaryImage} alt="Main photo" size={112} className="h-28 w-28 rounded-lg border border-gray-200 object-cover" />
                  <button type="button" onClick={() => form.setValue('primaryImage', '', { shouldDirty: true })} className="absolute -right-2 -top-2 rounded-full bg-white p-0.5 shadow" aria-label="Remove main photo"><X className="h-4 w-4" /></button>
                </div>
              ) : (
                <label className="flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 text-[11px] text-gray-500 hover:border-emerald-400">
                  <ImagePlus className="h-5 w-5" /> Add photo
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files, true)} />
                </label>
              )}
            </div>
            <div className="space-y-1">
              <p className={label}>More photos</p>
              <div className="flex flex-wrap gap-2">
                {otherImages.map((u, i) => (
                  <div key={u} className="relative">
                    <Thumb src={u} alt={`Photo ${i + 2}`} size={72} className="h-18 w-18 rounded-lg border border-gray-200 object-cover" />
                    <button type="button" onClick={() => form.setValue('otherImages', otherImages.filter((x) => x !== u), { shouldDirty: true })} className="absolute -right-2 -top-2 rounded-full bg-white p-0.5 shadow" aria-label="Remove photo"><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <label className="flex h-18 w-18 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400 hover:border-emerald-400">
                  <Plus className="h-5 w-5" />
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => void upload(e.target.files, false)} />
                </label>
              </div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-gray-500">Use our own product photos. The AI never makes or copies photos.</p>
        </Box>

        <Box title={isFragrance ? '5. Sizes and prices' : '4. Sizes and prices'}>
          {guide.length > 0 ? (
            <div className="mb-2 rounded-lg border border-gray-200 bg-gray-50 p-2 text-xs text-gray-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">Similar products in {catName || 'this category'} usually cost:</p>
                <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => variants.replace(fromGuide(guide))}>
                  <Wand2 className="mr-1 h-3.5 w-3.5" /> Use these prices
                </Button>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                {guide.map((g) => (
                  <span key={`${g.size}${g.unit}`} className="tabular-nums">
                    {g.size} {g.unit.toLowerCase()}: <b>৳{g.median.toLocaleString('en-US')}</b>
                    <span className="text-gray-500"> ({g.count === 1 ? '1 product' : `৳${g.low.toLocaleString('en-US')}–${g.high.toLocaleString('en-US')}, ${g.count}`})</span>
                  </span>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-gray-500">From our own live prices, not the AI. Set this product&apos;s real price.</p>
            </div>
          ) : (
            <p className="mb-2 text-xs text-gray-500">Choose a category to see what similar products cost.</p>
          )}
          <div className="space-y-2">
            {variants.fields.map((f, i) => (
              <div key={f.id} className="grid grid-cols-[1fr_1fr] gap-2 rounded-lg border border-gray-200 p-2 sm:grid-cols-[1fr_0.8fr_1fr_1fr_auto] sm:items-end">
                <label className="space-y-1"><span className={label}>Size</span><Input type="number" step="any" min={0} {...form.register(`variants.${i}.size`, { valueAsNumber: true })} className="h-9 border-gray-300" /></label>
                <label className="space-y-1">
                  <span className={label}>Unit</span>
                  <select {...form.register(`variants.${i}.unit`)} className={field}><option value="ML">ml</option><option value="GM">gm</option><option value="PCS">piece</option></select>
                </label>
                <label className="space-y-1"><span className={label}>Price ৳</span><Input type="number" min={1} step={1} {...form.register(`variants.${i}.price`, { valueAsNumber: true })} className="h-9 border-gray-300" /></label>
                <label className="space-y-1"><span className={label}>Was ৳ (optional)</span><Input type="number" min={1} step={1} {...form.register(`variants.${i}.compareAtPrice`, { setValueAs: (x) => (x === '' || x === null ? null : Number(x)) })} className="h-9 border-gray-300" /></label>
                <Button type="button" variant="outline" size="sm" className="h-9 text-rose-600" onClick={() => variants.remove(i)} aria-label="Remove size"><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => variants.append({ size: 6, unit: 'ML', price: 0 })}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Add a size
            </Button>
            <p className="text-[11px] text-gray-500">The size shoppers see first is picked by your rule (12 ml up to ৳1,300, else 6 ml under ৳1,300, else 3 ml).</p>
          </div>
          <label className="mt-2 block max-w-xs space-y-1"><span className={label}>Stock now (ml/gm/pieces, optional)</span><Input type="number" min={0} step="any" {...form.register('stock', { valueAsNumber: true })} className="h-9 border-gray-300" /></label>
        </Box>

        <Box title={isFragrance ? '6. Google and search' : '5. Google and search'}>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="space-y-1"><span className={label}>Google title (up to 60 letters)</span><Input {...form.register('metaTitle')} maxLength={90} className="h-9 border-gray-300" /></label>
            <label className="space-y-1"><span className={label}>Google description (up to 155 letters)</span><Textarea {...form.register('metaDescription')} maxLength={200} rows={2} className="border-gray-300 text-sm" /></label>
            <label className="space-y-1 sm:col-span-2"><span className={label}>Search words (comma separated)</span><Textarea {...form.register('tags')} rows={2} className="border-gray-300 text-sm" /></label>
            <label className="space-y-1" lang="bn"><span className={label}>Name in Bangla letters</span><Input {...form.register('bnName')} maxLength={120} className="h-9 border-gray-300" /></label>
            <label className="space-y-1" lang="bn"><span className={label}>Other spellings customers type</span><Input {...form.register('aliases')} className="h-9 border-gray-300" /></label>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">The Bangla story can be written later in the product&apos;s Bangla section (Draft Bangla with AI).</p>
        </Box>

        <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 sm:p-4">
          {detail.duplicates.length > 0 && (
            <label className="flex items-start gap-2 text-sm text-rose-900">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-rose-600" {...form.register('notDuplicate')} />
              <span>It is a different product from {detail.duplicates.map((d) => `"${d.name}"`).join(', ')}.</span>
            </label>
          )}
          {isSuper ? (
            <>
              {isFragrance && (
                <label className="flex items-start gap-2 text-sm text-gray-800">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" {...form.register('approveScent')} />
                  <span>Approve the scent facts now <span className="block text-xs text-gray-500">I checked them against the sources. Otherwise they wait in Scent review.</span></span>
                </label>
              )}
              <label className="flex items-start gap-2 text-sm text-gray-800">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" {...form.register('published')} />
                <span>Publish on the shop now <span className="block text-xs text-gray-500">Leave it off to create it hidden and look at it first.</span></span>
              </label>
              {published && isFragrance && !approveScent && <p className="text-xs text-amber-800">It will show on the shop without notes and accords until its scent facts are approved.</p>}
            </>
          ) : (
            <p className="text-xs text-gray-600">The product is created hidden. The owner approves its scent facts and publishes it.</p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" disabled={saving || creating} onClick={onSave} className="h-9 text-xs font-semibold">
              {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />} Save for later
            </Button>
            <Button type="submit" size="sm" disabled={creating || uploading} className="h-9 bg-emerald-700 text-xs font-bold text-white hover:bg-emerald-800">
              {creating ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />} Create product
            </Button>
          </div>
        </section>
      </form>
    </FormProvider>
  );
}
