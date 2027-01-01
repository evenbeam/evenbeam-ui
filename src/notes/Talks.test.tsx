import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Me, NoteRecord } from '../api/types';
import { ME } from '../test/fixtures';
import { FetchStub, renderRoutes } from '../test/render';
import { AgentComments } from './AgentComments';
import { Talks } from './Talks';

const LEAD: Me = { ...ME, permissions: { support: ['agent.read', 'note.write'] } };
const FIRST: NoteRecord = {
  id: 1, project: 'support', target_kind: 'version', target: 'bot@2', author: 'can', body: '@lena. did we try day 14?', created_at: '2027-01-01T10:00:00Z', edited_at: null,
  needs_answer: true, solved_by: null, solved_at: null, answers: null, mentions: ['lena'], can_edit: false, can_delete: false,
};
const ANSWER: NoteRecord = { ...FIRST, id: 2, author: 'ece', body: 'Row 31.', needs_answer: false, answers: 1, mentions: [] };
const OTHER: NoteRecord = { ...FIRST, id: 3, target: 'bot-two@1', body: 'Another agent.' };
const PEOPLE = [
  { username: 'lena', display_name: 'Lena', role: 'lead', team_lead: true },
  { username: 'ali', display_name: 'Ali', role: 'viewer', team_lead: false },
];

describe('Talks', () => {
  it('puts answers below their first comment', () => {
    const talks = Talks.of([FIRST, ANSWER, { ...ANSWER, id: 9, answers: 8 }]);
    expect(talks.map((talk) => [talk.first.id, talk.answers.map((note) => note.id)])).toEqual([[1, [2]], [9, []]]);
  });

  it('finds the name that a person types', () => {
    expect(['hi @le', 'hi @', 'a@b', 'hi @lena ', '(@a'].map((text) => Talks.typed(text))).toEqual(['le', '', null, null, 'a']);
  });

  it('marks only the people that the server found', () => {
    expect(Talks.parts('@lena. and @nobody', ['lena'])).toEqual([
      { text: '@lena', person: true },
      { text: '.', person: false },
      { text: ' and ', person: false },
      { text: '@nobody', person: false },
    ]);
  });
});

describe('AgentComments', () => {
  const open = () => {
    const stub = new FetchStub()
      .on('GET', '/api/v1/me', 200, LEAD)
      .on('GET', '/api/v1/notes', 200, [FIRST, ANSWER, OTHER])
      .on('POST', '/api/v1/notes', 201, ANSWER)
      .on('POST', '/api/v1/notes/1/seen', 204)
      .on('GET', '/api/v1/projects/support/members', 200, PEOPLE);
    stub.install();
    renderRoutes([{ path: '/', element: <AgentComments project="support" team="support" agent="bot" versions={[2, 1]} shown={2} /> }], '/');
    return stub;
  };
  const sent = async (stub: FetchStub, path: string) => {
    const find = () => stub.requests.find((request) => request.method === 'POST' && new URL(request.url).pathname === path);
    await waitFor(() => expect(find()).toBeDefined());
    return find()!;
  };

  it('names a person from the list and answers in the talk', async () => {
    const stub = open();
    expect(await screen.findByText('Row 31.')).toBeInTheDocument();
    expect(screen.queryByText('Another agent.')).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Answer' }));
    await userEvent.type(screen.getByLabelText('Your answer'), 'Look @al');
    expect(await within(await screen.findByRole('listbox')).findAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{Enter}thanks{Control>}{Enter}{/Control}');
    expect(await (await sent(stub, '/api/v1/notes')).json()).toEqual({ target_kind: 'version', target: 'bot@2', body: 'Look @ali thanks', needs_answer: false, answers: 1 });
  });

  it('takes a talk out of the inbox without an answer', async () => {
    const stub = open();
    await userEvent.click(await screen.findByRole('button', { name: 'I have seen it' }));
    await sent(stub, '/api/v1/notes/1/seen');
  });
});
