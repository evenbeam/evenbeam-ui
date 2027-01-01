import { ArrowRight } from 'lucide-react';
import type { Version } from '../api/types';
import { useModels } from '../api/queries';
import { Button, Card, CardHeader } from '../components/ui';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { Change, type ChangeLine } from './Change';
import type { VersionResults } from './VersionResults';

const TONES: Record<ChangeLine['tone'], string> = { good: 'text-done', bad: 'text-fail', same: 'text-ink-muted' };

/** The live version next to the one that could take its place (canvas: Agent). */
export function VersionChange({ before, after, results, onCompare }: { before: Version; after: Version; results: VersionResults; onCompare?: () => void }) {
  const title = (version: Version) => (version.stage === 'production' ? t('v{0} live', version.number) : `v${version.number} ${t(version.stage)}`);
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={`${title(before)}, ${title(after)}`}
        actions={
          onCompare && (
            <Button size="sm" variant="ghost" onClick={onCompare}>
              {t('Compare others')}
            </Button>
          )
        }
      />
      <ChangeLines before={before} after={after} results={results} />
    </Card>
  );
}

/** Before, after and the difference, one line for each thing. */
export function ChangeLines({ before, after, results, skip = [] }: { before: Version; after: Version; results: VersionResults; skip?: string[] }) {
  const places = useModels().data?.details;
  return (
    <dl className="text-[13px]">
      {Change.of(before, after, results, places)
        .filter((line) => !skip.includes(line.name))
        .map((line) => (
          <div key={line.name} className="grid min-h-[42px] grid-cols-[64px_minmax(0,1fr)_16px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line px-[18px] py-2">
            <dt className="text-ink-muted">{line.name}</dt>
            <dd className="break-words text-ink-muted">{line.before}</dd>
            <ArrowRight aria-label={t('to')} className="size-3.5 text-ink-muted" />
            <dd className="break-words text-strong">{line.after}</dd>
            <dd className={cn('text-right', TONES[line.tone])}>{line.note}</dd>
          </div>
        ))}
    </dl>
  );
}
