import type { ReactNode } from 'react';
import { GraduationCap } from 'lucide-react';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-slate-900 focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white"
              aria-hidden="true"
            >
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-semibold leading-tight tracking-tight text-slate-900">
                Ask CampusGenie
              </p>
              <p className="text-xs text-slate-600">
                Northstar Institute of Technology (Fictional Demo)
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Stage 01 Foundation
          </span>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-12 sm:px-6"
      >
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>CampusGenie architecture foundation — demo environment only.</p>
          <p>No institutional data or AI credentials exposed to the browser.</p>
        </div>
      </footer>
    </div>
  );
}
