import { describe, expect, it } from 'vitest';
import { TR } from '../i18n/tr';
import { ApiError } from './errors';
import { ServerText } from './serverText';

describe('ServerText', () => {
  it.each([
    ["'dnt-can' may not agent.update in project 'billing'", 'Your role in the project billing does not allow this. Ask a lead of the project.'],
    ["'dnt-can' may not platform.admin", 'Only an admin can do this.'],
    ['somebody saved version 4 while you worked on version 3. Look at it, then save again', 'Somebody saved version 4 while you worked on version 3. Look at it, then save again.'],
    ['a sentence that nobody knows', 'a sentence that nobody knows'],
  ])('%s', (server, person) => {
    expect(ServerText.say(server)).toBe(person);
  });

  it('is in each error of the API', () => {
    expect(new ApiError(403, { error: { message: "'x' may not lab.use" } }).message).toBe('Only an admin can do this.');
  });

  it('has each of its texts in Turkish', () => {
    expect(ServerText.texts.filter((text) => !(text in TR))).toEqual([]);
  });
});
