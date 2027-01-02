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

  it('says why no question got an answer, without the technical part', () => {
    const lab = 'LabCallError: review lab /review: HTTP 502: {"detail":"The model answer is not a review in the expected JSON shape: Invalid JSON"}';
    expect(ServerText.say(`all 60 requests failed. First: ${lab}`)).toBe(
      'None of the 60 questions got an answer. The first one: The model did not answer in the form of a code review. Try another model.',
    );
    expect(ServerText.say('all 3 requests failed. First: the model did not answer in time. Try a smaller model')).toBe(
      'None of the 3 questions got an answer. The first one: The model did not answer in time. Try a smaller model.',
    );
  });

  it('has each of its texts in Turkish', () => {
    expect(ServerText.texts.filter((text) => !(text in TR))).toEqual([]);
  });
});
