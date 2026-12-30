import { Copy, KeyRound } from 'lucide-react';
import { useState } from 'react';
import type { Agent, Version } from '../api/types';
import { Button, Card, CardHeader, ErrorState, Mono, Spinner, useToast } from '../components/ui';
import { t } from '../i18n';
import { formatSeconds } from '../lib/format';
import { useCreateAppKey, useLiveUse } from './api';
import { FlowCards } from './FlowCards';
import { FlowDraft } from './FlowDraft';

/** The live version: its flow, its address and what it did today. */
export function LiveCards({ agent, production }: { agent: Agent; production: Version }) {
  const flow = FlowDraft.ofSpec(production.spec);
  return (
    <>
      <Card>
        <CardHeader title={t('Flow')} note={t('live v{0} · read only', production.number)} />
        <div className="border-t border-line p-[18px]">
          <FlowCards flow={flow} project={agent.project} />
        </div>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Address agent={agent} production={production} inputs={flow.inputs()} />
        <Today agent={agent} />
      </div>
    </>
  );
}

function Address({ agent, production, inputs }: { agent: Agent; production: Version; inputs: string[] }) {
  const toast = useToast();
  const key = useCreateAppKey(agent.project);
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/api/v1/live/${agent.project}/${agent.slug}`;
  const body = JSON.stringify(Object.fromEntries(inputs.map((name) => [name, '…'])));
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast(t('Copied.'), 'success');
  };
  const example = `curl -X POST '${url}' \\\n  -H 'Authorization: Bearer <API key>' \\\n  -H 'Content-Type: application/json' \\\n  -d '${body}'`;
  return (
    <Card className="overflow-hidden">
      <CardHeader title={t('Live address')} note={t('the live version always answers')} />
      <pre className="overflow-x-auto border-t border-line bg-well px-[18px] py-3.5 text-[13px] leading-6 text-ink">{`POST ${url}\nAuthorization: Bearer <${t('project API key')}>\n\n${body}`}</pre>
      <pre className="overflow-x-auto border-t border-line bg-well px-[18px] py-3.5 text-[13px] leading-6 text-ink">{`{"answer": "…",\n "version": "${production.ref}"}`}</pre>
      <div className="flex flex-wrap gap-2.5 border-t border-line px-[18px] py-3.5">
        <Button onClick={() => void copy(example)}>
          <Copy aria-hidden className="size-4" /> {t('Copy the example')}
        </Button>
        <Button busy={key.isPending} disabled={Boolean(key.data)} onClick={() => key.mutate(`${agent.slug} live`)}>
          <KeyRound aria-hidden className="size-4" /> {t('Create an API key')}
        </Button>
      </div>
      {key.error && <ErrorState error={key.error} />}
      {key.data && (
        <div role="status" className="eb-pop border-t border-line bg-pass-bg/40 px-[18px] py-3.5 text-sm">
          <p className="text-pass">{t('Copy the key now. The server keeps only its hash, so it does not show the key again.')}</p>
          <div className="mt-2 flex items-center gap-2">
            <Mono className="flex-1 break-all text-ink">{key.data.key}</Mono>
            <Button
              size="sm"
              aria-label={t('Copy the key')}
              onClick={() => {
                void copy(key.data.key);
                setCopied(true);
              }}
            >
              <Copy aria-hidden className="size-4" />
            </Button>
          </div>
          <p className="mt-2 text-xs text-ink-muted">{copied ? t('It works for 90 days, in this project, and can only read and ask.') : t('It only reads and asks in this project.')}</p>
        </div>
      )}
    </Card>
  );
}

function Today({ agent }: { agent: Agent }) {
  const use = useLiveUse(agent.project, agent.slug);
  if (use.error) return <ErrorState error={use.error} />;
  if (!use.data) return <Spinner />;
  const { answers, errors, p95_s: p95, project_requests: calls, project_limit: limit } = use.data;
  const rows: [string, string][] = [
    [t('Answers'), answers.toLocaleString()],
    [t('Errors'), errors.toLocaleString()],
    [t('Time p95'), p95 === null || p95 === undefined ? '–' : formatSeconds(p95)],
    [t('Model calls of the project'), limit === null || limit === undefined ? calls.toLocaleString() : `${calls.toLocaleString()} / ${limit.toLocaleString()}`],
  ];
  return (
    <Card>
      <CardHeader title={t('Use today')} />
      <dl>
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-3 border-t border-line px-[18px] py-3 text-sm">
            <dt className="text-ink-soft">{name}</dt>
            <dd className="font-mono text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line px-[18px] py-3.5 text-[13px] text-ink-muted">
        {t('At the daily limit the address answers 429, without a live version 409. The texts are not stored, only counts.')}
      </p>
    </Card>
  );
}
