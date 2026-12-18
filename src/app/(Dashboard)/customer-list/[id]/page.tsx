'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft } from 'lucide-react';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirm, usePrompt } from '@/components/admin/ConfirmProvider';
import { useAuth } from '@/redux/store/hooks/useAuth';
import {
    useAddCustomerNoteMutation, useAddFollowUpMutation, useDeleteCustomerNoteMutation, useGetCustomerQuery, useMergeCustomersMutation,
    useSetCustomerOffersMutation, useUpdateCustomerMutation, useUpdateFollowUpMutation,
} from '@/redux/store/api/customers/customersApi';
import type { CustomerDetail, TimelineItem } from '@/types/customer.types';
import { STAGE_HELP } from '@/components/admin/customers/stage';
import { StageChip, agoText, fmtDate } from '../_components/CustomersTab';

const CHANNEL_LABEL: Record<string, string> = { WEBSITE: 'Website', SHOWROOM: 'Showroom', MANUAL: 'Manual', WHOLESALE: 'Wholesale' };
const KIND_LABEL: Record<TimelineItem['kind'], string> = {
    ORDER: 'Orders', MESSAGE: 'Messages', REVIEW: 'Reviews', WISHLIST: 'Wishlist', NOTE: 'Notes', FOLLOW_UP: 'Follow-ups', ACCOUNT: 'Account', AI_CHAT: 'AI chats',
};
const STATUS_TONE: Record<string, string> = {
    DELIVERED: 'text-emerald-700', COMPLETED: 'text-emerald-700', CANCELED: 'text-rose-700', RETURNED: 'text-rose-700',
    PENDING: 'text-amber-700', PROCESSING: 'text-sky-700', SHIPPED: 'text-sky-700',
};

const waLink = (phone: string) => `https://wa.me/88${phone.replace(/\D/g, '').replace(/^88/, '')}`;
const todayPlus = (days: number) => {
    const d = new Date(Date.now() + 6 * 3600e3 + days * 864e5); // Dhaka day
    return d.toISOString().slice(0, 10);
};

function Card({ title, children, className, action }: { title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
    return (
        <section className={cn('rounded-xl border border-gray-200/85 bg-white p-3 shadow-2xs', className)}>
            <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    );
}

export default function CustomerPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const { data: c, isLoading, isError, error } = useGetCustomerQuery(id, { skip: !id });

    if (isLoading) {
        return (
            <div className="space-y-3 p-4">
                <Skeleton className="h-8 w-40" /><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" />
            </div>
        );
    }
    if (isError || !c) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-xs">
                <p className="text-gray-700">{apiErrorMessage(error, 'Customer not found')}</p>
                <Button variant="outline" size="sm" onClick={() => router.push('/customer-list')}>Back to customers</Button>
            </div>
        );
    }
    return <CustomerView c={c} />;
}

function CustomerView({ c }: { c: CustomerDetail }) {
    const router = useRouter();
    const { user } = useAuth();
    const confirm = useConfirm();
    const prompt = usePrompt();
    const [update] = useUpdateCustomerMutation();
    const [setOffers, { isLoading: savingOffers }] = useSetCustomerOffersMutation();
    const [merge] = useMergeCustomersMutation();

    const run = async (p: Promise<unknown>, ok: string) => {
        try { await p; toast.success(ok); } catch (e) { toast.error(apiErrorMessage(e, 'Could not save')); }
    };

    const toggleVip = async () => {
        const next = !c.vipMarked;
        if (!(await confirm({ title: next ? 'Mark as VIP?' : 'Remove the VIP mark?', description: next ? 'Staff will see this customer as VIP everywhere.' : 'They stay VIP only if they spend ৳15,000+ in 12 months.' }))) return;
        await run(update({ id: c.id, vip: next }).unwrap(), next ? 'Marked as VIP' : 'VIP mark removed');
    };

    const toggleOffers = async () => {
        const allow = !c.offers;
        if (!allow && !(await confirm({ title: 'Stop offers to this customer?', description: 'No promotions or journey messages on any number or email. Order messages still go.', danger: true }))) return;
        await run(setOffers({ id: c.id, allow }).unwrap(), allow ? 'Offers allowed' : 'Offers stopped');
    };

    const mergeIn = async () => {
        const other = await prompt({ title: 'Merge another record into this one', description: 'Use this when one person has two numbers. Their orders, notes and follow-ups come here. Orders themselves are not changed.', label: 'The other customer\'s phone or #number', placeholder: '01XXXXXXXXX or #100123', confirmText: 'Next' });
        if (!other?.trim()) return;
        if (!(await confirm({ title: `Merge ${other.trim()} into ${c.name || 'this customer'}?`, description: 'This cannot be undone from the admin.', danger: true, confirmText: 'Merge' }))) return;
        await run(merge({ id: c.id, fromId: other.trim() }).unwrap(), 'Merged');
    };

    const isSuper = user?.role === 'SUPER_ADMIN';
    const tiles: [string, string, string?][] = [
        ['Orders', String(c.orders), c.openOrders ? `+${c.openOrders} on the way` : c.canceled || c.returned ? `${c.canceled} cancelled · ${c.returned} returned` : undefined],
        ['Total spent', formatTaka(c.spent), c.orders ? `average ${formatTaka(c.avgOrder)}` : undefined],
        ['Last 12 months', formatTaka(c.spent12m), `${c.orders12m} ${c.orders12m === 1 ? 'order' : 'orders'}`],
        ['First order', fmtDate(c.firstOrderAt)],
        ['Last order', fmtDate(c.lastOrderAt), agoText(c.daysSinceOrder)],
    ];

    return (
        <div className="w-full min-h-[calc(100vh-60px)] bg-gray-50/50 px-3 sm:px-4 py-2.5 flex flex-col gap-3 text-xs">
            <div>
                <Button variant="ghost" size="sm" onClick={() => router.push('/customer-list')} className="h-7 gap-1 px-2 text-xs text-gray-600">
                    <ArrowLeft className="h-3.5 w-3.5" /> Customers
                </Button>
            </div>

            {/* Who */}
            <section className="flex flex-col gap-3 rounded-xl border border-gray-200/85 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <h1 className="text-base font-bold text-gray-900">{c.name || 'No name'}</h1>
                        <span title={STAGE_HELP[c.stage]}><StageChip stage={c.stage} label={c.stageLabel} /></span>
                        {c.vip && c.stage !== 'VIP' && <span className="rounded border border-amber-300 bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-800">VIP</span>}
                        {c.ref && <span className="text-[11px] text-gray-400">#{c.ref}</span>}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-gray-700">
                        {c.phones.map((p) => (
                            <span key={p} className="inline-flex items-center gap-1.5">
                                <span className="font-semibold">{p}</span>
                                <a href={`tel:${p}`} className="text-emerald-700 hover:underline">Call</a>
                                <a href={waLink(p)} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline">WhatsApp</a>
                            </span>
                        ))}
                        {c.email && <span>{c.email}</span>}
                    </div>
                    <div className="text-[11px] text-gray-500">
                        {[c.district, c.address].filter(Boolean).join(' · ') || 'No address yet'}
                    </div>
                    <div className="text-[11px] text-gray-500">
                        {c.channels.length ? `Buys through ${c.channels.map((x) => CHANNEL_LABEL[x] ?? x).join(', ')}` : 'No purchase yet'}
                        {c.accountSince ? ` · shop account since ${fmtDate(c.accountSince)}` : ' · no shop account'}
                        {!c.offers && <span className="font-semibold text-rose-700"> · asked for no offers</span>}
                    </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                    {c.phone && (
                        <Link href={`/sales/add-sales?phone=${encodeURIComponent(c.phone)}`} className="inline-flex h-8 items-center rounded-md bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800">New sale</Link>
                    )}
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={toggleVip}>{c.vipMarked ? 'Remove VIP mark' : 'Mark as VIP'}</Button>
                    <Button variant="outline" size="sm" className="h-8 text-xs" disabled={savingOffers} onClick={toggleOffers}>{c.offers ? 'Stop offers' : 'Allow offers'}</Button>
                    {isSuper && <Button variant="outline" size="sm" className="h-8 text-xs" onClick={mergeIn}>Merge another record</Button>}
                </div>
            </section>

            {/* Figures */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {tiles.map(([k, v, sub]) => (
                    <div key={k} className="rounded-xl border border-gray-200/85 bg-white px-3 py-2 shadow-2xs">
                        <div className="text-[10px] font-medium uppercase tracking-wide text-gray-500">{k}</div>
                        <div className="text-sm font-bold text-gray-900">{v}</div>
                        {sub && <div className="text-[10px] text-gray-500">{sub}</div>}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="flex min-w-0 flex-col gap-3">
                    <Orders c={c} />
                    <Timeline items={c.timeline} />
                </div>
                <div className="flex flex-col gap-3">
                    <FollowUps c={c} />
                    <Notes c={c} userId={user?.id} isSuper={isSuper} />
                    <Taste c={c} />
                    <Profile c={c} />
                    {c.mergedFrom.length > 0 && (
                        <Card title="Merged records">
                            <ul className="space-y-1 text-gray-700">
                                {c.mergedFrom.map((m) => <li key={m.id}>{m.name || 'No name'} · {m.phones.join(', ')}{m.ref ? ` · #${m.ref}` : ''}</li>)}
                            </ul>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}

function Orders({ c }: { c: CustomerDetail }) {
    const [all, setAll] = useState(false);
    const rows = all ? c.orderList : c.orderList.slice(0, 8);
    return (
        <Card title={`Orders (${c.orderList.length})`}>
            {!rows.length ? <p className="text-gray-500">No orders.</p> : (
                <ul className="divide-y divide-gray-100">
                    {rows.map((o) => (
                        <li key={o.id} className="flex items-start justify-between gap-3 py-2">
                            <div className="min-w-0">
                                <Link href={`/orders/${o.id}`} className="font-semibold text-gray-900 hover:underline">#{o.invoice}</Link>
                                <span className="ml-1.5 text-gray-500">{fmtDate(o.orderTime)} · {CHANNEL_LABEL[o.source] ?? o.source}</span>
                                <div className="truncate text-[11px] text-gray-600">{o.items.map((i) => `${i.name}${i.size ? ` ${i.size}` : ''}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`).join(', ') || '—'}</div>
                            </div>
                            <div className="shrink-0 text-right">
                                <div className="font-semibold text-gray-900">{formatTaka(o.amount ?? 0)}</div>
                                <div className={cn('text-[10px] font-semibold', STATUS_TONE[o.status] ?? 'text-gray-500')}>{o.status.toLowerCase()}</div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {c.orderList.length > 8 && (
                <Button variant="ghost" size="sm" className="mt-1 h-7 text-xs" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${c.orderList.length}`}</Button>
            )}
        </Card>
    );
}

function Timeline({ items }: { items: TimelineItem[] }) {
    const kinds = useMemo(() => [...new Set(items.map((i) => i.kind))], [items]);
    const [kind, setKind] = useState<string>('');
    const [all, setAll] = useState(false);
    const shown = items.filter((i) => !kind || i.kind === kind);
    return (
        <Card title="History">
            <div className="mb-2 flex flex-wrap gap-1">
                {['', ...kinds].map((k) => (
                    <button key={k || 'all'} onClick={() => setKind(k)} className={cn('h-6 rounded-md border px-2 text-[11px]', kind === k ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                        {k ? KIND_LABEL[k as TimelineItem['kind']] : 'Everything'}
                    </button>
                ))}
            </div>
            {!shown.length ? <p className="text-gray-500">Nothing yet.</p> : (
                <ol className="space-y-2 border-l border-gray-200 pl-3">
                    {(all ? shown : shown.slice(0, 25)).map((t, i) => (
                        <li key={`${t.at}-${i}`} className="relative">
                            <span className="absolute -left-[17px] top-1 h-2 w-2 rounded-full bg-gray-300" />
                            <div className="text-[10px] text-gray-400">{fmtDate(t.at)} · {KIND_LABEL[t.kind]}</div>
                            <div className="text-gray-800">{t.link ? <Link href={t.link} className="hover:underline">{t.title}</Link> : t.title}</div>
                            {t.detail && <div className="whitespace-pre-line text-[11px] text-gray-500">{t.detail}</div>}
                        </li>
                    ))}
                </ol>
            )}
            {shown.length > 25 && <Button variant="ghost" size="sm" className="mt-1 h-7 text-xs" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${shown.length}`}</Button>}
        </Card>
    );
}

function FollowUps({ c }: { c: CustomerDetail }) {
    const [add, { isLoading }] = useAddFollowUpMutation();
    const [update] = useUpdateFollowUpMutation();
    const prompt = usePrompt();
    const [open, setOpen] = useState(false);
    const [due, setDue] = useState(todayPlus(1));
    const [reason, setReason] = useState('');

    const save = async () => {
        try {
            await add({ id: c.id, dueDate: due, reason }).unwrap();
            toast.success('Follow-up added');
            setReason(''); setOpen(false);
        } catch (e) { toast.error(apiErrorMessage(e, 'Could not add')); }
    };
    const done = async (id: string, status: 'DONE' | 'CANCELED') => {
        let outcome: string | undefined;
        if (status === 'DONE') {
            const v = await prompt({ title: 'Mark as done', label: 'What happened? (optional)', confirmText: 'Done' });
            if (v === null) return;
            outcome = v.trim() || undefined;
        }
        try { await update({ id, status, outcome }).unwrap(); toast.success(status === 'DONE' ? 'Marked done' : 'Cancelled'); }
        catch (e) { toast.error(apiErrorMessage(e, 'Could not save')); }
    };

    return (
        <Card title="Follow-ups" action={!open && <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setOpen(true)}>Add</Button>}>
            {open && (
                <div className="mb-2 space-y-1.5 rounded-lg border border-gray-200 bg-gray-50/60 p-2">
                    <div className="flex flex-wrap gap-1">
                        {[['Tomorrow', 1], ['In a week', 7], ['In 2 weeks', 14], ['In a month', 30]].map(([l, d]) => (
                            <button key={l} onClick={() => setDue(todayPlus(Number(d)))} className={cn('h-6 rounded border px-1.5 text-[11px]', due === todayPlus(Number(d)) ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 bg-white text-gray-600')}>{l}</button>
                        ))}
                        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-6 w-[130px] px-1.5 text-[11px]" />
                    </div>
                    <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Why? e.g. Ask how the Oud is, offer the 12 ml" className="h-8 text-xs" />
                    <div className="flex gap-1.5">
                        <Button size="sm" className="h-7 bg-emerald-700 text-xs hover:bg-emerald-800" disabled={isLoading || !reason.trim()} onClick={save}>Save</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setOpen(false)}>Cancel</Button>
                    </div>
                </div>
            )}
            {!c.followUps.length ? (!open && <p className="text-gray-500">None open.</p>) : (
                <ul className="space-y-2">
                    {c.followUps.map((f) => (
                        <li key={f.id} className="rounded-lg border border-gray-100 p-2">
                            <div className={cn('text-[11px] font-semibold', new Date(f.dueAt) < new Date() ? 'text-rose-700' : 'text-gray-600')}>{fmtDate(f.dueAt)}</div>
                            <div className="text-gray-800">{f.reason}</div>
                            <div className="mt-1 flex items-center justify-between">
                                <span className="text-[10px] text-gray-400">by {f.byName || 'staff'}</span>
                                <span className="flex gap-1">
                                    <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => done(f.id, 'DONE')}>Done</Button>
                                    <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-gray-500" onClick={() => done(f.id, 'CANCELED')}>Cancel</Button>
                                </span>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

function Notes({ c, userId, isSuper }: { c: CustomerDetail; userId?: string; isSuper: boolean }) {
    const [text, setText] = useState('');
    const [add, { isLoading }] = useAddCustomerNoteMutation();
    const [remove] = useDeleteCustomerNoteMutation();
    const confirm = useConfirm();
    const save = async () => {
        try { await add({ id: c.id, text }).unwrap(); setText(''); toast.success('Note added'); }
        catch (e) { toast.error(apiErrorMessage(e, 'Could not add')); }
    };
    const del = async (id: string) => {
        if (!(await confirm({ title: 'Remove this note?', danger: true, confirmText: 'Remove' }))) return;
        try { await remove(id).unwrap(); toast.success('Note removed'); } catch (e) { toast.error(apiErrorMessage(e, 'Could not remove')); }
    };
    return (
        <Card title="Staff notes">
            <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} placeholder="What the team should know: likes, dislikes, gift buyer, sizes…" className="min-h-0 resize-none py-1.5 text-xs" />
            <div className="mt-1 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">Never shown to the customer.</span>
                <Button size="sm" className="h-7 text-xs" disabled={isLoading || !text.trim()} onClick={save}>Add note</Button>
            </div>
            {c.notes.length > 0 && (
                <ul className="mt-2 space-y-2">
                    {c.notes.map((n) => (
                        <li key={n.id} className="rounded-lg bg-gray-50 p-2">
                            <div className="whitespace-pre-line text-gray-800">{n.text}</div>
                            <div className="mt-0.5 flex items-center justify-between text-[10px] text-gray-400">
                                <span>{n.byName || 'staff'} · {fmtDate(n.createdAt)}</span>
                                {(n.byId === userId || isSuper) && <button onClick={() => del(n.id)} className="hover:text-rose-700">Remove</button>}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}

function Taste({ c }: { c: CustomerDetail }) {
    if (!c.favourites.length && !c.sizes.length) return null;
    return (
        <Card title="What they buy">
            {c.favourites.length > 0 && (
                <ul className="space-y-0.5">
                    {c.favourites.map((f) => <li key={f.productId} className="flex justify-between gap-2"><span className="truncate text-gray-800">{f.name}</span><span className="shrink-0 text-gray-500">× {f.count}</span></li>)}
                </ul>
            )}
            {c.sizes.length > 0 && <p className="mt-1.5 text-[11px] text-gray-500">Sizes: {c.sizes.map((s) => `${s.size} (${s.count})`).join(', ')}</p>}
        </Card>
    );
}

function Profile({ c }: { c: CustomerDetail }) {
    const [update, { isLoading }] = useUpdateCustomerMutation();
    const [birthday, setBirthday] = useState(c.birthday ?? '');
    const [tag, setTag] = useState('');
    const save = async (body: { birthday?: string | null; tags?: string[] }, ok: string) => {
        try { await update({ id: c.id, ...body }).unwrap(); toast.success(ok); } catch (e) { toast.error(apiErrorMessage(e, 'Could not save')); }
    };
    const addTag = async () => {
        const t = tag.trim();
        if (!t) return;
        await save({ tags: [...c.tags, t] }, 'Tag added');
        setTag('');
    };
    return (
        <Card title="Profile">
            <label className="block text-[11px] text-gray-500">Birthday (with the year)
                <div className="mt-0.5 flex gap-1.5">
                    <Input type="date" value={birthday} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setBirthday(e.target.value)} className="h-8 text-xs" />
                    <Button size="sm" variant="outline" className="h-8 text-xs" disabled={isLoading || birthday === (c.birthday ?? '')} onClick={() => save({ birthday: birthday || null }, birthday ? 'Birthday saved' : 'Birthday removed')}>Save</Button>
                </div>
            </label>
            {c.ageGroup && <p className="mt-1 text-[11px] text-gray-500">Age group: {c.ageGroup}</p>}

            <div className="mt-2.5 text-[11px] text-gray-500">Tags</div>
            <div className="mt-1 flex flex-wrap gap-1">
                {c.tags.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-700">
                        {t}
                        <button aria-label={`Remove ${t}`} className="text-gray-400 hover:text-rose-700" onClick={() => save({ tags: c.tags.filter((x) => x !== t) }, 'Tag removed')}>×</button>
                    </span>
                ))}
                {!c.tags.length && <span className="text-[11px] text-gray-400">None</span>}
            </div>
            <div className="mt-1.5 flex gap-1.5">
                <Input value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void addTag(); }} maxLength={30} placeholder="e.g. Gift buyer, Prefers oud" className="h-8 text-xs" />
                <Button size="sm" variant="outline" className="h-8 text-xs" disabled={isLoading || !tag.trim()} onClick={addTag}>Add</Button>
            </div>

            {c.accounts.length > 0 && (
                <div className="mt-2.5 text-[11px] text-gray-500">
                    Shop account{c.accounts.length > 1 ? 's' : ''}: {c.accounts.map((a) => a.email.endsWith('.local') ? `guest checkout (${fmtDate(a.createdAt)})` : `${a.email}${a.isVerified ? '' : ' (not verified)'}`).join(', ')}
                </div>
            )}
            {c.optedOutContacts.length > 0 && <div className="mt-1 text-[11px] text-rose-700">No offers to: {c.optedOutContacts.join(', ')}</div>}
        </Card>
    );
}
