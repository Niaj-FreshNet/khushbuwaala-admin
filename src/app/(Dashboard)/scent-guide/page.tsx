'use client';

import { Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Home, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import GuideTab from './_components/GuideTab';
import VisitsTab from './_components/VisitsTab';

/**
 * Khushbuwaala AI on the website (khushbuwaala.com/ai: quiz + AI chat) and Khushbuwaala at Home (home
 * visits in Dhaka). Both start in preview: only staff with the preview link can use them until the
 * Super Admin opens them. The tab is kept in the address (?tab=visits).
 */
function ScentGuidePage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = params.get('tab') === 'visits' ? 'visits' : 'guide';

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-3 sm:p-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Khushbuwaala AI &amp; home visits</h1>
        <p className="text-sm text-gray-600">The AI chat on the website and home visits in Dhaka.</p>
      </div>
      <div className="flex gap-1 border-b border-gray-200">
        {[
          { key: 'guide', label: 'Khushbuwaala AI', icon: Sparkles },
          { key: 'visits', label: 'Home visits', icon: Home },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => router.replace(t.key === 'guide' ? pathname : `${pathname}?tab=visits`, { scroll: false })}
            className={cn(
              '-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-semibold',
              tab === t.key ? 'border-emerald-700 text-emerald-800' : 'border-transparent text-gray-600 hover:text-gray-900'
            )}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>
      {tab === 'guide' ? <GuideTab isSuperAdmin={isSuperAdmin} /> : <VisitsTab isSuperAdmin={isSuperAdmin} />}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ScentGuidePage />
    </Suspense>
  );
}
