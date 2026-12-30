import { describe, expect, it } from 'vitest';
import { PageOfProject } from './pageOfProject';

describe('PageOfProject', () => {
  it.each([
    ['/agents/support/triage', '/agents'],
    ['/agents/support/triage/model', '/agents'],
    ['/gates/12', '/gates'],
    ['/runs/abc', '/runs'],
    ['/agents', null],
    ['/labs/prompt', null],
    ['/studio', null],
    ['/', null],
  ])('%s -> %s', (page, list) => {
    expect(PageOfProject.listFor(page)).toBe(list);
  });
});
