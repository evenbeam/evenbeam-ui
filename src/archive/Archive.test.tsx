import { expect, test } from 'vitest';
import { demoSettings } from '../demo/DemoSettings';

test('the demo keeps an archived thing until it comes back', () => {
  const url = new URL('http://demo/api/v1/archive');
  const put = (archived: boolean) => demoSettings.answer('PUT', url.pathname, url, { kind: 'prompt', key: '1', archived });
  const before = (demoSettings.answer('GET', url.pathname, url, {}) as unknown[]).length;
  expect(put(true)).toMatchObject({ kind: 'prompt', key: '1' });
  expect(demoSettings.answer('GET', url.pathname, url, {})).toHaveLength(before + 1);
  put(false);
  expect(demoSettings.answer('GET', url.pathname, url, {})).toHaveLength(before);
});
