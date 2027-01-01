import { Eyebrow } from '../components/ui';
import { t } from '../i18n';

const FIELD = /(\{[A-Za-z_][A-Za-z0-9_]*\})/;

/** The whole text of a prompt, with its {fields} in amber. */
export function PromptSource({ system, template }: { system: string; template: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-well p-5">
      {system && (
        <>
          <Eyebrow>{t('System')}</Eyebrow>
          <pre className="font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{system}</pre>
        </>
      )}
      <Eyebrow>{t('Template')}</Eyebrow>
      <pre className="font-mono text-[13px] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">
        {template.split(FIELD).map((part, index) =>
          // A split with a group puts the fields at the odd places.
          index % 2 === 1 ? (
            <span key={index} className="text-primary-500">
              {part}
            </span>
          ) : (
            part
          ),
        )}
      </pre>
    </div>
  );
}
