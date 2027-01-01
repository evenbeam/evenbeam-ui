import { useState } from 'react';
import type { PromptVersion } from '../api/types';
import { Card, Chips } from '../components/ui';
import { LineDiff, type DiffLine } from '../components/LineDiff';
import { t } from '../i18n';
import { cn } from '../lib/utils';

const FIELD = /(\{[A-Za-z_][A-Za-z0-9_]*\})/;
const MARK: Record<DiffLine['kind'], string> = { same: ' ', new: '+', gone: '-' };
const TONE: Record<DiffLine['kind'], string> = { same: 'text-ink', new: 'bg-pass-bg/70 text-strong', gone: 'bg-fail-bg/60 text-ink' };

/** One version of a prompt: its text, or what changed from another one (canvas: Prompt). */
export function PromptBody({ version, others }: { version: PromptVersion; others: PromptVersion[] }) {
  // The version before this one is the first that a reader wants to compare with.
  const before = others.filter((other) => other.number < version.number)[0] ?? others[0];
  const [show, setShow] = useState<string>(before ? String(before.number) : 'text');
  const other = others.find((item) => String(item.number) === show);
  const template = !other || other.template === version.template ? null : LineDiff.of(other.template, version.template);
  const near = before ? [before, ...others.filter((item) => item !== before)].slice(0, 2) : [];
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-[18px] py-3">
        <h2 className="text-sm font-semibold text-strong">{t('Version {0}', version.number)}</h2>
        {near.length > 0 && (
          <Chips
            label={t('What shows')}
            value={show}
            onChange={setShow}
            options={[{ value: 'text', label: t('Text') }, ...near.map((item) => ({ value: String(item.number), label: item.number < version.number ? t('Changes from v{0}', item.number) : t('Against v{0}', item.number) }))]}
          />
        )}
      </div>
      <div key={show} className="eb-enter border-t border-line py-1.5 font-mono text-[13px] leading-relaxed">
        {(other ? LineDiff.of(other.system, version.system) : LineDiff.of(version.system, version.system)).map((line, index) => (
          <Line key={index} line={line} marks={Boolean(other)} />
        ))}
      </div>
      <div className="flex gap-4 border-t border-line px-[18px] py-3 text-[13px]">
        <span className="text-ink-muted">{t('Template')}</span>
        <div className="min-w-0 flex-1 font-mono leading-relaxed">{template ? template.map((line, index) => <Line key={index} line={line} marks />) : <Fields text={version.template} />}</div>
      </div>
    </Card>
  );
}

function Line({ line, marks }: { line: DiffLine; marks: boolean }) {
  return (
    <div className={cn('flex gap-2.5 px-[18px] py-1', TONE[line.kind])}>
      {marks && (
        <span aria-label={line.kind === 'new' ? t('new line') : line.kind === 'gone' ? t('line that is gone') : undefined} className="select-none">
          {MARK[line.kind]}
        </span>
      )}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere] whitespace-pre-wrap">
        <Fields text={line.text || ' '} />
      </span>
    </div>
  );
}

/** A text with its {fields} in amber. */
function Fields({ text }: { text: string }) {
  // A split with a group puts the fields at the odd places.
  return text.split(FIELD).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="text-link">
        {part}
      </span>
    ) : (
      <span key={index} className="whitespace-pre-wrap">
        {part}
      </span>
    ),
  );
}
