import { useEffect } from 'react';

const APP = 'Evenbeam';

/** The title of the browser tab, so that open tabs tell apart. */
export function usePageTitle(title: string | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : APP;
    return () => {
      document.title = APP;
    };
  }, [title]);
}
