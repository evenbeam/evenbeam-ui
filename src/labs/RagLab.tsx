import { useMutation } from '@tanstack/react-query';
import { Play, Table2, TriangleAlert, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ServerText } from '../api/serverText';
import { useAssetRows, useAssets } from '../api/queries';
import { Button, Card, CardHeader, EmptyState, ErrorState, Facts, InfoBox, LongWait, Modal, SelectField, TextAreaField, TextField } from '../components/ui';
import { AssetOptions } from '../data/AssetOptions';
import { t } from '../i18n';
import { formatPercent, formatSeconds } from '../lib/format';
import { useWriteProject } from '../projects/ProjectContext';
import { SpendButton } from '../spend/SpendButton';
import { CorpusPicker } from './CorpusPicker';
import { parseNumbers } from './format';
import { LABS } from './labApi';
import { LabShell, LabSides, type LabInfo } from './LabShell';
import { ModelSelect } from './ModelSelect';
import { RagHeat } from './RagHeat';
import { RagNumbers } from './RagNumbers';
import type { ExtractedDocument, RagBenchmark } from './types';

const lab = LABS.rag;

export const RAG_LAB: LabInfo = {
  title: t('Documents lab'),
  description: t('Which way of cutting a document finds the right answer?'),
  node: 'rag_benchmark',
  standalone: 'rag',
  api: lab,
};

const MAX_BYTES = 10_000_000;
/** Each question runs in each way, so a whole dataset would take too long. */
const FROM_DATASET = 24;

export function RagLab() {
  const file = useRef<HTMLInputElement>(null);
  const [knowledge, setKnowledge] = useState('');
  const [source, setSource] = useState('');
  const [queries, setQueries] = useState('');
  const [model, setModel] = useState('');
  const [judge, setJudge] = useState('');
  const [sizes, setSizes] = useState('200, 400, 800');
  const [overlaps, setOverlaps] = useState('20, 80');
  const [numbers, setNumbers] = useState(false);

  const chunkSizes = parseNumbers(sizes);
  const chunkOverlaps = parseNumbers(overlaps);
  const questions = queries
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const ways = chunkSizes.length * chunkOverlaps.length;

  const upload = useMutation({
    mutationFn: ({ picked }: { picked: File; label?: string }) => {
      if (picked.size > MAX_BYTES) throw new Error(t('The file is larger than 10 MB.'));
      return lab.upload<ExtractedDocument>('/extract-document', picked);
    },
    onSuccess: (document, { label }) => {
      setKnowledge(document.text);
      setSource(t('{0} · {1} characters', label ?? document.filename, document.characters.toLocaleString()));
    },
  });
  const project = useWriteProject();
  const grid = { raw_text: knowledge, test_queries: questions, chunk_sizes: chunkSizes, chunk_overlaps: chunkOverlaps, models: [model], judge_model: judge || null };
  const benchmark = useMutation({ mutationFn: () => lab.post<RagBenchmark>('/benchmark', grid) });
  const report = benchmark.data;
  const best = report?.results.find((row) => row.run_name === report.best_run);
  const failed = Object.entries(report?.failed ?? {});
  const missing = !knowledge.trim() ? t('choose a document') : !questions.length ? t('write a question') : !ways ? t('give a piece size and an overlap') : !model ? t('choose a model') : null;

  return (
    <LabShell
      info={RAG_LAB}
      missing={missing}
      actions={
        <SpendButton
          project={project?.slug ?? ''}
          work={() => ({ lab: { lab: 'rag', path: '/benchmark', body: { ...grid, raw_text: '', model } } })}
          title={t('Run {0} ways', ways)}
          variant="primary"
          onSpend={() => benchmark.mutate()}
          busy={benchmark.isPending}
          disabled={missing !== null}
        >
          <Play aria-hidden className="size-4" /> {ways === 1 ? t('Run 1 way') : t('Run {0} ways', ways)}
        </SpendButton>
      }
    >
      <LabSides
        wide="right"
        left={
          <Card>
            <CardHeader
              title={t('Setup')}
              actions={
                <Button size="sm" onClick={() => file.current?.click()} busy={upload.isPending}>
                  <Upload aria-hidden className="size-4" /> {t('Choose a file')}
                </Button>
              }
            />
            <div className="flex flex-col gap-4 px-[18px] pb-[18px]">
              <input ref={file} type="file" accept=".pdf,.txt" hidden aria-label={t('Document file')} onChange={(event) => event.target.files?.[0] && upload.mutate({ picked: event.target.files[0] })} />
              <CorpusPicker onPick={(picked, label) => upload.mutate({ picked, label })} />
              {upload.error && <ErrorState error={upload.error} />}
              <TextAreaField label={t('Document')} rows={4} value={knowledge} onChange={(event) => setKnowledge(event.target.value)} hint={source || t('PDF or text, at most 10 MB. Or paste the text here.')} className="font-sans text-sm" />
              <QuestionsOfDataset onPick={(rows) => setQueries(rows.join('\n'))} />
              <TextAreaField label={t('Questions, one on each line')} rows={4} value={queries} onChange={(event) => setQueries(event.target.value)} hint={questions.length === 1 ? t('1 question') : t('{0} questions', questions.length)} className="font-sans text-sm" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label={t('Piece size, letters')} value={sizes} onChange={(event) => setSizes(event.target.value)} />
                <TextField label={t('Overlap, letters')} value={overlaps} onChange={(event) => setOverlaps(event.target.value)} />
                <ModelSelect value={model} onChange={setModel} empty={t('Choose a model')} />
                <ModelSelect value={judge} onChange={setJudge} label={t('Judge')} empty={t('the same model')} />
              </div>
            </div>
          </Card>
        }
        right={
          <>
            {benchmark.error && <ErrorState error={benchmark.error} />}
            {failed.map(([name, reason]) => (
              <InfoBox key={name} Icon={TriangleAlert} tone="warn">
                {t('{0} did not finish: {1}', name, ServerText.say(reason))}
              </InfoBox>
            ))}
            <Card className="overflow-hidden">
              <CardHeader
                title={t('Result')}
                note={best && (best.latency_n === 1 ? t('1 question') : t('{0} questions each', best.latency_n))}
                actions={
                  report &&
                  report.results.length > 0 && (
                    <Button size="sm" onClick={() => setNumbers(true)}>
                      <Table2 aria-hidden className="size-4" /> {t('All numbers')}
                    </Button>
                  )
                }
              />
              {benchmark.isPending ? (
                <LongWait />
              ) : !report ? (
                <EmptyState title={t('Nothing ran yet.')}>{t('Each way cuts the document, asks the questions, and a judge scores the answers.')}</EmptyState>
              ) : !best ? (
                <EmptyState title={t('No configuration finished.')}>{t('Choose another model and try again.')}</EmptyState>
              ) : (
                <>
                  <RagHeat rows={report.results} best={best} />
                  <div className="border-t border-line">
                    <Facts
                      plain
                      facts={[
                        { name: t('Best'), value: t('{0} letters, {1} overlap, {2} right', best.chunk_size, best.chunk_overlap, formatPercent(best.quality, 0)), end: <span className="text-xs text-ink-muted">p95 {formatSeconds(best.latency_p95)}</span> },
                        { name: t('In a flow'), value: t('Give these two numbers to the search step of an agent.') },
                      ]}
                    />
                  </div>
                </>
              )}
            </Card>
          </>
        }
      />
      {numbers && report && (
        <Modal title={t('All numbers')} note={t('sorted by quality, the mean of faithfulness and relevance')} onClose={() => setNumbers(false)}>
          <RagNumbers rows={report.results} best={report.best_run} />
        </Modal>
      )}
    </LabShell>
  );
}

/** The questions of a saved dataset, so that nobody types them again. */
function QuestionsOfDataset({ onPick }: { onPick: (questions: string[]) => void }) {
  const datasets = useAssets('dataset').data ?? [];
  const [id, setId] = useState<number | null>(null);
  const [taken, setTaken] = useState<number | null>(null);
  const dataset = datasets.find((item) => item.id === id);
  const rows = useAssetRows(id, dataset?.latest?.number ?? null).data?.rows as Record<string, unknown>[] | undefined;
  const found = (rows ?? []).flatMap((row) => (typeof row.question === 'string' ? [row.question.replaceAll('\n', ' ')] : []));
  useEffect(() => {
    if (!rows || id === taken) return;
    setTaken(id);
    if (found.length) onPick(found.slice(0, FROM_DATASET));
  }, [rows, id, taken, found, onPick]);
  if (datasets.length === 0) return null;
  return (
    <SelectField
      search
      label={t('Questions of a dataset')}
      value={id ?? ''}
      onChange={(event) => setId(Number(event.target.value) || null)}
      hint={rows && !found.length ? t('No row has the field question.') : rows ? t('{0} of {1} rows', Math.min(found.length, FROM_DATASET), found.length) : undefined}
    >
      <option value="">{t('None')}</option>
      <AssetOptions assets={datasets} />
    </SelectField>
  );
}
