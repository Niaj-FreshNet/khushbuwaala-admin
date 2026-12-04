'use client';

// How a policy page will look on the shop, drawn from the same page text the shop reads
// (src/lib/policyText.ts is a copy of the shop's). Kept light in the dark theme, like the shop.
import type { ReactNode } from 'react';
import { parsePolicyText, type Block, type Inline } from '@/lib/policyText';
import type { PolicyContent } from '@/types/policyPages.types';

const inline = (parts: Inline[]): ReactNode[] =>
  parts.map((p, i) => {
    if (p.t === 'br') return <br key={i} />;
    if (p.t === 'b') return <strong key={i} className="font-semibold text-gray-900">{p.v}</strong>;
    if (p.t === 'a')
      return (
        <span key={i} title={p.href} className="font-semibold text-emerald-700 underline underline-offset-2">
          {p.v}
        </span>
      );
    return p.v;
  });

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'h2':
      return <h2 className="text-lg font-semibold leading-snug text-gray-900">{inline(block.text)}</h2>;
    case 'h3':
      return <h3 className="text-base font-semibold text-gray-900">{inline(block.text)}</h3>;
    case 'p':
      return <p>{inline(block.text)}</p>;
    case 'ul':
      return <ul className="list-disc space-y-1 pl-5">{block.items.map((it, i) => <li key={i}>{inline(it)}</li>)}</ul>;
    case 'ol':
      return <ol className="list-decimal space-y-1 pl-5">{block.items.map((it, i) => <li key={i}>{inline(it)}</li>)}</ol>;
    case 'note':
      return <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-medium text-emerald-900">{inline(block.text)}</p>;
    case 'warn':
      return <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-900">{inline(block.text)}</p>;
    case 'important':
      return <p className="font-semibold text-red-600">{inline(block.text)}</p>;
    case 'small':
      return <p className="text-sm text-gray-600">{inline(block.text)}</p>;
    case 'hr':
      return <hr className="border-gray-200" />;
    case 'cards':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {block.rows.map((row, i) => (
            <div key={i} className="rounded-xl border border-gray-200 p-4 leading-normal">
              {row.map((cell, j) => (
                <p key={j} className={j === 0 ? 'font-semibold text-gray-900' : j === 1 ? 'mt-1 text-2xl font-bold text-gray-900' : 'mt-1 text-sm text-gray-600'}>
                  {inline(cell)}
                </p>
              ))}
            </div>
          ))}
        </div>
      );
  }
}

/** "2025-11-02" → "November 02, 2025", as the shop writes it */
const longDate = (ymd: string) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? ymd : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: '2-digit', timeZone: 'UTC' });
};

export default function PolicyPreview({ content, centered }: { content: PolicyContent; centered: boolean }) {
  return (
    <div className="kw-light rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <div className={centered ? 'text-center' : ''}>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 break-words">{content.title || 'Heading'}</h1>
        {content.badge ? <span className="mt-2 inline-block rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-800">{content.badge}</span> : null}
        {content.lastUpdated ? <p className="mt-2 text-sm text-gray-500">Last updated: {longDate(content.lastUpdated)}</p> : null}
      </div>
      <div className="mt-4 break-words [&>*+*]:mt-3.5 [&>h2]:mt-7 [&>h3]:mt-5 [&>hr]:mt-8 text-[15px] leading-relaxed text-gray-700">
        {parsePolicyText(content.body).map((b, i) => (
          <BlockView key={i} block={b} />
        ))}
      </div>
    </div>
  );
}
