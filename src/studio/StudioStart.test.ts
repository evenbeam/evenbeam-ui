import { StudioStart } from './StudioStart';

it('starts the test board from the agent one time', () => {
  window.localStorage.clear();
  expect(StudioStart.address(null)).toBe('/studio');
  expect(StudioStart.address('refund v2')).toBe('/studio');
  expect(StudioStart.address('support/refund-bot@v3')).toBe('/studio?agent=support/refund-bot&v=3');
  expect(StudioStart.last('support')).toBeNull();
  StudioStart.took('support/refund-bot', 3);
  expect(StudioStart.last('support')).toEqual({ agent: 'support/refund-bot', v: '3' });
  expect(StudioStart.last('triage')).toBeNull();
  expect(StudioStart.address('support/refund-bot@v3')).toBe('/studio');
  expect(StudioStart.address('support/refund-bot@v4')).toBe('/studio?agent=support/refund-bot&v=4');
});
