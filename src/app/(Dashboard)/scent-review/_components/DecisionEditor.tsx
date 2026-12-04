'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Kind, ScentDecision, Vocab } from '@/types/scentReview.types';
import { Box, KIND, LONGEVITY, PROJECTION, SILLAGE } from './shared';

type Props = { value: ScentDecision; onChange: (d: ScentDecision) => void; vocab: Vocab; readOnly: boolean };

function Chips<T extends string>({ options, selected, onToggle, disabled }: { options: [T, string][]; selected: T[]; onToggle: (k: T) => void; disabled: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([k, label]) => {
        const on = selected.includes(k);
        return (
          <button
            key={k}
            type="button"
            disabled={disabled}
            onClick={() => onToggle(k)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs font-medium transition',
              on ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400',
              disabled && 'cursor-default opacity-80',
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <div>
      <p className="text-xs font-semibold text-gray-800">{label}</p>
      {hint && <p className="text-[11px] text-gray-500">{hint}</p>}
    </div>
    {children}
  </div>
);

const toList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function DecisionEditor({ value: d, onChange, vocab, readOnly }: Props) {
  const set = (patch: Partial<ScentDecision>) => onChange({ ...d, ...patch });
  const toggle = <T extends string>(list: T[], k: T) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  const [noteText, setNoteText] = useState({ top: d.notes.top.join(', '), middle: d.notes.middle.join(', '), base: d.notes.base.join(', ') });
  const [adding, setAdding] = useState('');

  const accordOptions = Object.entries(vocab.accords).filter(([k]) => !d.accords.some((a) => a.key === k));
  const input = 'h-9 w-full rounded-md border border-gray-300 bg-white px-2.5 text-sm disabled:bg-gray-50';

  return (
    <div className="space-y-3">
      <Box title="1. What is it?">
        <div className="grid gap-3 @lg:grid-cols-3">
          <Field label="Kind">
            <select className={input} disabled={readOnly} value={d.identity.kind} onChange={(e) => set({ identity: { ...d.identity, kind: e.target.value as Kind } })}>
              {Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Inspired by / same scent as" hint="The original perfume our oil copies">
            <input className={input} disabled={readOnly} value={d.identity.inspiredBy ?? ''} onChange={(e) => set({ identity: { ...d.identity, inspiredBy: e.target.value || null } })} placeholder="e.g. Dior Sauvage EDT (2015)" />
          </Field>
          <Field label="Maker" hint="Who made the original (or our oil)">
            <input className={input} disabled={readOnly} value={d.identity.maker ?? ''} onChange={(e) => set({ identity: { ...d.identity, maker: e.target.value || null } })} placeholder="e.g. Swiss Arabian" />
          </Field>
        </div>
      </Box>

      <Box title="2. How it smells">
        <div className="space-y-4">
          <Field label="Main family" hint="The one word a customer would use">
            <Chips
              options={Object.entries(vocab.families).map(([k, v]) => [k, `${v.en} · ${v.bn}`] as [string, string])}
              selected={d.family ? [d.family] : []}
              onToggle={(k) => set({ family: k })}
              disabled={readOnly}
            />
          </Field>

          <Field label="Accords and how strong (1 to 100)" hint="Strongest first. These are what the shop's scent search and filters use.">
            <div className="space-y-1.5">
              {[...d.accords].sort((a, b) => b.strength - a.strength).map((a) => (
                <div key={a.key} className="flex items-center gap-2">
                  <span className="w-32 shrink-0 truncate text-xs font-medium text-gray-800" title={vocab.accords[a.key]?.bn}>{vocab.accords[a.key]?.en ?? a.key}</span>
                  <input
                    type="range" min={1} max={100} disabled={readOnly} value={a.strength}
                    onChange={(e) => set({ accords: d.accords.map((x) => (x.key === a.key ? { ...x, strength: Number(e.target.value) } : x)) })}
                    className="h-2 flex-1 accent-emerald-600"
                    aria-label={`Strength of ${vocab.accords[a.key]?.en ?? a.key}`}
                  />
                  <span className="w-8 text-right text-xs tabular-nums text-gray-600">{a.strength}</span>
                  {!readOnly && (
                    <button type="button" aria-label="Remove" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-rose-600" onClick={() => set({ accords: d.accords.filter((x) => x.key !== a.key) })}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <div className="flex gap-2 pt-1">
                  <select className={cn(input, 'max-w-xs')} value={adding} onChange={(e) => setAdding(e.target.value)}>
                    <option value="">Add an accord…</option>
                    {accordOptions.map(([k, v]) => <option key={k} value={k}>{v.en} ({v.bn})</option>)}
                  </select>
                  <button
                    type="button" disabled={!adding}
                    onClick={() => { set({ accords: [...d.accords, { key: adding, strength: 50 }] }); setAdding(''); }}
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-gray-300 px-3 text-xs font-semibold disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              )}
            </div>
          </Field>

          <div className="grid gap-3 @lg:grid-cols-3">
            {(['top', 'middle', 'base'] as const).map((layer) => (
              <Field key={layer} label={`${layer[0].toUpperCase()}${layer.slice(1)} notes`} hint="Separate with commas">
                <textarea
                  rows={3} disabled={readOnly}
                  className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm disabled:bg-gray-50"
                  value={noteText[layer]}
                  onChange={(e) => { setNoteText({ ...noteText, [layer]: e.target.value }); set({ notes: { ...d.notes, [layer]: toList(e.target.value) } }); }}
                />
              </Field>
            ))}
          </div>

          <div className="grid gap-3 @lg:grid-cols-3">
            {(['sweetness', 'freshness', 'intensity'] as const).map((k) => (
              <Field key={k} label={k === 'intensity' ? 'Strength of the scent' : k[0].toUpperCase() + k.slice(1)}>
                <div className="flex flex-col gap-1">
                  {vocab.scales[k].map((label, i) => (
                    <button
                      key={label} type="button" disabled={readOnly}
                      onClick={() => set({ character: { ...d.character, [k]: i + 1 } })}
                      className={cn('rounded-md border px-2 py-1 text-left text-xs', d.character[k] === i + 1 ? 'border-emerald-600 bg-emerald-50 font-semibold text-emerald-900' : 'border-gray-200 bg-white text-gray-700')}
                    >
                      {i + 1}. {label}
                    </button>
                  ))}
                </div>
              </Field>
            ))}
          </div>
        </div>
      </Box>

      <Box title="3. When and who">
        <div className="space-y-4">
          <Field label="Weather / season">
            <Chips options={Object.entries(vocab.seasons) as [string, string][]} selected={d.seasons} onToggle={(k) => set({ seasons: k === 'all' ? ['all'] : toggle(d.seasons.filter((s) => s !== 'all'), k) })} disabled={readOnly} />
          </Field>
          <Field label="Time of day">
            <Chips options={Object.entries(vocab.times) as [string, string][]} selected={d.time ? [d.time] : []} onToggle={(k) => set({ time: k })} disabled={readOnly} />
          </Field>
          <Field label="Occasions">
            <Chips options={Object.entries(vocab.occasions).map(([k, v]) => [k, `${v.en} · ${v.bn}`] as [string, string])} selected={d.occasions} onToggle={(k) => set({ occasions: toggle(d.occasions, k) })} disabled={readOnly} />
          </Field>
          <Field label="For">
            <Chips options={[['MALE', 'Men'], ['FEMALE', 'Women'], ['UNISEX', 'Everyone (unisex)']]} selected={[d.gender]} onToggle={(k) => set({ gender: k })} disabled={readOnly} />
          </Field>
        </div>
      </Box>

      <Box title="4. Our own oil (your nose)">
        <div className="space-y-3">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" disabled={readOnly} checked={d.ownOilMatches} onChange={(e) => set({ ownOilMatches: e.target.checked, performance: e.target.checked ? d.performance : null })} />
            <span>
              <b>I smelled our oil and it matches this description.</b>
              <span className="block text-xs text-gray-500">Only then does the product count as &quot;Verified by Khushbuwaala&quot;. Without it the facts are saved, but not marked verified.</span>
            </span>
          </label>
          <label className={cn('flex items-start gap-2 text-sm', !d.ownOilMatches && 'opacity-50')}>
            <input
              type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" disabled={readOnly || !d.ownOilMatches} checked={!!d.performance}
              onChange={(e) => set({ performance: e.target.checked ? { longevity: 'MODERATE', projection: 'MODERATE', sillage: 'MODERATE' } : null })}
            />
            <span>
              <b>I also tested how long it lasts and how far it spreads.</b>
              <span className="block text-xs text-gray-500">The original perfume&apos;s performance says nothing about our oil, so this comes only from your own test. Untested, the product keeps what it shows now.</span>
            </span>
          </label>
          {d.performance && (
            <div className="grid gap-3 @lg:grid-cols-3">
              {([['longevity', 'How long it lasts', LONGEVITY], ['projection', 'How far it spreads', PROJECTION], ['sillage', 'Trail it leaves', SILLAGE]] as const).map(([k, label, opts]) => (
                <Field key={k} label={label}>
                  <select className={input} disabled={readOnly} value={d.performance![k]} onChange={(e) => set({ performance: { ...d.performance!, [k]: e.target.value } })}>
                    {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </Field>
              ))}
            </div>
          )}
        </div>
      </Box>
    </div>
  );
}
