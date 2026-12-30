import { useEffect, useState } from 'react';
import { t } from '../../i18n';

const QUIET_MS = 6000;

/** The reason of a long wait for a model: the first answer after a pause needs the model in memory. */
export function LongWait() {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p role="status" className="px-[18px] pb-4 text-[13px] text-ink-muted">
      {long ? t('The model is loading. After a pause, the first answer of a model on this computer can take a minute or two.') : t('Waiting for the answer…')}
    </p>
  );
}
