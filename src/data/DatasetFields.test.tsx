import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DatasetFields as Report, FieldRule } from '../api/types';
import { FetchStub, renderRoutes } from '../test/render';
import { DatasetFields } from './DatasetFields';

const RULE: FieldRule = { name: 'question', kind: 'text', use: 'question', required: true, unique: false, max_length: null, values: [], case_sensitive: true, minimum: null, maximum: null };
const LABEL: FieldRule = { ...RULE, name: 'label', kind: 'choice', use: 'answer', values: ['yes', 'no'] };
const REPORT: Report = {
  saved: true,
  rows: 75,
  fields: [
    { rule: RULE, fits: 75, values: [] },
    { rule: LABEL, fits: 73, values: [{ value: 'no', rows: 44 }, { value: 'yes', rows: 29 }, { value: 'maybe', rows: 2 }] },
  ],
  misfits: [{ row: 12, field: 'label', problem: "'maybe' is not in the list" }],
};
const URL_ = '/api/v1/assets/7/fields';

describe('DatasetFields', () => {
  const open = (report = REPORT, canWrite = true) => {
    const stub = new FetchStub().on('GET', URL_, 200, report).on('PUT', URL_, 200, { ...report, saved: true }).on('POST', `${URL_}/try`, 200, report);
    stub.install();
    renderRoutes([{ path: '/', element: <DatasetFields id={7} canWrite={canWrite} /> }], '/');
    return stub;
  };
  const saved = async (stub: FetchStub) => {
    const find = () => stub.requests.find((request) => request.method === 'PUT');
    await waitFor(() => expect(find()).toBeDefined());
    return ((await find()!.json()) as { rules: FieldRule[] }).rules;
  };

  it('shows the rows that do not fit and what a lazy model gets', async () => {
    open();
    expect(await screen.findByText(/'maybe' is not in the list/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Rows that fit label' })).toHaveAttribute('aria-valuenow', '97');
    expect(screen.getByText('A model that always says no gets 59%.')).toBeInTheDocument();
  });

  it('adds a value to the list and keeps the other fields', async () => {
    const stub = open();
    await userEvent.click(await screen.findByRole('button', { name: 'Change label' }));
    const box = within(screen.getByRole('dialog'));
    expect(await box.findByText(/73 of 75 rows fit/)).toBeInTheDocument();
    await userEvent.type(box.getByLabelText('New value'), 'maybe{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(box.getByRole('button', { name: 'Save' }));
    expect(await saved(stub)).toEqual([RULE, { ...LABEL, values: ['yes', 'no', 'maybe'] }]);
  });

  it('does not save a list without values or a name that has a rule', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Add a field' }));
    const box = within(screen.getByRole('dialog'));
    await userEvent.type(box.getByLabelText(/^Name/), 'label');
    expect(box.getByText('This field has a rule already.')).toBeInTheDocument();
    await userEvent.type(box.getByLabelText(/^Name/), '2');
    expect(box.getByRole('button', { name: 'Save' })).toBeEnabled();
    await userEvent.click(box.getByRole('radio', { name: /One of a list/ }));
    expect(box.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('saves the fields that Evenbeam found', async () => {
    const stub = open({ ...REPORT, saved: false });
    await userEvent.click(await screen.findByRole('button', { name: 'Save these fields' }));
    expect(await saved(stub)).toEqual([RULE, LABEL]);
  });

  it('a viewer changes nothing', async () => {
    open(REPORT, false);
    await screen.findByText('question');
    expect(screen.queryByRole('button', { name: /Change|Add|Save/ })).toBeNull();
  });
});
