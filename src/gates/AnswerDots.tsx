import { t } from '../i18n';
import { cn } from '../lib/utils';

/** More dots than this say nothing more: one dot then stands for some answers. */
const MOST = 200;

/** Every answer of a gate as a dot. Without ``right`` the gate still works: the dots fill as the answers come. */
export function AnswerDots({ done, total, right }: { done: number; total: number; right?: number }) {
  const dots = Math.min(total, MOST);
  const share = (count: number) => (count >= total ? dots : Math.min(dots - 1, Math.round((count / total) * dots)));
  const filled = share(done);
  const good = right === undefined ? 0 : share(right);
  return (
    <div role="img" aria-label={right === undefined ? t('{0} of {1} answers', done, total) : t('{0} of {1} right', right, total)} className="eb-art-play flex flex-wrap gap-1">
      {Array.from({ length: dots }, (_, index) => (
        <span
          key={index}
          style={right === undefined ? undefined : { animationDelay: `${index * (700 / dots)}ms` }}
          className={cn('size-3 rounded-[4px]', index < filled ? 'eb-art-pop' : 'bg-track', index < filled && (right === undefined ? 'bg-primary-500' : index < good ? 'bg-pass-bar' : 'bg-fail-bar'))}
        />
      ))}
    </div>
  );
}
