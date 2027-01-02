import { Mono } from '../components/ui';
import { t } from '../i18n';

const PART = /(\[\[.+?\]\]|\{\w+\})/;

/** A text of the help: [[Name]] is a button or a page, in the language of the app, and {name} is a field. */
export function Marked({ children }: { children: string }) {
  return (
    <>
      {children.split(PART).map((part, index) => {
        if (part.startsWith('[[')) return <strong key={index} className="font-semibold text-strong">{t(part.slice(2, -2))}</strong>;
        if (/^\{\w+\}$/.test(part)) return <Mono key={index}>{part}</Mono>;
        return part;
      })}
    </>
  );
}
