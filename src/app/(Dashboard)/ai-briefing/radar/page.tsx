'use client';

// Competitor radar (Phase 3 stage 7). Every night at 03:30 the worker looks at the shops the Super Admin put on the list:
// their public websites (read politely: robots.txt obeyed, a few pages, no logins, no browser tricks) and their public
// Instagram business profiles (through Meta's official Business Discovery). It compares their prices per ml with ours,
// lists what changed since the night before, and the AI suggests up to three counter-moves. The moves are ideas only:
// ticking one off changes nothing in the shop. Meta does not let our app read other shops' ads, so each shop has an
// Ad Library link to open by hand, and what the owner sees there can be pasted into the shop's notes for the AI.
// Reading: admins. The shop list and ticking moves off: the Super Admin.
// Phone: one column, the moves right after the headline. Wide screens (xl): the report on the left, the moves in a rail.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Facebook,
  Globe,
  Info,
  Instagram,
  Lightbulb,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Radar,
  RotateCcw,
  Scale,
  SkipForward,
  Store,
  Trash2,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage, apiErrorStatus } from '@/lib/apiError';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import {
  useAddAiCompetitorMutation,
  useGetAiCompetitorsQuery,
  useGetAiRadarListQuery,
  useGetAiRadarQuery,
  useRemoveAiCompetitorMutation,
  useUpdateAiCompetitorMutation,
  useUpdateAiRadarMoveMutation,
} from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type {
  Competitor,
  CompetitorInput,
  CompetitorKind,
  RadarChange,
  RadarChangeKind,
  RadarFacts,
  RadarListItem,
  RadarMove,
  RadarMoveKind,
  RadarPrice,
  RadarReport,
  RadarShop,
  RadarSource,
  RadarSourceStatus,
} from '@/types/aiBriefing.types';
import { Card, Chip, Section, dayTime, prettyDay, type Tone } from '../_components/parts';

const MAX_SHOPS = 15;

const KIND: Record<CompetitorKind, string> = { RETAIL: 'Retail', WHOLESALE: 'Wholesale', BOTH: 'Retail and wholesale' };

const SOURCE: Record<RadarSourceStatus, { label: string; tone: Tone }> = {
  OK: { label: 'read', tone: 'green' },
  PARTIAL: { label: 'partly read', tone: 'amber' },
  BLOCKED: { label: 'blocked us', tone: 'red' },
  NOT_ALLOWED: { label: 'site does not allow it', tone: 'gray' },
  BUDGET: { label: 'page limit reached', tone: 'amber' },
  ERROR: { label: 'could not read', tone: 'red' },
  NOT_SET: { label: 'not set', tone: 'gray' },
  NOT_FOUND: { label: 'not found', tone: 'amber' },
  LINK: { label: 'open the link', tone: 'blue' },
  UNAVAILABLE: { label: 'not available', tone: 'gray' },
};

const CHANGE: Record<RadarChangeKind, { label: string; tone: Tone }> = {
  LAUNCH: { label: 'New', tone: 'blue' },
  PRICE_DOWN: { label: 'Price cut', tone: 'red' },
  PRICE_UP: { label: 'Price up', tone: 'green' },
  OUT_OF_STOCK: { label: 'Sold out', tone: 'green' },
  BACK_IN_STOCK: { label: 'Back in stock', tone: 'amber' },
  REMOVED: { label: 'Removed', tone: 'gray' },
  IG_SPIKE: { label: 'Instagram hit', tone: 'amber' },
  IG_OFFER: { label: 'Instagram offer', tone: 'amber' },
};

const MOVE_KIND: Record<RadarMoveKind, string> = {
  AD_HOOK: 'Ad idea',
  BUNDLE: 'Bundle',
  CONTENT: 'Content',
  STOCK: 'Stock',
  PRICE: 'Price',
  OTHER: 'Idea',
};

/** Only plain web links are ever turned into links (the data comes from other people's websites). */
const safeUrl = (u: string | null | undefined) => (u && (u.startsWith('https://') || u.startsWith('http://')) ? u : null);

/** A link to another website, opened in a new tab without telling it where the visitor came from. */
function Ext({ href, className, children, label }: { href: string | null | undefined; className?: string; children: React.ReactNode; label?: string }) {
  const url = safeUrl(href);
  if (!url) return <span className={className}>{children}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" aria-label={label} className={cn('inline-flex items-center gap-1 hover:underline', className)}>
      {children}
    </a>
  );
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www[.]/, '');
  } catch {
    return u;
  }
};

const pct = (s: string) => {
  const n = parseFloat(s.replace('−', '-'));
  return Number.isFinite(n) ? n : 0;
};

// ---------------------------------------------------------------- day picker

function DayPicker({ list, selected, disabled, onSelect }: { list: RadarListItem[]; selected: string | undefined; disabled: boolean; onSelect: (day: string) => void }) {
  if (!list.length || !selected) return null;
  const i = list.findIndex((r) => r.day === selected);
  const older = i >= 0 ? list[i + 1] : undefined;
  const newer = i > 0 ? list[i - 1] : undefined;
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" aria-label="Night before" disabled={disabled || !older} onClick={() => older && onSelect(older.day)}>
        <ChevronLeft />
      </Button>
      <select
        aria-label="Night"
        className="h-8 max-w-[11rem] rounded-md border bg-white px-2 text-sm max-md:h-10"
        value={selected}
        onChange={(e) => onSelect(e.target.value)}
        disabled={disabled}
      >
        {list.map((r) => (
          <option key={r.day} value={r.day}>
            {prettyDay(r.day)}
          </option>
        ))}
      </select>
      <Button variant="outline" size="icon-sm" aria-label="Night after" disabled={disabled || !newer} onClick={() => newer && onSelect(newer.day)}>
        <ChevronRight />
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- the shop list (Super Admin edits it)

type FormState = {
  name: string;
  kind: CompetitorKind;
  website: string;
  instagram: string;
  facebookUrl: string;
  facebookPageId: string;
  notes: string;
  active: boolean;
};

function ShopForm({ shop, onDone }: { shop?: Competitor; onDone: () => void }) {
  const [add, addState] = useAddAiCompetitorMutation();
  const [update, updateState] = useUpdateAiCompetitorMutation();
  const [f, setF] = useState<FormState>({
    name: shop?.name ?? '',
    kind: shop?.kind ?? 'BOTH',
    website: shop?.website ?? '',
    instagram: shop?.instagram ? `@${shop.instagram}` : '',
    facebookUrl: shop?.facebookUrl ?? '',
    facebookPageId: shop?.facebookPageId ?? '',
    notes: shop?.notes ?? '',
    active: shop?.active ?? true,
  });
  const busy = addState.isLoading || updateState.isLoading;
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }));
  const id = shop?.id ?? 'new';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) {
      toast.error('Give the shop a name');
      return;
    }
    const body: CompetitorInput = {
      name: f.name.trim(),
      kind: f.kind,
      website: f.website.trim() || null,
      instagram: f.instagram.trim() || null,
      facebookUrl: f.facebookUrl.trim() || null,
      facebookPageId: f.facebookPageId.trim() || null,
      notes: f.notes.trim() || null,
    };
    try {
      if (shop) await update({ id: shop.id, ...body, active: f.active }).unwrap();
      else await add(body).unwrap();
      toast.success(shop ? `${body.name} saved` : `${body.name} is on the radar. The first look is tonight at 03:30.`);
      onDone();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not save the shop'));
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border bg-gray-50 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`name-${id}`}>Shop name</Label>
          <Input id={`name-${id}`} value={f.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="Attar House" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`kind-${id}`}>Sells</Label>
          <select
            id={`kind-${id}`}
            className="h-9 rounded-md border bg-white px-2 text-sm max-md:h-10"
            value={f.kind}
            onChange={(e) => set('kind', e.target.value as CompetitorKind)}
          >
            {(Object.keys(KIND) as CompetitorKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`web-${id}`}>Website</Label>
          <Input id={`web-${id}`} value={f.website} onChange={(e) => set('website', e.target.value)} placeholder="shopname.com" inputMode="url" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`ig-${id}`}>Instagram</Label>
          <Input id={`ig-${id}`} value={f.instagram} onChange={(e) => set('instagram', e.target.value)} placeholder="@shopname" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`fb-${id}`}>Facebook Page link</Label>
          <Input id={`fb-${id}`} value={f.facebookUrl} onChange={(e) => set('facebookUrl', e.target.value)} placeholder="facebook.com/shopname" inputMode="url" />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`pid-${id}`}>Facebook Page id (optional)</Label>
          <Input id={`pid-${id}`} value={f.facebookPageId} onChange={(e) => set('facebookPageId', e.target.value)} placeholder="102345678901234" inputMode="numeric" />
          <span className="text-xs text-gray-500">
            The number in the Page&apos;s Ad Library address (view_all_page_id=…). With it, the Ad Library link opens exactly this shop&apos;s ads; without it, a search by name.
          </span>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`notes-${id}`}>Your notes for the AI</Label>
          <Textarea
            id={`notes-${id}`}
            value={f.notes}
            maxLength={2000}
            rows={4}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="What you saw in their ads or shop, e.g. 3 video ads on Kathgolap 6 ml, gift box offer, free delivery over ৳1000"
          />
          <span className="text-xs text-gray-500">The AI reads these every night, so keep them current. {f.notes.length}/2000</span>
        </div>
        {shop && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Switch checked={f.active} onCheckedChange={(v) => set('active', v)} />
            {f.active ? 'Watched every night' : 'Paused (not looked at)'}
          </label>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Check />} {shop ? 'Save' : 'Add to the radar'}
        </Button>
      </div>
    </form>
  );
}

function ShopItem({ c, canEdit, editing, onEdit, onDone }: { c: Competitor; canEdit: boolean; editing: boolean; onEdit: () => void; onDone: () => void }) {
  const [remove, { isLoading }] = useRemoveAiCompetitorMutation();
  const confirm = useConfirm();
  const drop = async () => {
    const ok = await confirm({
      title: `Take ${c.name} off the radar?`,
      description: 'Its past reports stay. From tonight the radar no longer looks at its website or Instagram.',
      confirmText: 'Take off',
      danger: true,
    });
    if (!ok) return;
    try {
      await remove(c.id).unwrap();
      toast.success(`${c.name} is off the radar`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not remove the shop'));
    }
  };
  if (editing) return <ShopForm shop={c} onDone={onDone} />;
  return (
    <li className={cn('flex flex-col gap-2 rounded-xl border p-3', c.active ? 'bg-white' : 'bg-gray-50')}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="break-words font-semibold text-gray-900">{c.name}</span>
          <Chip>{KIND[c.kind]}</Chip>
          {!c.active && <Chip tone="amber">Paused</Chip>}
        </div>
        {canEdit && (
          <div className="flex shrink-0 gap-1">
            <Button size="icon-sm" variant="ghost" aria-label={`Edit ${c.name}`} onClick={onEdit}>
              <Pencil />
            </Button>
            <Button size="icon-sm" variant="ghost" className="text-red-600 hover:text-red-700" aria-label={`Remove ${c.name}`} disabled={isLoading} onClick={drop}>
              {isLoading ? <Loader2 className="animate-spin" /> : <Trash2 />}
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
        {c.website ? (
          <Ext href={c.website}>
            <Globe className="h-3.5 w-3.5" /> {hostOf(c.website)}
          </Ext>
        ) : (
          <span className="inline-flex items-center gap-1 text-gray-400">
            <Globe className="h-3.5 w-3.5" /> no website
          </span>
        )}
        {c.instagram ? (
          <Ext href={`https://www.instagram.com/${c.instagram}/`}>
            <Instagram className="h-3.5 w-3.5" /> @{c.instagram}
          </Ext>
        ) : (
          <span className="inline-flex items-center gap-1 text-gray-400">
            <Instagram className="h-3.5 w-3.5" /> no Instagram
          </span>
        )}
        {c.facebookUrl && (
          <Ext href={c.facebookUrl}>
            <Facebook className="h-3.5 w-3.5" /> Page
          </Ext>
        )}
      </div>
      {c.notes && (
        <p className="line-clamp-3 whitespace-pre-wrap break-words rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-700">
          {c.notes}
          {c.notesUpdatedAt && <span className="text-gray-400"> · {dayTime(c.notesUpdatedAt)}</span>}
        </p>
      )}
      <Button asChild size="sm" variant="outline" className="self-start">
        <a href={safeUrl(c.adLibraryUrl) ?? '#'} target="_blank" rel="noopener noreferrer nofollow">
          <Megaphone /> Their ads in the Ad Library <ExternalLink className="h-3 w-3" />
        </a>
      </Button>
    </li>
  );
}

function ShopsSheet({
  open,
  onOpenChange,
  shops,
  canEdit,
  adding,
  setAdding,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  shops: Competitor[];
  canEdit: boolean;
  adding: boolean;
  setAdding: (v: boolean) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const full = shops.length >= MAX_SHOPS;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle className="flex items-center gap-2">
            <Store className="h-5 w-5 text-gray-600" /> Shops on the radar
          </SheetTitle>
          <SheetDescription>
            {shops.length} of {MAX_SHOPS}. Each night the radar reads their public website and Instagram; nothing is posted, liked or followed.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 p-4">
          {canEdit && !adding && (
            <Button
              className="self-start"
              disabled={full}
              onClick={() => {
                setEditing(null);
                setAdding(true);
              }}
            >
              <Plus /> Add a shop
            </Button>
          )}
          {canEdit && full && !adding && <p className="text-xs text-amber-700">The list is full. Take a shop off to add another.</p>}
          {adding && <ShopForm onDone={() => setAdding(false)} />}
          {shops.length ? (
            <ul className="flex flex-col gap-2">
              {shops.map((c) => (
                <ShopItem
                  key={c.id}
                  c={c}
                  canEdit={canEdit}
                  editing={editing === c.id}
                  onEdit={() => {
                    setAdding(false);
                    setEditing(c.id);
                  }}
                  onDone={() => setEditing(null)}
                />
              ))}
            </ul>
          ) : (
            !adding && <p className="text-sm text-gray-500">No shops yet.{canEdit ? '' : ' The Super Admin adds them.'}</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------- the night's report

function CountTiles({ counts }: { counts: NonNullable<RadarFacts['counts']> }) {
  const tiles: { label: string; value: string }[] = [
    { label: 'Shops watched', value: String(counts.competitors) },
    { label: 'Websites read', value: `${counts.websitesRead} of ${counts.competitors}` },
    { label: 'Instagram read', value: `${counts.instagramRead} of ${counts.competitors}` },
    { label: 'Changes seen', value: String(counts.changes) },
    { label: 'Price checks', value: String(counts.priceChecks) },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
      {tiles.map((t, i) => (
        <div key={t.label} className={cn('flex min-w-0 flex-col gap-1 rounded-xl border bg-white p-3 shadow-sm', i === tiles.length - 1 && 'col-span-2 md:col-span-1')}>
          <span className="truncate text-xs font-medium text-gray-600">{t.label}</span>
          <span className="truncate text-xl font-bold leading-tight text-gray-900">{t.value}</span>
        </div>
      ))}
    </div>
  );
}

function MoveRow({ report, move, index, canEdit }: { report: RadarReport; move: RadarMove; index: number; canEdit: boolean }) {
  const [update, { isLoading }] = useUpdateAiRadarMoveMutation();
  const set = async (status: RadarMove['status']) => {
    try {
      await update({ id: report.id, index, status }).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, apiErrorStatus(e) === 409 ? 'This report changed a moment ago. Refresh and try again.' : 'Could not update the move'));
    }
  };
  const open = move.status === 'OPEN';
  const done = move.status === 'DONE';
  return (
    <li className={cn('flex flex-col gap-2 rounded-xl border p-3', open ? 'bg-white shadow-sm' : 'bg-gray-50')}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold',
            done ? 'bg-emerald-500 text-white' : open ? 'bg-amber-100 text-amber-800' : 'bg-gray-200 text-gray-500',
          )}
        >
          {done ? <Check className="h-4 w-4" /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn('break-words font-semibold text-gray-900', !open && 'text-gray-500 line-through')}>{move.title}</span>
            <Chip tone="blue">{MOVE_KIND[move.kind] ?? 'Idea'}</Chip>
            {move.competitor && <Chip>against {move.competitor}</Chip>}
            {move.status === 'SKIPPED' && <Chip>Skipped</Chip>}
          </div>
          {move.why && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{move.why}</p>}
        </div>
      </div>
      {move.steps && (
        <div className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span className="min-w-0 whitespace-pre-wrap break-words">{move.steps}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-gray-500">
          {!open && move.doneByName && (
            <span>
              {done ? 'Done' : 'Skipped'} by {move.doneByName}
              {move.doneAt ? `, ${dayTime(move.doneAt)}` : ''}
            </span>
          )}
          {move.note && <span className="italic">“{move.note}”</span>}
        </div>
        {canEdit && (
          <div className="flex shrink-0 gap-1">
            {open ? (
              <>
                <Button size="sm" variant="ghost" className="text-gray-600" disabled={isLoading} onClick={() => set('SKIPPED')}>
                  <SkipForward /> Skip
                </Button>
                <Button size="sm" variant="outline" disabled={isLoading} onClick={() => set('DONE')}>
                  {isLoading ? <Loader2 className="animate-spin" /> : <Check />} Done
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" className="text-gray-600" disabled={isLoading} onClick={() => set('OPEN')}>
                {isLoading ? <Loader2 className="animate-spin" /> : <RotateCcw />} Reopen
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function Moves({ report, canEdit }: { report: RadarReport; canEdit: boolean }) {
  const open = report.moves.filter((m) => m.status === 'OPEN').length;
  return (
    <Section
      id="moves"
      icon={Lightbulb}
      iconClass="text-amber-600"
      title="Counter-moves"
      badge={open > 0 && <Chip tone="amber">{open} open</Chip>}
    >
      {report.moves.length ? (
        <ol className="flex flex-col gap-2">
          {report.moves.map((m, i) => (
            <MoveRow key={`${i}-${m.title}`} report={report} move={m} index={i} canEdit={canEdit} />
          ))}
        </ol>
      ) : (
        <Card className="text-sm text-gray-500">No moves tonight: nothing the shops did needs an answer.</Card>
      )}
      <p className="px-1 text-xs text-gray-500">
        These are ideas, not actions. To act on one, use it in the next ad, post or bundle; the Saturday boardroom also sees the latest radar.
      </p>
    </Section>
  );
}

function ChangeRow({ c }: { c: RadarChange }) {
  const k = CHANGE[c.kind] ?? { label: c.kind, tone: 'gray' as Tone };
  return (
    <li className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-start sm:gap-3">
      <span className="flex shrink-0 items-center gap-2 sm:w-48">
        <Chip tone={k.tone} className="shrink-0 whitespace-nowrap">
          {k.label}
        </Chip>
        <span className="truncate text-xs font-medium text-gray-600">{c.competitor}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-800">
        <span className="min-w-0 break-words">{c.text}</span>
        {c.ourScent && <Chip tone="green">ours: {c.ourScent}</Chip>}
        {safeUrl(c.url) && (
          <Ext href={c.url} label="Open their page" className="text-xs text-gray-500">
            <ExternalLink className="h-3.5 w-3.5" /> see it
          </Ext>
        )}
      </span>
    </li>
  );
}

function Changes({ changes }: { changes: RadarChange[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? changes : changes.slice(0, 15);
  return (
    <Section id="changes" icon={Eye} iconClass="text-blue-600" title="What changed since the night before" badge={changes.length > 0 && <Chip tone="blue">{changes.length}</Chip>}>
      {changes.length ? (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y">
            {shown.map((c, i) => (
              <ChangeRow key={`${i}-${c.competitor}-${c.text}`} c={c} />
            ))}
          </ul>
          {changes.length > shown.length && (
            <div className="border-t p-2 text-center">
              <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
                Show all {changes.length}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card className="text-sm text-gray-500">
          Nothing changed, or this is the first night for these shops (changes show from the second night on).
        </Card>
      )}
    </Section>
  );
}

const CHEAPER: Record<RadarPrice['cheaper'], { label: string; tone: Tone }> = {
  THEM: { label: 'they are cheaper', tone: 'red' },
  US: { label: 'we are cheaper', tone: 'green' },
  SAME: { label: 'about the same', tone: 'gray' },
};

function Prices({ prices }: { prices: RadarPrice[] }) {
  const rows = useMemo(
    () =>
      [...prices].sort((a, b) => {
        const order = { THEM: 0, SAME: 1, US: 2 } as const;
        return order[a.cheaper] - order[b.cheaper] || Math.abs(pct(b.difference)) - Math.abs(pct(a.difference));
      }),
    [prices],
  );
  const dearer = prices.filter((p) => p.cheaper === 'THEM').length;
  return (
    <Section
      id="prices"
      icon={Scale}
      iconClass="text-violet-600"
      title="Price checks"
      badge={dearer > 0 && <Chip tone="red">{dearer} where they are cheaper</Chip>}
    >
      {rows.length ? (
        <>
          {/* Phones: one card per check. */}
          <ul className="flex flex-col gap-2 md:hidden">
            {rows.map((p, i) => (
              <li key={`${i}-${p.slug}-${p.competitor}-${p.segment}`} className="flex flex-col gap-2 rounded-xl border bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-gray-900">{p.scent}</span>
                  <Chip>{p.segment}</Chip>
                  <Chip tone={CHEAPER[p.cheaper].tone}>
                    {p.difference} · {CHEAPER[p.cheaper].label}
                  </Chip>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-lg bg-gray-50 px-2.5 py-1.5">
                    <div className="text-xs text-gray-500">Ours</div>
                    <div className="font-medium text-gray-900">{p.ours}</div>
                    <div className="text-xs text-gray-600">{p.oursPerUnit}</div>
                  </div>
                  <div className="rounded-lg bg-gray-50 px-2.5 py-1.5">
                    <div className="truncate text-xs text-gray-500">{p.competitor}</div>
                    <div className="font-medium text-gray-900">{p.theirs}</div>
                    <div className="text-xs text-gray-600">{p.theirsPerUnit}</div>
                  </div>
                </div>
                <Ext href={p.url} className="text-xs text-gray-500">
                  {p.theirName} {safeUrl(p.url) && <ExternalLink className="h-3 w-3" />}
                </Ext>
              </li>
            ))}
          </ul>
          {/* Tablets and up: a table. */}
          <Card className="hidden overflow-x-auto p-0 sm:p-0 md:block">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Our scent</th>
                  <th className="px-3 py-2 font-medium">Their item</th>
                  <th className="px-3 py-2 text-right font-medium">Ours</th>
                  <th className="px-3 py-2 text-right font-medium">Theirs</th>
                  <th className="px-3 py-2 text-right font-medium">Ours per ml vs theirs</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((p, i) => (
                  <tr key={`${i}-${p.slug}-${p.competitor}-${p.segment}`} className="align-top">
                    <td className="px-3 py-2">
                      <div className="font-medium text-gray-900">{p.scent}</div>
                      <div className="text-xs text-gray-500">{p.segment}</div>
                    </td>
                    <td className="max-w-[16rem] px-3 py-2">
                      <div className="text-xs font-medium text-gray-600">{p.competitor}</div>
                      <Ext href={p.url} className="break-words text-gray-800">
                        {p.theirName} {safeUrl(p.url) && <ExternalLink className="h-3 w-3 shrink-0" />}
                      </Ext>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <div className="text-gray-900">{p.ours}</div>
                      <div className="text-xs text-gray-500">{p.oursPerUnit}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <div className="text-gray-900">{p.theirs}</div>
                      <div className="text-xs text-gray-500">{p.theirsPerUnit}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <Chip tone={CHEAPER[p.cheaper].tone}>{p.difference}</Chip>
                      <div className="mt-0.5 text-xs text-gray-500">{CHEAPER[p.cheaper].label}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="px-1 text-xs text-gray-500">
            Each check pairs one of our scents with the closest size of the same scent at that shop and compares the price per ml (or per gram). Sizes from 50 ml up count as wholesale.
          </p>
        </>
      ) : (
        <Card className="text-sm text-gray-500">
          No price checks tonight: none of the products read on their websites matched one of our scents with a size and a price.
        </Card>
      )}
    </Section>
  );
}

function SourceChip({ icon: Icon, name, s }: { icon: typeof Globe; name: string; s: RadarSource | undefined }) {
  const st = s ? (SOURCE[s.status] ?? { label: s.status, tone: 'gray' as Tone }) : SOURCE.NOT_SET;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-gray-600" title={s?.note ?? undefined}>
      <Icon className="h-3.5 w-3.5" /> {name}
      <Chip tone={st.tone}>{st.label}</Chip>
    </span>
  );
}

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg bg-gray-50 px-2.5 py-1.5">
      <span className="truncate text-[11px] text-gray-500">{label}</span>
      <span className="truncate text-sm font-semibold text-gray-900">{value}</span>
    </div>
  );
}

function ShopCard({ shop }: { shop: RadarShop }) {
  const notes = (['website', 'instagram'] as const)
    .map((k) => ({ k, s: shop.sources?.[k] }))
    .filter((x) => x.s && x.s.status !== 'OK' && x.s.status !== 'NOT_SET' && x.s.note);
  const ig = shop.ig;
  const site = shop.site;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="break-words font-semibold text-gray-900">{shop.name}</span>
          {shop.kind && <Chip>{KIND[shop.kind]}</Chip>}
        </div>
        {safeUrl(shop.adLibraryUrl) && (
          <Button asChild size="sm" variant="outline">
            <a href={safeUrl(shop.adLibraryUrl)!} target="_blank" rel="noopener noreferrer nofollow">
              <Megaphone /> Their ads <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        <SourceChip icon={Globe} name="Website" s={shop.sources?.website} />
        <SourceChip icon={Instagram} name="Instagram" s={shop.sources?.instagram} />
        <SourceChip icon={Megaphone} name="Ads" s={shop.sources?.ads} />
        <SourceChip icon={Facebook} name="Facebook posts" s={shop.sources?.facebook} />
      </div>
      {notes.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs text-gray-500">
          {notes.map(({ k, s }) => (
            <li key={k}>
              <span className="font-medium text-gray-600">{k === 'website' ? 'Website' : 'Instagram'}:</span> {s!.note}
            </li>
          ))}
        </ul>
      )}
      {site && (
        <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
          <Figure label="Products seen" value={site.products} />
          <Figure label="In stock" value={site.inStock} />
          <Figure label="On sale" value={site.onSale} />
          <Figure label="Bundles / sets" value={site.bundles} />
          {(site.retailSizes || site.wholesaleSizes) && (
            <div className="col-span-2 text-xs text-gray-600 @lg:col-span-4">
              {site.retailSizes && <span>Retail sizes: {site.retailSizes}. </span>}
              {site.wholesaleSizes && <span>Sells wholesale sizes (50 ml and up).</span>}
            </div>
          )}
        </div>
      )}
      {ig && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
            <Figure label="Followers" value={<>{ig.followers !== null && ig.followers !== undefined ? ig.followers.toLocaleString('en-US') : '–'}{ig.followersChange ? <span className="ml-1 text-xs font-medium text-gray-500">{ig.followersChange}</span> : null}</>} />
            <Figure label="Posts, last 7 / 30 days" value={`${ig.posts7d} / ${ig.posts30d}`} />
            <Figure label="Reels (30 days)" value={ig.reelsShare30d ?? '–'} />
            <Figure label="Avg likes + comments" value={ig.avgEngagement30d ?? '–'} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
            {ig.offerPosts30d > 0 && <span>{ig.offerPosts30d} posts with an offer (30 days)</span>}
            {ig.pricePosts30d > 0 && <span>{ig.pricePosts30d} posts with a price</span>}
            {(ig.scentsMentioned30d ?? []).length > 0 && (
              <span className="flex flex-wrap items-center gap-1">
                Our scents they posted about:
                {(ig.scentsMentioned30d ?? []).map((s) => (
                  <Chip key={s} tone="green">
                    {s}
                  </Chip>
                ))}
              </span>
            )}
            {ig.topPost7d && (
              <Ext href={ig.topPost7d.url} className="text-gray-600">
                Best post this week ({prettyDay(ig.topPost7d.date)}
                {ig.topPost7d.likes !== null ? `, ${ig.topPost7d.likes} likes` : ''}
                {ig.topPost7d.comments !== null ? `, ${ig.topPost7d.comments} comments` : ''})
                {safeUrl(ig.topPost7d.url) && <ExternalLink className="h-3 w-3" />}
              </Ext>
            )}
          </div>
        </div>
      )}
      {shop.aiNote && (
        <p className="whitespace-pre-wrap break-words rounded-lg border-l-2 border-amber-300 bg-amber-50/50 px-3 py-2 text-sm text-gray-700">{shop.aiNote}</p>
      )}
    </Card>
  );
}

function Shops({ shops }: { shops: RadarShop[] }) {
  if (!shops.length) return null;
  return (
    <Section id="shops" icon={Store} iconClass="text-gray-600" title="Shop by shop">
      <div className="grid gap-3 @3xl:grid-cols-2">
        {shops.map((s, i) => (
          <ShopCard key={`${i}-${s.name}`} shop={s} />
        ))}
      </div>
    </Section>
  );
}

function CannotSee({ unavailable }: { unavailable: string[] }) {
  return (
    <Card className="flex flex-col gap-2 bg-gray-50 text-xs text-gray-600">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
        <Info className="h-4 w-4 text-gray-500" /> What the radar cannot see
      </h3>
      <ul className="list-disc space-y-1 pl-5">
        {unavailable.map((u) => (
          <li key={u}>{u}</li>
        ))}
        <li>Their ads: Meta does not let our app read other shops&apos; ads. Open &quot;Their ads&quot; and write what you see in the shop&apos;s notes; the AI reads the notes every night.</li>
        <li>Sites that ask robots to stay away, block visitors or show a challenge page are left alone, never forced.</li>
      </ul>
    </Card>
  );
}

function Report({ report, canEdit }: { report: RadarReport; canEdit: boolean }) {
  const f = report.facts ?? {};
  const problems = f.problems ?? [];
  const unmatched = f.unmatchedNumbers ?? [];
  return (
    <>
      {f.counts && <CountTiles counts={f.counts} />}
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] xl:items-start xl:gap-8">
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-1">
          <Card className="flex flex-col gap-2 border-sky-200 bg-sky-50/40">
            <h2 className="text-lg font-bold leading-snug text-gray-900 sm:text-xl">{report.headline}</h2>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">{report.summary}</p>
            {problems.length > 0 && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Not read tonight: {problems.join('; ')}</span>
              </p>
            )}
            {unmatched.length > 0 && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>The AI&apos;s words mention numbers that are not in the figures ({unmatched.join(', ')}). Check them before relying on them.</span>
              </p>
            )}
          </Card>
          {/* On a phone the moves come right after the headline; on a wide screen they are in the rail. */}
          <div className="xl:hidden">
            <Moves report={report} canEdit={canEdit} />
          </div>
          <Changes changes={f.changes ?? []} />
          <Prices prices={f.prices ?? []} />
          <div className="xl:hidden">
            <Shops shops={f.competitors ?? []} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-2 xl:row-start-1">
          <div className="hidden xl:block">
            <Moves report={report} canEdit={canEdit} />
          </div>
          <div className="hidden xl:block">
            <Shops shops={f.competitors ?? []} />
          </div>
          <CannotSee unavailable={f.unavailable ?? []} />
        </div>
      </div>
      <p className="px-1 text-xs text-gray-400">
        Looked at {dayTime(report.createdAt)}
        {report.updatedAt !== report.createdAt ? `, updated ${dayTime(report.updatedAt)}` : ''}
        {report.model ? ` · ${report.model}` : ''}
        {report.costUsd !== null ? ` · $${report.costUsd.toFixed(3)}` : ''}. Every figure was read from the shops&apos; public pages; the AI only wrote the words.
      </p>
    </>
  );
}

// ---------------------------------------------------------------- the page

export default function CompetitorRadarPage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'SUPER_ADMIN';
  const { data: shops = [], isLoading: shopsLoading } = useGetAiCompetitorsQuery();
  const { data: list, isLoading: listLoading } = useGetAiRadarListQuery(30);
  const [day, setDay] = useState('');
  const { data: report, isLoading, isFetching, error } = useGetAiRadarQuery(day || 'latest');
  const missing = !!error && apiErrorStatus(error) === 404;
  const [sheet, setSheet] = useState(false);
  const [adding, setAdding] = useState(false);
  const watched = shops.filter((s) => s.active).length;

  const openShops = (add = false) => {
    setAdding(add);
    setSheet(true);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-1 py-3 sm:gap-5 sm:px-3 sm:py-5 xl:max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-3 px-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link href="/ai-briefing" className="mb-1 inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800">
            <ArrowLeft className="h-3.5 w-3.5" /> AI Daily Briefing
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl">
            <Radar className="h-5 w-5 text-sky-600 sm:h-6 sm:w-6" /> Competitor radar
          </h1>
          <p className="text-sm text-gray-500">
            {report ? prettyDay(report.day) : 'Every night'} · public websites and Instagram, looked at nightly at 03:30
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DayPicker list={list ?? []} selected={report?.day} disabled={listLoading || isFetching} onSelect={setDay} />
          <Button variant="outline" size="sm" className="max-md:h-10" onClick={() => openShops(false)} disabled={shopsLoading}>
            <Store /> Shops ({watched})
          </Button>
        </div>
      </header>

      {isLoading || shopsLoading ? (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      ) : report ? (
        <Report report={report} canEdit={canEdit} />
      ) : (
        <Card className="flex flex-col items-center gap-3 py-10 text-center">
          <Radar className="h-8 w-8 text-gray-300" />
          {!shops.length ? (
            <>
              <p className="text-sm font-medium text-gray-700">No shops on the radar yet.</p>
              <p className="max-w-md text-xs text-gray-500">
                Add up to {MAX_SHOPS} competitor shops with their website and Instagram. Every night at 03:30 the radar reads their public product pages and
                Instagram, compares their prices with ours, lists what changed and suggests counter-moves. It never logs in, posts, likes or follows.
              </p>
              {canEdit ? (
                <Button onClick={() => openShops(true)}>
                  <Plus /> Add the first shop
                </Button>
              ) : (
                <p className="text-xs text-gray-500">The Super Admin adds the shops to watch.</p>
              )}
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-gray-700">
                {missing ? `${watched} shop${watched === 1 ? '' : 's'} on the radar; the first look is tonight at 03:30.` : apiErrorMessage(error, 'Could not load the radar.')}
              </p>
              <p className="max-w-md text-xs text-gray-500">Changes show from the second night on, once there is a night before to compare with.</p>
              <Button variant="outline" onClick={() => openShops(false)}>
                <Store /> See the shops
              </Button>
            </>
          )}
        </Card>
      )}

      <ShopsSheet open={sheet} onOpenChange={setSheet} shops={shops} canEdit={canEdit} adding={adding} setAdding={setAdding} />
    </div>
  );
}
