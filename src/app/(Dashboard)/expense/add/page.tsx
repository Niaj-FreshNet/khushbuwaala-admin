'use client';

/**
 * Add Expense: built for entering the shop's daily spending in a few taps.
 * - "Again?" chips repeat what the shop records most (tea, rickshaw, courier boxes...) with
 *   the usual category, method and last amount.
 * - Categories are the shop's own (backend expense.constant.ts). Staff advances, money the owner
 *   took and supplier payments are "money out, not a cost": kept in the cash book, left out of profit.
 * - Meta ads paid in dollars: dollars x rate (+ card tax) gives the taka amount.
 * - After saving, date and method stay, so the next entry is quicker.
 */

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
    Armchair,
    Bike,
    Bot,
    Boxes,
    Building2,
    ChevronDown,
    Coffee,
    FlaskConical,
    FileText,
    HandCoins,
    Landmark,
    Loader2,
    Megaphone,
    MoreHorizontal,
    Package,
    Paperclip,
    Receipt,
    Truck,
    Users,
    Wallet,
    Wrench,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
    useAddExpenseMutation,
    useGetExpenseCategoriesQuery,
    useGetExpenseQuickPicksQuery,
} from '@/redux/store/api/expense/expenseApi';
import { apiErrorMessage } from '@/lib/apiError';
import type { ExpenseCategory, ExpenseQuickPicks, ExpenseStatus } from '@/types/expense.types';

// ───────────────────────── Config ─────────────────────────

const METHODS = [
    { value: 'cash', label: 'Cash' },
    { value: 'bkash', label: 'bKash' },
    { value: 'nagad', label: 'Nagad' },
    { value: 'bank', label: 'Bank' },
    { value: 'card', label: 'Card' },
    { value: 'rocket', label: 'Rocket' },
];

const ICONS: Record<string, LucideIcon> = {
    BOTTLES: FlaskConical,
    PACKAGING: Package,
    MARKETING: Megaphone,
    STAFF_MEALS: Coffee,
    TRANSPORT: Bike,
    DELIVERY: Truck,
    SOFTWARE: Bot,
    UTILITIES: Zap,
    OFFICE: Paperclip,
    RENT: Building2,
    SALARIES: Users,
    MAINTENANCE: Wrench,
    EQUIPMENT: Armchair,
    FEES: Landmark,
    TAXES: FileText,
    OTHER: MoreHorizontal,
    STAFF_ADVANCE: HandCoins,
    OWNER_DRAWING: Wallet,
    STOCK_PAYMENT: Boxes,
};

/** Shown before "More" on phones: the ones this shop uses most. */
const FIRST_COSTS = 8;

type QuickPick = ExpenseQuickPicks['picks'][number];

const taka = (n: number) => `৳${Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US')}`;

const ymd = (d: Date) => {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const todayYmd = () => ymd(new Date());
const yesterdayYmd = () => ymd(new Date(Date.now() - 86400_000));

/** The chosen day at the current clock time (today = now). */
const timeFor = (day: string) => {
    if (day === todayYmd()) return new Date().toISOString();
    const now = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return new Date(`${day}T${p(now.getHours())}:${p(now.getMinutes())}:00`).toISOString();
};

const shortDay = (iso: string) => {
    const d = new Date(iso);
    const day = ymd(d);
    if (day === todayYmd()) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (day === yesterdayYmd()) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

function Chip({
    active,
    onClick,
    children,
    className,
}: {
    active?: boolean;
    onClick: () => void;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={cn(
                'inline-flex h-9 min-h-0 items-center gap-1 rounded-full border px-3 text-[13px] font-medium whitespace-nowrap transition-colors',
                active
                    ? 'border-green-600 bg-green-600 text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-green-400 hover:bg-green-50',
                className
            )}
        >
            {children}
        </button>
    );
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
    return (
        <section className="rounded-xl border bg-white p-3 sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
                {aside}
            </div>
            {children}
        </section>
    );
}

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
    return (
        <div>
            <Label className="mb-1 block text-xs font-semibold text-gray-700">{label}</Label>
            {children}
        </div>
    );
}

// ───────────────────────── Page ─────────────────────────

export default function AddExpensePage() {
    const [addExpense, { isLoading: saving }] = useAddExpenseMutation();
    const { data: catRes } = useGetExpenseCategoriesQuery();
    const { data: qpRes, isLoading: qpLoading } = useGetExpenseQuickPicksQuery();
    const qp = qpRes?.data;

    const categories: ExpenseCategory[] = useMemo(() => catRes?.data ?? [], [catRes]);
    const costs = categories.filter((c) => c.kind !== 'NOT_COST');
    const notCosts = categories.filter((c) => c.kind === 'NOT_COST');
    const catOf = (v?: string | null) => categories.find((c) => c.value === v);

    // form
    const [category, setCategory] = useState('');
    const [title, setTitle] = useState('');
    const [person, setPerson] = useState('');
    const [amount, setAmount] = useState('');
    const [method, setMethod] = useState('cash');
    const [day, setDay] = useState(todayYmd());
    const [isPaid, setIsPaid] = useState(true);
    const [description, setDescription] = useState('');
    const [reference, setReference] = useState('');
    const [status, setStatus] = useState<ExpenseStatus>('COMPLETED');
    const [showMore, setShowMore] = useState(false);
    const [showAllCats, setShowAllCats] = useState(false);
    const [attempted, setAttempted] = useState(false);
    // Meta ads paid in dollars
    const [usd, setUsd] = useState('');
    const [rate, setRate] = useState('');
    const [vat, setVat] = useState('');

    const amountRef = useRef<HTMLInputElement>(null);

    const cat = catOf(category);
    const isAdvance = category === 'STAFF_ADVANCE';
    const isOwner = category === 'OWNER_DRAWING';
    const isAds = category === 'MARKETING';
    const rateValue = rate !== '' ? Number(rate) || 0 : qp?.usdRate || 0;
    const vatValue = vat !== '' ? Number(vat) || 0 : qp?.metaVatPercent || 0;
    const usdValue = Number(usd) || 0;
    const adTaka = (u: number, r: number, v: number) => (u > 0 && r > 0 ? Math.round(u * r * (1 + v / 100)) : 0);
    const adAmount = adTaka(usdValue, rateValue, vatValue);
    const fillFromDollars = (u: number, r: number, v: number) => {
        const a = adTaka(u, r, v);
        if (a > 0) setAmount(String(a));
    };

    // What gets saved as the title
    const finalTitle = (() => {
        if (isAdvance) return person.trim() ? `Advance: ${person.trim()}` : '';
        if (isOwner) return title.trim() || 'Owner took';
        return title.trim() || cat?.label || '';
    })();

    const amountNum = Number(amount);
    const errors = {
        category: !category ? 'Pick what it was for' : '',
        person: isAdvance && !person.trim() ? 'Who took the money?' : '',
        amount: !(amountNum > 0) ? 'Enter the amount' : '',
    };
    const firstError = Object.values(errors).find(Boolean);

    const focusAmount = () => setTimeout(() => amountRef.current?.focus(), 50);

    const pickCategory = (value: string) => {
        setCategory(value);
        if (value !== 'MARKETING') setUsd('');
        if (value !== 'STAFF_ADVANCE') focusAmount();
    };

    const applyPick = (p: QuickPick) => {
        setCategory(p.category ?? '');
        setTitle(p.title);
        setAmount(p.lastAmount ? String(p.lastAmount) : '');
        setMethod(p.method || 'cash');
        setIsPaid(p.isPaid ?? true);
        setPerson('');
        setTimeout(() => amountRef.current?.select(), 50);
    };

    const resetForNext = () => {
        // keep the day and method: entries usually come in a row from the same cash box
        setCategory('');
        setTitle('');
        setPerson('');
        setAmount('');
        setIsPaid(true);
        setDescription('');
        setReference('');
        setStatus('COMPLETED');
        setUsd('');
        setAttempted(false);
    };

    const save = async () => {
        setAttempted(true);
        if (firstError) {
            toast.error(firstError);
            return;
        }
        const adNote =
            isAds && adAmount > 0
                ? `$${usdValue} x ৳${rateValue}${vatValue ? ` + ${vatValue}% tax` : ''} = ${taka(adAmount)}`
                : '';
        try {
            await addExpense({
                title: finalTitle,
                category,
                amount: Math.round(amountNum * 100) / 100,
                method,
                isPaid,
                status,
                expenseTime: timeFor(day),
                description: [description.trim(), adNote].filter(Boolean).join('\n'),
                reference: reference.trim() || undefined,
            }).unwrap();
            toast.success(`Saved: ${finalTitle} · ${taka(amountNum)}`);
            resetForNext();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e) {
            toast.error(apiErrorMessage(e, 'Could not save the expense'));
        }
    };

    const t = qp?.totals;
    const picks = qp?.picks ?? [];
    const people = qp?.people ?? [];
    const recent = qp?.recent ?? [];

    const catButton = (c: ExpenseCategory, hidden: boolean) => {
        const Icon = ICONS[c.value] ?? MoreHorizontal;
        const on = category === c.value;
        const notCost = c.kind === 'NOT_COST';
        return (
            <button
                key={c.value}
                type="button"
                onClick={() => pickCategory(c.value)}
                title={c.hint}
                aria-pressed={on}
                className={cn(
                    'flex min-h-11 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[13px] leading-tight font-medium transition-colors',
                    notCost
                        ? on
                            ? 'border-amber-500 bg-amber-50 text-amber-900 ring-1 ring-amber-500'
                            : 'border-amber-200 bg-amber-50/40 text-gray-700 hover:border-amber-400'
                        : on
                          ? 'border-green-600 bg-green-50 text-green-800 ring-1 ring-green-600'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-green-400',
                    hidden && 'hidden sm:flex'
                )}
            >
                <Icon className={cn('h-4 w-4 shrink-0', notCost ? 'text-amber-600' : on ? 'text-green-700' : 'text-gray-400')} />
                <span className="min-w-0">{c.label}</span>
            </button>
        );
    };

    return (
        <div className="mx-auto w-full max-w-5xl px-1 pb-28 sm:px-4 lg:pb-8">
            {/* Header */}
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2 pt-1">
                <div>
                    <h1 className="flex items-center gap-2 text-lg font-bold text-gray-900 sm:text-xl">
                        <Receipt className="h-5 w-5 text-green-600" /> Add Expense
                    </h1>
                    <p className="text-xs text-gray-500">Tap what it was for, enter the amount, save.</p>
                </div>
                <Link href="/expense" className="text-sm font-semibold text-green-700 hover:underline">
                    All expenses →
                </Link>
            </div>

            {/* Totals */}
            <div className="mb-3 grid grid-cols-2 gap-2">
                {[
                    { label: 'Today', cost: t?.todayCost, notCost: t?.todayNotCost, count: t?.todayCount },
                    { label: 'This month', cost: t?.monthCost, notCost: t?.monthNotCost, count: t?.monthCount },
                ].map((b) => (
                    <div key={b.label} className="rounded-xl border bg-white px-3 py-2">
                        <p className="text-[11px] font-medium tracking-wide text-gray-500 uppercase">{b.label}</p>
                        <p className="text-lg font-bold text-gray-900">{t ? taka(b.cost ?? 0) : '…'}</p>
                        <p className="text-[11px] text-gray-500">
                            {t ? `${b.count} ${b.count === 1 ? 'entry' : 'entries'}` : ''}
                            {t && (b.notCost ?? 0) > 0 ? ` · +${taka(b.notCost ?? 0)} not a cost` : ''}
                        </p>
                    </div>
                ))}
            </div>

            <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
                <div className="space-y-3">
                    {/* Repeat a usual one */}
                    {picks.length > 0 && (
                        <Section title="Again?" aside={<span className="text-[11px] text-gray-400">your usual ones</span>}>
                            <div className="flex flex-wrap gap-1.5">
                                {picks.map((p) => (
                                    <Chip key={p.title} active={title === p.title && category === (p.category ?? '')} onClick={() => applyPick(p)}>
                                        <span className="max-w-[10rem] truncate">{p.title}</span>
                                        <span className="opacity-60">{taka(p.lastAmount)}</span>
                                    </Chip>
                                ))}
                            </div>
                        </Section>
                    )}

                    {/* Category */}
                    <Section
                        title="What was it for?"
                        aside={attempted && errors.category ? <span className="text-xs font-medium text-red-600">{errors.category}</span> : null}
                    >
                        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-4">
                            {costs.map((c, i) => catButton(c, !showAllCats && i >= FIRST_COSTS && category !== c.value))}
                        </div>
                        {costs.length > FIRST_COSTS && (
                            <button
                                type="button"
                                onClick={() => setShowAllCats((v) => !v)}
                                className="mt-1.5 inline-flex min-h-0 items-center gap-1 py-1 text-xs font-semibold text-green-700 sm:hidden"
                            >
                                {showAllCats ? 'Fewer' : `More (${costs.length - FIRST_COSTS})`}
                                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showAllCats && 'rotate-180')} />
                            </button>
                        )}

                        {notCosts.length > 0 && (
                            <>
                                <p className="mt-3 mb-1.5 text-[11px] font-semibold tracking-wide text-amber-700 uppercase">
                                    Money out, not a cost (kept out of profit)
                                </p>
                                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{notCosts.map((c) => catButton(c, false))}</div>
                            </>
                        )}
                        {cat && <p className="mt-2 text-xs text-gray-500">{cat.hint}</p>}
                        {category === 'STOCK_PAYMENT' && (
                            <p className="mt-1 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
                                Stock you will sell is better added in{' '}
                                <Link href="/stock" className="font-semibold underline">
                                    Stock
                                </Link>{' '}
                                (restock), so its cost goes into product cost and profit stays right.
                            </p>
                        )}
                    </Section>

                    {/* Details */}
                    <Section title="Details">
                        <div className="space-y-3">
                            {isAdvance ? (
                                <Field label="Who took it?">
                                    {people.length > 0 && (
                                        <div className="mb-1.5 flex flex-wrap gap-1.5">
                                            {people.map((n) => (
                                                <Chip
                                                    key={n}
                                                    active={person === n}
                                                    onClick={() => {
                                                        setPerson(n);
                                                        focusAmount();
                                                    }}
                                                >
                                                    {n}
                                                </Chip>
                                            ))}
                                        </div>
                                    )}
                                    <Input
                                        value={person}
                                        onChange={(e) => setPerson(e.target.value)}
                                        placeholder="Name"
                                        maxLength={30}
                                        className={cn('h-11', attempted && errors.person && 'border-red-500')}
                                    />
                                    {attempted && errors.person && <p className="mt-1 text-xs font-medium text-red-600">{errors.person}</p>}
                                    <p className="mt-1 text-[11px] text-gray-500">Saved as “Advance: name”. Paid back or cut from salary later.</p>
                                </Field>
                            ) : (
                                <Field label={<>What was it? <span className="font-normal text-gray-400">(optional)</span></>}>
                                    <Input
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder={isOwner ? 'Owner took' : cat ? `e.g. ${cat.hint.split(',')[0]}` : 'e.g. Tea, Rickshaw, Courier box'}
                                        className="h-11"
                                        maxLength={120}
                                    />
                                </Field>
                            )}

                            {isAds && (
                                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-2.5">
                                    <p className="mb-1.5 text-xs font-semibold text-blue-900">Paid in dollars?</p>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        <div>
                                            <Label className="mb-0.5 block text-[11px] text-gray-600">Dollars</Label>
                                            <Input
                                                inputMode="decimal"
                                                value={usd}
                                                onChange={(e) => {
                                                    setUsd(e.target.value);
                                                    fillFromDollars(Number(e.target.value) || 0, rateValue, vatValue);
                                                }}
                                                placeholder="$"
                                                className="h-10 bg-white"
                                            />
                                        </div>
                                        <div>
                                            <Label className="mb-0.5 block text-[11px] text-gray-600">৳ per $</Label>
                                            <Input
                                                inputMode="decimal"
                                                value={rate !== '' ? rate : qp?.usdRate ? String(qp.usdRate) : ''}
                                                onChange={(e) => {
                                                    setRate(e.target.value);
                                                    fillFromDollars(usdValue, Number(e.target.value) || 0, vatValue);
                                                }}
                                                placeholder="Rate"
                                                className="h-10 bg-white"
                                            />
                                        </div>
                                        <div>
                                            <Label className="mb-0.5 block text-[11px] text-gray-600">Card tax %</Label>
                                            <Input
                                                inputMode="decimal"
                                                value={vat !== '' ? vat : qp?.metaVatPercent ? String(qp.metaVatPercent) : ''}
                                                onChange={(e) => {
                                                    setVat(e.target.value);
                                                    fillFromDollars(usdValue, rateValue, Number(e.target.value) || 0);
                                                }}
                                                placeholder="0"
                                                className="h-10 bg-white"
                                            />
                                        </div>
                                    </div>
                                    {adAmount > 0 && (
                                        <p className="mt-1.5 text-xs text-blue-900">
                                            ${usdValue} × ৳{rateValue}
                                            {vatValue ? ` + ${vatValue}%` : ''} = <b>{taka(adAmount)}</b>
                                        </p>
                                    )}
                                </div>
                            )}

                            <Field label="Amount (৳)">
                                <Input
                                    ref={amountRef}
                                    inputMode="decimal"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            void save();
                                        }
                                    }}
                                    placeholder="0"
                                    aria-label="Amount in taka"
                                    className={cn('h-12 text-xl font-bold', attempted && errors.amount && 'border-red-500')}
                                />
                                {attempted && errors.amount && <p className="mt-1 text-xs font-medium text-red-600">{errors.amount}</p>}
                            </Field>

                            <Field label="Paid with">
                                <div className="flex flex-wrap gap-1.5">
                                    {METHODS.map((m) => (
                                        <Chip key={m.value} active={method === m.value} onClick={() => setMethod(m.value)}>
                                            {m.label}
                                        </Chip>
                                    ))}
                                </div>
                            </Field>

                            <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                                <Field label="When">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <Chip active={day === todayYmd()} onClick={() => setDay(todayYmd())}>
                                            Today
                                        </Chip>
                                        <Chip active={day === yesterdayYmd()} onClick={() => setDay(yesterdayYmd())}>
                                            Yesterday
                                        </Chip>
                                        <input
                                            type="date"
                                            value={day}
                                            max={todayYmd()}
                                            onChange={(e) => e.target.value && setDay(e.target.value)}
                                            aria-label="Pick a date"
                                            className={cn(
                                                'h-9 rounded-full border bg-white px-3 text-[13px]',
                                                day !== todayYmd() && day !== yesterdayYmd() ? 'border-green-600 text-green-800' : 'border-gray-200 text-gray-600'
                                            )}
                                        />
                                    </div>
                                </Field>
                                <Field label="Payment">
                                    <div className="flex gap-1.5">
                                        <Chip active={isPaid} onClick={() => setIsPaid(true)}>
                                            Paid
                                        </Chip>
                                        <Chip active={!isPaid} onClick={() => setIsPaid(false)} className={!isPaid ? 'border-amber-500 bg-amber-500' : ''}>
                                            Due (pay later)
                                        </Chip>
                                    </div>
                                </Field>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowMore((v) => !v)}
                                className="inline-flex min-h-0 items-center gap-1 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900"
                            >
                                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showMore && 'rotate-180')} />
                                Note, voucher, status
                            </button>
                            {showMore && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <Field label="Note">
                                            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Anything to remember" />
                                        </Field>
                                    </div>
                                    <Field label="Voucher / transaction no.">
                                        <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. bKash TrxID" className="h-10" />
                                    </Field>
                                    <Field label="Status">
                                        <div className="flex flex-wrap gap-1.5">
                                            {(['COMPLETED', 'PENDING', 'CANCELED'] as const).map((s) => (
                                                <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
                                                    {s === 'COMPLETED' ? 'Done' : s === 'PENDING' ? 'Pending' : 'Canceled'}
                                                </Chip>
                                            ))}
                                        </div>
                                        <p className="mt-1 text-[11px] text-gray-500">Only “Done” counts in profit and the cash book.</p>
                                    </Field>
                                </div>
                            )}

                            <Button
                                type="button"
                                onClick={save}
                                disabled={saving}
                                className="hidden h-11 w-full bg-green-600 text-base font-semibold hover:bg-green-700 lg:flex"
                            >
                                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                                Save expense
                            </Button>
                        </div>
                    </Section>
                </div>

                {/* Latest entries */}
                <aside className="lg:sticky lg:top-4 lg:self-start">
                    <Section
                        title="Just added"
                        aside={
                            <Link href="/expense" className="text-xs font-semibold text-green-700 hover:underline">
                                See all
                            </Link>
                        }
                    >
                        {qpLoading ? (
                            <p className="py-3 text-center text-xs text-gray-400">Loading…</p>
                        ) : recent.length === 0 ? (
                            <p className="py-3 text-center text-xs text-gray-400">No expenses yet</p>
                        ) : (
                            <ul className="divide-y">
                                {recent.map((e) => {
                                    const c = catOf(e.category);
                                    return (
                                        <li key={e.id} className="flex items-center justify-between gap-2 py-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-[13px] font-medium text-gray-800">{e.title || c?.label || 'Expense'}</p>
                                                <p className="truncate text-[11px] text-gray-500">
                                                    {shortDay(e.expenseTime)} · {c?.label ?? 'No category'} · {e.method}
                                                    {!e.isPaid ? ' · due' : ''}
                                                    {e.status !== 'COMPLETED' ? ` · ${e.status.toLowerCase()}` : ''}
                                                </p>
                                            </div>
                                            <span className={cn('shrink-0 text-sm font-semibold', c?.kind === 'NOT_COST' ? 'text-amber-700' : 'text-gray-900')}>
                                                {taka(e.amount)}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Section>
                </aside>
            </div>

            {/* Phone save bar */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur lg:hidden">
                <div className="mx-auto flex max-w-5xl items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-gray-800">{finalTitle || (isAdvance ? 'Who took it?' : 'Pick what it was for')}</p>
                        <p className="text-lg leading-tight font-bold text-gray-900">{amountNum > 0 ? taka(amountNum) : '৳0'}</p>
                    </div>
                    <Button type="button" onClick={save} disabled={saving} className="h-11 bg-green-600 px-6 text-base font-semibold hover:bg-green-700">
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        Save
                    </Button>
                </div>
            </div>
        </div>
    );
}
