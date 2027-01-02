import { Copy, Download } from 'lucide-react';
import { useState } from 'react';
import type { Agent, Version } from '../api/types';
import { Button, Modal, useToast, WindowFoot } from '../components/ui';
import { LiveCards } from '../flow/LiveAddress';
import { t } from '../i18n';
import { cn } from '../lib/utils';
import { VersionSnippets } from '../release/VersionSnippets';

type Tab = 'live' | 'python' | 'curl' | 'yaml' | 'json';

const LABELS: Record<Tab, string> = { live: t('Live address'), python: 'Python', curl: 'curl', yaml: 'YAML', json: 'JSON' };

/** How a program calls the version: the live address, the code or the files (canvas: Use). */
export function UseWindow({ agent, version, onClose }: { agent: Agent; version: Version; onClose: () => void }) {
  const toast = useToast();
  const live = version.stage === 'production' && agent.type !== 'code';
  const tabs: Tab[] = live ? ['live', 'python', 'curl', 'yaml', 'json'] : ['python', 'curl', 'yaml', 'json'];
  const [tab, setTab] = useState<Tab>('python');
  const snippets = new VersionSnippets(version);
  const text = tab === 'live' ? '' : { python: snippets.python(), curl: snippets.curl(), yaml: snippets.yaml(), json: snippets.json() }[tab];
  const download = () => {
    const [ending, type] = tab === 'yaml' ? ['yaml', 'application/yaml'] : tab === 'json' ? ['json', 'application/json'] : tab === 'curl' ? ['sh', 'text/plain'] : ['py', 'text/plain'];
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${snippets.fileName}.${ending}`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const note = snippets.steps > 1 ? t('The code asks the live address, so the version must be live. The key is one of the project.') : t('The code calls the gateway with the model and the prompt of this version.');
  return (
    <Modal wide title={t('Use {0} v{1}', agent.slug, version.number)} note={note} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label={t('Export format')} className="flex flex-wrap gap-1 rounded-[10px] border border-line bg-canvas p-1">
          {tabs.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={cn('min-h-8 rounded-lg px-3 text-[13px]', tab === item ? 'bg-chip font-semibold text-chip-ink' : 'text-ink-muted hover:text-ink')}>
              {LABELS[item]}
            </button>
          ))}
        </div>
        {tab === 'live' ? (
          <LiveCards agent={agent} production={version} />
        ) : (
          <>
            <pre aria-label={t('Export text')} className="max-h-[46vh] overflow-auto rounded-[10px] border border-line bg-canvas p-4 font-mono text-[13px] leading-6 text-ink">
              {text}
            </pre>
            <WindowFoot
              left={
                <Button onClick={download}>
                  <Download aria-hidden className="size-4" /> {t('Download')}
                </Button>
              }
            >
              <Button variant="primary" onClick={() => void navigator.clipboard.writeText(text).then(() => toast(t('Copied.'), 'success'))}>
                <Copy aria-hidden className="size-4" /> {t('Copy the code')}
              </Button>
            </WindowFoot>
          </>
        )}
      </div>
    </Modal>
  );
}
