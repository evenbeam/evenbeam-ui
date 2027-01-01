import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderRoutes } from '../../test/render';
import { SelectField } from '.';

function Field({ count, search }: { count: number; search?: boolean }) {
  const [value, setValue] = useState('set-1');
  return (
    <>
      <SelectField label="Dataset" search={search} value={value} onChange={(event) => setValue(event.target.value)}>
        <optgroup label="Used">
          <option value="set-1" data-line="40 rows">
            set-1
          </option>
        </optgroup>
        <optgroup label="Free">
          {Array.from({ length: count - 1 }, (_, index) => (
            <option key={index} value={`set-${index + 2}`} data-line={`${index + 2} rows of returns`}>
              set-{index + 2}
            </option>
          ))}
        </optgroup>
      </SelectField>
      <p>chosen {value}</p>
    </>
  );
}

const show = (count: number, search?: boolean) => renderRoutes([{ path: '/', element: <Field count={count} search={search} /> }], '/');

describe('a select field', () => {
  it('opens a long list in a window with a search and groups', async () => {
    show(1000);
    await userEvent.click(await screen.findByLabelText('Dataset'));
    const window = screen.getByRole('dialog', { name: 'Dataset' });
    expect(within(window).getByRole('button', { name: /Free 999/ })).toBeInTheDocument();
    // One page of cards, not a thousand.
    expect(within(window).getByText('1 to 24 of 1000')).toBeInTheDocument();
    await userEvent.type(within(window).getByLabelText('Search'), 'returns 777');
    await userEvent.click(within(window).getByRole('button', { name: /set-777/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('chosen set-777')).toBeInTheDocument();
  });

  it('takes the only result with Enter, and Escape changes nothing', async () => {
    show(20);
    await userEvent.click(await screen.findByLabelText('Dataset'));
    await userEvent.type(screen.getByLabelText('Search'), 'set-19{Enter}');
    expect(screen.getByText('chosen set-19')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Dataset'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('chosen set-19')).toBeInTheDocument();
  });

  it('keeps the native list when it is short, unless the list grows with the work', async () => {
    const { unmount } = show(3);
    await userEvent.click(await screen.findByLabelText('Dataset'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();
    show(3, true);
    await userEvent.click(await screen.findByLabelText('Dataset'));
    expect(screen.getByRole('dialog', { name: 'Dataset' })).toBeInTheDocument();
  });
});
