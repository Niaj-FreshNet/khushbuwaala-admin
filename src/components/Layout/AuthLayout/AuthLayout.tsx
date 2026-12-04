'use client';

// The one look for every sign-in page (log in, create account, forgot / reset password, verify
// email): a white card centred on a light page, the shield badge, title and subtitle. The pages
// share the button and link styles below so colours and sizes stay the same everywhere.
import { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Main action (Sign In, Create Account, Send Link ...): full width, brand green. */
export const authPrimaryBtn =
  'w-full flex h-12 items-center justify-center gap-2 px-4 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-700 active:scale-[0.99] transition-all shadow-md shadow-green-600/20 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer';

/** Text links between the pages (Forgot password?, Log in, Create account ...). */
export const authLink = 'font-semibold text-green-700 hover:text-green-800 hover:underline transition-colors';

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: ReactNode;
  /** under the card's main part, above a thin line (links to the other pages) */
  footer?: ReactNode;
  className?: string;
}

export default function AuthLayout({ children, title, subtitle, footer, className }: AuthLayoutProps) {
  return (
    <main className="min-h-dvh w-full flex items-center justify-center bg-stone-100/60 px-3 py-8 sm:px-4 sm:py-12">
      <div className={cn('w-full max-w-md', className)}>
        <div className="bg-white rounded-2xl shadow-xl border border-stone-200/80 px-5 py-7 sm:p-10">
          <div className="text-center mb-6 sm:mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-green-50 text-green-600 mb-3 shadow-inner">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 font-serif">{title}</h1>
            {subtitle ? <p className="mt-1.5 text-sm text-stone-500 break-words">{subtitle}</p> : null}
          </div>

          {children}

          {footer ? (
            <div className="mt-7 pt-5 border-t border-stone-100 text-center text-sm text-stone-500">{footer}</div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
