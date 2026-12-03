'use client';

import { store } from '@/redux/store/store';
import { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { Toaster } from 'sonner';
import "@/lib/toastDefaults";
import { useResolvedTheme } from "@/lib/theme";

export function Providers({ children }: { children: ReactNode }) {
  const theme = useResolvedTheme();
  return (
    <Provider store={store}>
      {/* Pop-up messages: short (2.5 s; errors 5 s), at most two at once, never over the page's own
          top bar on phones, with a close button. Most actions show their result on screen and send none. */}
      <Toaster
        richColors
        theme={theme}
        position="top-center"
        visibleToasts={2}
        duration={2500}
        gap={8}
        offset={{ top: 12 }}
        mobileOffset={{ top: 8, left: 8, right: 8 }}
        closeButton
        toastOptions={{
          classNames: { toast: "text-sm", title: "font-semibold" },
          className: "shadow-lg",
        }}
      />
      {children}
    </Provider>
  );
}