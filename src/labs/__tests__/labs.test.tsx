import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FetchStub, renderRoutes } from '../../test/render';
import { MemoryLab } from '../MemoryLab';
import { PromptLab } from '../PromptLab';
import { RagLab } from '../RagLab';
import { ReviewLab } from '../ReviewLab';
import { SchemaLab } from '../SchemaLab';
import { parseNumbers } from '../format';
import type { Suite } from '../../api/types';
import { SchemaChecker } from '../schemaCheck';
import { SchemaSuite } from '../SchemaSuite';
import { ME } from '../../test/fixtures';

const MODELS = { models: ['llama3.2:3b'], reachable: true };

function stub(): FetchStub {
  return new FetchStub().on('GET', '/api/v1/models', 200, MODELS);
}

function lastBody(fetch: FetchStub, path: string): Promise<Record<string, unknown>> {
  const request = [...fetch.requests].reverse().find((item) => new URL(item.url).pathname === path)!;
  return request.clone().json();
}

const CODE = "import sqlite3\nprint('x')";

describe('lab shell', () => {
  it('opens the lab as a Studio node', () => {
    stub().install();
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    expect(screen.getByRole('link', { name: /Open as Studio node/ })).toHaveAttribute('href', '/studio?add=code_review');
  });

  it('has no run button for a user who may only look', async () => {
    stub().on('GET', '/api/v1/me', 200, { ...ME, roles: { support: 'viewer' }, permissions: { support: ['agent.read'] } }).install();
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    expect(await screen.findByText(/Your role in this project cannot run a lab/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Review/ })).not.toBeInTheDocument();
  });
});

describe('review lab', () => {
  it('shows tool and model findings by line with their source, the steps and the summary', async () => {
    const fetch = stub().on('POST', '/api/v1/labs/review/review', 200, {
      review: 'Block this change.',
      model: 'llama3.2:3b',
      findings: [
        { severity: 'medium', agent: 'security', line: 5, rule: 'B608', message: 'Possible SQL injection.', source: 'bandit' },
        { severity: 'low', agent: 'style', line: 2, rule: 'no-docstring', message: 'The function has no docstring.', source: 'llm' },
      ],
      steps: [
        { agent: 'security', findings: 1, seconds: 0.12, error: null },
        { agent: 'llm', findings: 1, seconds: 13.3, error: null },
      ],
    });
    fetch.install();
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    await screen.findByRole('option', { name: 'llama3.2:3b' });
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'llama3.2:3b');
    await userEvent.type(screen.getByRole('textbox', { name: 'Source' }), CODE);
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));

    const row = (await screen.findByText(/Possible SQL injection/)).closest('li')!;
    expect(within(row).getByText('line 5')).toBeInTheDocument();
    expect(within(row).getByText('found by the security tool')).toBeInTheDocument();
    const fromModel = screen.getByText(/no docstring/).closest('li')!;
    expect(within(fromModel).getByText(/found by the model/)).toBeInTheDocument();
    expect(screen.getByText('2 to fix')).toBeInTheDocument();
    expect(screen.getByText('Block this change.')).toBeInTheDocument();
    expect((await lastBody(fetch, '/api/v1/labs/review/review')).model).toBe('llama3.2:3b');
  });

  it('says so when the lab does not answer', async () => {
    stub().install();
    const answer = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: Request) => {
      if (new URL(input.url).pathname.startsWith('/api/v1/labs/review')) throw new TypeError('Failed to fetch');
      return answer(input);
    });
    renderRoutes([{ path: '/', element: <ReviewLab /> }], '/');
    await userEvent.type(screen.getByRole('textbox', { name: 'Source' }), CODE);
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(await screen.findByText(/does not answer\. Try again in a minute/)).toBeInTheDocument();
  });
});

describe('prompt lab', () => {
  const version = (number: number, template: string) => ({ number, system: '', template, variables: ['context', 'question'], content_hash: `h${number}`, note: '', created_by: 'lead', created_at: '2026-12-08T10:00:00Z' });
  const PROMPT = { id: 7, project: 'support', name: 'refund-answer', description: '', created_at: '2026-12-08T10:00:00Z', versions: 2, latest: version(2, 'B {context} {question}') };

  function prompts(): FetchStub {
    return stub()
      .on('GET', '/api/v1/prompts', 200, [PROMPT])
      .on('GET', '/api/v1/prompts/7', 200, { ...PROMPT, history: [version(2, 'B {context} {question}'), version(1, 'A {context} {question}')] })
      .on('GET', '/api/v1/labs/prompt/leaderboard', 200, [])
      .on('GET', '/api/v1/assets', 200, [{ id: 3, project: 'support', kind: 'dataset', name: 'golden', description: '', created_at: '', latest: { number: 1, created_at: '2026-12-08T10:00:00Z' }, versions: 1 }])
      .on('GET', '/api/v1/assets/3/versions/1/rows', 200, { total: 2, rows: [{ context: 'c', question: 'q', label: 'x' }, { question: 'no context' }] });
  }

  const score = (version: string, right: number, wrong: string) => ({
    results: {
      prompt_version: version,
      model: 'llama3.2:3b',
      avg_faithfulness: right,
      hallucination_rate: 0,
      determinism_score: 1,
      latency_p95_seconds: 1.2,
      answers: [{ question: 'q', response: wrong, faithfulness: right, hallucinates: false }],
    },
  });

  it('scores two versions of a prompt with the rows that have both fields', async () => {
    const fetch = prompts().on('POST', '/api/v1/labs/prompt/evaluate', 200, score('refund-answer@v2', 0.9, 'yes'));
    fetch.install();
    renderRoutes([{ path: '/', element: <PromptLab /> }], '/');
    await userEvent.click(await screen.findByRole('checkbox', { name: 'refund-answer@2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add a prompt' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add version 1' }));
    await userEvent.keyboard('{Escape}');
    await screen.findByRole('option', { name: 'golden' });
    await userEvent.selectOptions(screen.getByLabelText('Dataset'), 'golden');
    // The row without a context is no question for the judge.
    expect(await screen.findByText('1 question, with a judge model')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Score 2 prompts' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start it' }));
    await vi.waitFor(() => expect(fetch.requests.filter((request) => request.url.endsWith('/prompt/evaluate'))).toHaveLength(2));
    expect(await lastBody(fetch, '/api/v1/labs/prompt/evaluate')).toMatchObject({ questions: [{ context: 'c', question: 'q' }] });
  });

  it('closes a text with a field that the lab cannot fill', async () => {
    prompts().install();
    renderRoutes([{ path: '/', element: <PromptLab /> }], '/');
    await userEvent.click(await screen.findByRole('button', { name: 'Write a text' }));
    const template = within(screen.getByRole('dialog')).getByLabelText('Template');
    await userEvent.clear(template);
    await userEvent.type(template, 'For {{customer}');
    expect(screen.getByText('This lab cannot fill the field {customer}.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use this text' })).toBeDisabled();
  });
});

describe('schema lab', () => {
  async function addPriority(): Promise<void> {
    await userEvent.type(screen.getByLabelText('Field name'), 'priority');
    await userEvent.selectOptions(screen.getByLabelText('Field type'), 'enum');
    await userEvent.type(screen.getByLabelText('Allowed values'), 'low, medium, high');
  }

  it('extracts with the built schema and checks the output against it', async () => {
    const fetch = stub().on('POST', '/api/v1/labs/schema/extract', 200, {
      extracted_data: { customer: 'Dana Kim', priority: 'urgent', order_id: 'ORD-88213' },
      model: 'llama3.2:3b',
      latency_s: 0.48,
    });
    fetch.install();
    renderRoutes([{ path: '/', element: <SchemaLab /> }], '/');
    await addPriority();
    await userEvent.type(screen.getByLabelText('Text to read'), 'It is urgent.');
    await userEvent.click(screen.getByRole('button', { name: /Extract/ }));

    expect(await screen.findByText('urgent')).toBeInTheDocument();
    expect(screen.getByText('does not fit')).toBeInTheDocument();
    const body = await lastBody(fetch, '/api/v1/labs/schema/extract');
    expect(body.schema_fields).toContainEqual(expect.objectContaining({ name: 'priority', type: 'enum', enum_values: ['low', 'medium', 'high'] }));
  });

  it('shows what the model invents from a text with no data', async () => {
    stub()
      .on('POST', '/api/v1/labs/schema/probe/empty-input', 200, {
        model: 'm',
        n: 2,
        refused: 1,
        refusal_rate: 0.5,
        ci_lower: 0.095,
        ci_upper: 0.905,
        samples: [
          { input: '', outcome: 'refused', output: {}, error: null },
          { input: 'N/A', outcome: 'invented', output: { customer: 'John Doe' }, error: null },
        ],
      })
      .install();
    renderRoutes([{ path: '/', element: <SchemaLab /> }], '/');
    await addPriority();
    await userEvent.click(screen.getByRole('button', { name: 'Test with an empty text' }));
    expect(await screen.findByText('1 of 2 stayed empty')).toBeInTheDocument();
    expect(screen.getByText('invents data')).toBeInTheDocument();
  });

  it('gives a test suite with the schema', () => {
    const base = { name: 'extraction', description: 'x', dataset: { path: 'p', fields: ['text'], expected_field: 'category' }, checks: { enum_valid: { min_ci_lower: 0.8 }, match: { min_ci_lower: 0.7 } }, scorer: { name: 'json_field', field: 'category' } } as unknown as Suite;
    const suite = new SchemaSuite([{ name: 'city', type: 'string', description: 'Where', required: true }]).from(base, 'cities', 'city');
    expect(suite).toMatchObject({ name: 'cities', dataset: { expected_field: 'city', fields: ['text'] }, scorer: { field: 'city' }, json_schema: { type: 'object', required: ['city'], properties: { city: { type: 'string', description: 'Where' } } } });
    expect(suite.checks.enum_valid).toBeUndefined();
  });

  it('checks types and allowed values', () => {
    const checker = new SchemaChecker([
      { name: 'n', type: 'integer', description: '', required: true },
      { name: 'p', type: 'enum', description: '', required: true, enum_values: ['low'] },
    ]);
    expect(checker.check({ n: 2, p: 'low' }).wrong).toEqual([]);
    expect(checker.check({ n: 2.5 }).wrong).toEqual(['n', 'p']);
  });
});

describe('memory lab', () => {
  it('chats, shows saved facts and sends feedback', async () => {
    const fetch = stub()
      .on('POST', '/api/v1/labs/memory/chat', 200, { response: 'Nice to meet you, Elif.', session_id: 's', saved_fact: 'name = Elif', recalled_facts: [] })
      .on('POST', '/api/v1/labs/memory/feedback', 200, { id: 1, session_id: 's', rating: 1 });
    fetch.install();
    renderRoutes([{ path: '/', element: <MemoryLab /> }], '/');
    await userEvent.type(screen.getByLabelText('Message'), 'My name is Elif and I live in Izmir.');
    await userEvent.click(screen.getByRole('button', { name: /Send/ }));

    expect(await screen.findByText('Nice to meet you, Elif.')).toBeInTheDocument();
    expect(screen.getByText('name = Elif')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'The answer is right' }));
    expect(await lastBody(fetch, '/api/v1/labs/memory/feedback')).toMatchObject({ rating: 1, ai_response: 'Nice to meet you, Elif.' });
  });

  it('adds turns marked wrong to a dataset as a new version', async () => {
    const writer = { ...ME, permissions: { support: [...ME.permissions.support, 'asset.write', 'lab.use'] } };
    const golden = { id: 4, project: 'personal', kind: 'dataset', name: 'memory-golden', description: '', created_at: '', latest: { number: 2, created_at: '2026-12-08T10:00:00Z' }, versions: 2 };
    const fetch = stub()
      .on('GET', '/api/v1/me', 200, writer)
      .on('GET', '/api/v1/assets', 200, [golden])
      .on('POST', '/api/v1/labs/memory/chat', 200, { response: 'You live in Ankara.', session_id: 's', saved_fact: null, recalled_facts: [] })
      .on('POST', '/api/v1/labs/memory/feedback', 200, { id: 1, session_id: 's', rating: -1 })
      .on('POST', '/api/v1/assets/4/rows:append', 201, { number: 3, rows: 5, created: true });
    fetch.install();
    renderRoutes([{ path: '/', element: <MemoryLab /> }], '/');
    await userEvent.type(screen.getByLabelText('Message'), 'My name is Elif and I live in Izmir.');
    await userEvent.click(screen.getByRole('button', { name: /Send/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'The answer is wrong' }));
    await userEvent.selectOptions(await screen.findByLabelText('Dataset'), 'memory-golden');
    await userEvent.click(screen.getByRole('button', { name: /Add to golden set/ }));

    expect(await screen.findByText('Version 3 saved: 5 rows.')).toBeInTheDocument();
    const body = await lastBody(fetch, '/api/v1/assets/4/rows:append');
    expect(body.rows).toEqual([expect.objectContaining({ question: 'My name is Elif and I live in Izmir.', response: 'You live in Ankara.', label: '' })]);
  });

  it('has no golden set card for a user who cannot write datasets', async () => {
    stub().on('GET', '/api/v1/me', 200, ME).install();
    renderRoutes([{ path: '/', element: <MemoryLab /> }], '/');
    await screen.findByText('Kept for later');
    expect(screen.queryByRole('button', { name: /Add to golden set/ })).not.toBeInTheDocument();
  });

  it('warns that a small n gives a wide interval', async () => {
    stub()
      .on('POST', '/api/v1/labs/memory/consistency', 200, {
        turn_results: [{ scenario_name: 'name', turn_index: 2, message: 'What is my name?', response: 'Elif', expected_facts: ['Elif'], consistent: true }],
        consistent_count: 3,
        total_recall_turns: 3,
        consistency_rate: 1,
        consistency_rate_ci_lower: 0.439,
        consistency_rate_ci_upper: 1,
      })
      .install();
    renderRoutes([{ path: '/', element: <MemoryLab /> }], '/');
    await userEvent.click(screen.getByRole('button', { name: /Run the scripted chats/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start it' }));
    expect(await screen.findByText('3 of 3')).toBeInTheDocument();
    expect(screen.getByText('3 questions are few. The real rate can be 44%.')).toBeInTheDocument();
  });
});

describe('rag lab', () => {
  it('runs the grid and marks the best configuration', async () => {
    const row = (size: number, quality: number, pareto: boolean) => ({
      run_name: `chunk_${size}`,
      chunk_size: size,
      chunk_overlap: 20,
      model: 'llama3.2:3b',
      latency_p50: 0.6,
      latency_p95: 1.4,
      latency_p99: 1.6,
      latency_n: 2,
      avg_faithfulness: quality,
      avg_relevance: quality,
      vram_mb: 0,
      judge_model: 'judge:1b',
      judge_calls: 4,
      judge_latency_p50: 0.5,
      judge_latency_p95: 0.9,
      judge_prompt_tokens: 1200,
      judge_completion_tokens: 40,
      quality,
      pareto,
    });
    const fetch = stub().on('POST', '/api/v1/labs/rag/benchmark', 200, { experiment_name: 'x', best_run: 'chunk_400', results: [row(200, 0.7, false), row(400, 0.9, true)], failed: { 'big:70b': 'the model does not exist. Choose another model' } });
    fetch.install();
    renderRoutes([{ path: '/', element: <RagLab /> }], '/');
    const run = screen.getByRole('button', { name: /^Run \d+ ways?$/ });
    expect(run).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Document'), 'Refunds take 5 days.');
    await userEvent.type(screen.getByLabelText('Questions, one on each line'), 'How long?');
    for (const [label, value] of [['Piece size, letters', '200, 400'], ['Overlap, letters', '20']]) {
      await userEvent.clear(screen.getByLabelText(label));
      await userEvent.type(screen.getByLabelText(label), value);
    }
    await screen.findAllByRole('option', { name: 'llama3.2:3b' });
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'llama3.2:3b');
    await userEvent.selectOptions(screen.getByLabelText('Judge'), 'llama3.2:3b');
    await userEvent.click(run);
    await userEvent.click(await screen.findByRole('button', { name: 'Start it' }));

    expect(await screen.findByText('400 letters, 20 overlap, 90% right')).toBeInTheDocument();
    expect(await lastBody(fetch, '/api/v1/labs/rag/benchmark')).toMatchObject({
      chunk_sizes: [200, 400],
      chunk_overlaps: [20],
      models: ['llama3.2:3b'],
      judge_model: 'llama3.2:3b',
    });
    // One model that did not finish does not hide the others.
    expect(screen.getByText('big:70b did not finish: The model does not exist. Choose another model.')).toBeInTheDocument();
    // The judge has its own time and tokens.
    await userEvent.click(screen.getByRole('button', { name: 'All numbers' }));
    expect(screen.getAllByText(/0\.50 s \/ 0\.90 s · 1,240/)).toHaveLength(2);
  });

  it('loads a saved corpus version through the lab text extraction', async () => {
    const corpus = { id: 9, project: 'personal', kind: 'corpus', name: 'policy', description: '', created_at: '', latest: { number: 1, created_at: '2026-12-08T10:00:00Z' }, versions: 1 };
    const version = { id: 1, number: 1, sha256: 'ab12cd34ef567890' + '0'.repeat(48), media_type: 'txt', size_bytes: 20, rows: null, fields: [], note: '', created_by: null, created_at: '', used_by: [] };
    const fetch = stub()
      .on('GET', '/api/v1/assets', 200, [corpus])
      .on('GET', '/api/v1/assets/9', 200, { ...corpus, history: [version] })
      .on('GET', '/api/v1/assets/9/versions/1/file', 200, 'Refunds take 30 days.')
      .on('POST', '/api/v1/labs/rag/extract-document', 200, { filename: 'policy-v1.txt', characters: 21, text: 'Refunds take 30 days.' });
    fetch.install();
    renderRoutes([{ path: '/', element: <RagLab /> }], '/');
    await userEvent.selectOptions(await screen.findByLabelText('Saved corpus'), 'policy');
    await userEvent.selectOptions(await screen.findByLabelText('Corpus version'), 'v1 · txt · ab12cd34');

    expect(await screen.findByText(/policy v1 · sha ab12cd34ef56 · 21 characters/)).toBeInTheDocument();
    expect(screen.getByLabelText('Document')).toHaveValue('Refunds take 30 days.');
    const sent = fetch.requests.find((request) => new URL(request.url).pathname === '/api/v1/labs/rag/extract-document')!;
    expect(new URL(sent.url).origin).toBe(window.location.origin);
  });

  it('parses the number lists', () => {
    expect(parseNumbers('200, 400,')).toEqual([200, 400]);
    expect(parseNumbers('a, -1, 2.5, 0')).toEqual([0]);
  });
});
