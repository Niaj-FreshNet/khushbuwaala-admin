'use client';

// What the AI found for one product: summary, how sure, warnings, questions for the owner,
// the pages it used, and products we already sell that look the same.
import { CircleHelp, ExternalLink, Info, TriangleAlert } from 'lucide-react';
import type { Duplicate, Research } from '@/types/productStudio.types';
import { Box, CONFIDENCE, KIND, Pill, safeUrl } from '../../../scent-review/_components/shared';

const FLAG = {
  WRONG: { label: 'Wrong', cls: 'border-rose-200 bg-rose-50 text-rose-900' },
  UNSURE: { label: 'Unsure', cls: 'border-amber-200 bg-amber-50 text-amber-900' },
  CHECK: { label: 'Check', cls: 'border-gray-200 bg-gray-50 text-gray-800' },
} as const;

export function DuplicateWarning({ duplicates }: { duplicates: Duplicate[] }) {
  if (!duplicates.length) return null;
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
      <p className="flex items-center gap-1.5 font-bold"><TriangleAlert className="h-4 w-4" /> We may already sell this</p>
      <ul className="mt-1 space-y-0.5 text-xs">
        {duplicates.map((d) => (
          <li key={d.id}>
            <a href={`/products/${d.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{d.name}</a>
            {' '}({d.why}, {Math.round(d.score * 100)}% alike{d.published ? '' : ', hidden'})
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs">Open it and compare. If it is really the same product, discard this draft.</p>
    </div>
  );
}

export function ResearchPanel({ r }: { r: Research }) {
  const conf = CONFIDENCE[r.confidence];
  return (
    <div className="space-y-3">
      <Box
        title="What the AI found"
        right={<Pill className={conf.cls} title={conf.hint}>{conf.label}</Pill>}
      >
        <div className="space-y-2 text-sm text-gray-800">
          <div className="flex flex-wrap gap-1">
            <Pill className="border-gray-200 bg-white text-gray-700">{r.productType === 'ACCESSORY' ? 'Accessory' : KIND[r.identity.kind]}</Pill>
            {r.identity.inspiredBy && <Pill className="border-emerald-200 bg-emerald-50 text-emerald-800">Inspired by {r.identity.inspiredBy}</Pill>}
            {r.identity.maker && <Pill className="border-gray-200 bg-white text-gray-700">Maker: {r.identity.maker}</Pill>}
            {!r.found && <Pill className="border-rose-200 bg-rose-50 text-rose-800">Not found on the web</Pill>}
          </div>
          {r.summary && <p className="leading-relaxed">{r.summary}</p>}
          <p className="flex items-start gap-1 text-xs text-gray-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {conf.label}: {r.confidenceWhy}</p>
        </div>
      </Box>

      {r.flags.length > 0 && (
        <Box title={`Check these (${r.flags.length})`}>
          <ul className="space-y-1.5">
            {r.flags.map((f, i) => (
              <li key={i} className={`rounded-lg border p-2 text-xs leading-snug ${FLAG[f.level].cls}`}>
                <b>{FLAG[f.level].label}:</b> {f.text}
              </li>
            ))}
          </ul>
        </Box>
      )}

      {r.questions.length > 0 && (
        <Box title="Questions only you can answer">
          <ul className="space-y-1 text-sm text-gray-800">
            {r.questions.map((q, i) => (
              <li key={i} className="flex gap-1.5"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" /> {q}</li>
            ))}
          </ul>
        </Box>
      )}

      <Box title={`Sources (${r.sources.length})`}>
        {r.sources.length === 0 ? (
          <p className="text-xs text-rose-700">No source the AI really opened. Treat every fact as unchecked.</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {r.sources.map((s) => (
              <li key={s.url} className="break-words">
                {safeUrl(s.url) ? (
                  <a href={safeUrl(s.url)} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline">
                    {s.label} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : <b>{s.label}</b>}
                {s.weak && <Pill className="ml-1 border-amber-200 bg-amber-50 text-amber-800" title="A shop, marketplace or social page: often copied text">weak</Pill>}
                {s.what && <span className="block text-gray-600">{s.what}</span>}
              </li>
            ))}
          </ul>
        )}
        {r.droppedSources > 0 && <p className="mt-2 text-[11px] text-gray-500">{r.droppedSources} address{r.droppedSources === 1 ? '' : 'es'} the AI gave were removed because its search never returned them.</p>}
      </Box>
    </div>
  );
}
