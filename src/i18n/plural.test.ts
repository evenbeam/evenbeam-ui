import { describe, expect, it } from 'vitest';
import { t } from './index';

describe('one item', () => {
  it.each([
    [t('Dataset {0} v1 saved with {1} rows.', 'x', 1), 'Dataset x v1 saved with 1 row.'],
    [t('Dataset {0} v1 saved with {1} rows.', 'x', 2), 'Dataset x v1 saved with 2 rows.'],
    [t('{0} records were in the list already.', 1), '1 record was in the list already.'],
    [t('{0} people, {1} projects', 1, 0), '1 person, 0 projects'],
    [t('Gate #{0} runs.', 1), 'Gate #1 runs.'],
    [t('v{0} runs on {1}', 1, 'm'), 'v1 runs on m'],
  ])('%s', (text, expected) => expect(text).toBe(expected));
});
