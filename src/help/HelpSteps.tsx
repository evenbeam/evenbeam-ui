import { Copy, Eye } from 'lucide-react';
import { useToast } from '../components/ui';
import { t } from '../i18n';
import { Marked } from './Marked';
import type { HelpStep } from './pages';
import type { ScenePiece } from './Scene';
import { SceneView } from './SceneView';

/** The steps of an example: what to do, what to write, and what the reader then sees. */
export function HelpSteps({ steps, scenes = [] }: { steps: HelpStep[]; scenes?: ScenePiece[][] }) {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, index) => (
        <li key={step.text} className="flex gap-4 rounded-xl border border-line bg-surface px-5 py-4 max-md:flex-wrap">
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-chip text-[13px] font-semibold text-chip-ink">
            {index + 1}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3 max-md:min-w-[70%]">
            <p className="text-[15px] leading-[1.65] text-ink">
              <Marked>{step.text}</Marked>
            </p>
            {step.values && (
              <dl className="grid w-fit grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-sm">
                {step.values.map(([field, value]) => (
                  <div key={field} className="contents">
                    <dt className="text-ink-muted">{t(field)}</dt>
                    <dd className="text-strong">
                      <Marked>{value}</Marked>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {step.code && <HelpCode>{step.code}</HelpCode>}
            {step.see && (
              <p className="flex gap-2.5 text-sm leading-relaxed text-ink-soft">
                <Eye aria-label={t('What you see')} className="mt-1 size-4 shrink-0 text-ink-muted" />
                <span>
                  <Marked>{step.see}</Marked>
                </span>
              </p>
            )}
          </div>
          {scenes[index] && <SceneView pieces={scenes[index]} />}
        </li>
      ))}
    </ol>
  );
}

/** A text to copy. */
export function HelpCode({ children }: { children: string }) {
  const toast = useToast();
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-lg bg-well p-3 pr-12 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink">{children}</pre>
      <button type="button" aria-label={t('Copy')} onClick={() => void navigator.clipboard?.writeText(children).then(() => toast(t('Copied')))} className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-md text-ink-muted hover:bg-raised hover:text-ink">
        <Copy aria-hidden className="size-4" />
      </button>
    </div>
  );
}
