import { DataPath } from './DataPath';

describe('DataPath', () => {
  it.each([
    ['/datasets?tab=dataset&id=4&v=2', '/datasets/4?v=2'],
    ['/datasets?tab=corpus', '/documents'],
    ['/datasets?tab=corpus&id=7', '/documents/7'],
    ['/datasets?tab=imports&import=3', '/imports/3'],
    ['/datasets?tab=imports', '/imports'],
    ['/datasets?for=shop/bot', '/datasets/new?for=shop/bot'],
    ['/prompts?id=5', '/prompts/5'],
    ['/datasets', null],
  ])('sends %s to %s', (from, to) => {
    const url = new URL(from, 'http://app');
    expect(DataPath.moved(url.pathname, url.searchParams)).toBe(to);
  });
});
