import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { Stage, Version } from '../api/types';
import { VersionList } from './VersionList';
import { VersionPicker } from './VersionPicker';

vi.mock('./ModelPlace', () => ({ ModelPlace: () => null, useModelPlace: () => null }));

const version = (number: number, stage: Stage = 'dev'): Version =>
  ({ number, stage, label: '', created_at: '2026-12-31T10:00:00Z', created_by: 'hope', content_hash: 'abcdef12', last_gate: 'PASS', spec: { model: 'llama', prompt: { name: 'answer', version: String(number), template: '' } } }) as unknown as Version;
const many = Array.from({ length: 100 }, (_, index) => version(100 - index, 100 - index === 7 ? 'production' : 'dev'));

it('names the live version and keeps it in the row of choices', () => {
  render(<VersionPicker versions={many} selected={3} onChoose={() => {}} />);
  const choices = screen.getAllByRole('radio');
  expect(choices.map((choice) => choice.textContent)).toEqual(['v100PASS', 'v99PASS', 'v7productionPASS', 'v3PASS']);
});

it('shows the live version first and the others in pages', async () => {
  render(<VersionList versions={many} selected={100} onChoose={() => {}} />);
  expect(within(screen.getByRole('list', { name: 'Versions in use' })).getAllByRole('button')).toHaveLength(1);
  const rows = () => within(screen.getByRole('list', { name: 'Versions' })).queryAllByRole('button');
  expect(rows()).toHaveLength(10);
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(rows()[0]).toHaveTextContent('v90');
  await userEvent.type(screen.getByRole('searchbox'), 'v42');
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toHaveTextContent('v42');
});

it('lists a few versions without search and pages', () => {
  render(<VersionList versions={many.slice(0, 3)} selected={100} onChoose={() => {}} />);
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  expect(screen.getAllByRole('button')).toHaveLength(3);
});
