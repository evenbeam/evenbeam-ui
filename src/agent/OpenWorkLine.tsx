import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { StateChip } from '../components/ui';
import { t } from '../i18n';
import type { OpenWork } from './OpenWork';

/** What works on the agent now, how far it is and where to follow it. */
export function OpenWorkLine({ work }: { work: OpenWork }) {
  return (
    <Link to={work.link} className="eb-enter flex min-h-[52px] flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-primary-500 bg-surface px-5 py-2.5 text-sm hover:bg-raised/40">
      <StateChip tone={work.state.tone}>{work.state.text}</StateChip>
      <span className="font-semibold text-strong">{work.title}</span>
      <span className="min-w-40 flex-1 text-ink-soft">{work.progress}</span>
      <span className="inline-flex items-center gap-1.5 text-link">
        {t('Follow it')} <ArrowRight aria-hidden className="size-4" />
      </span>
    </Link>
  );
}
