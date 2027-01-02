import { OwnQuestions } from './OwnQuestions';

describe('questions of an agent', () => {
  it('30 are enough for a usual gate, and the reason says why', () => {
    expect(new OwnQuestions('golden@1', 30, 30, 0.8).warning).toBeNull();
    expect(new OwnQuestions('golden@1', 8, 30, 0.8).warning).toBe('8 of 30 questions. With so few, the gate does not start. Add 22 more.');
    expect(new OwnQuestions('golden@1', 8, 30, 0.8).reason).toContain('10 right answers of 10 prove only that the agent is right 72% of the time. 30 of 30 prove 89%.');
  });

  it('a limit of 90% needs 35: 30 right answers of 30 do not prove it', () => {
    const questions = new OwnQuestions('tickets@1', 30, 35, 0.9);

    expect(questions.warning).toContain('Add 5 more');
    expect(questions.reason).toContain('asks for 90%. 30 right answers of 30 prove only 89%. With 35 it is enough.');
  });

  it('the comparison with the live version needs 73', () => {
    const questions = new OwnQuestions('golden@1', 60, 73, 0.8, false, 0.05);
    expect(questions.reason).toContain('at most 5 points worse than the live one. With fewer than 73 questions');
  });

  it('the answer time needs 59', () => {
    expect(new OwnQuestions('golden@1', 40, 59, 0.7).reason).toContain('come in time. That needs at least 59 questions.');
  });

  it('a code review counts lines', () => {
    expect(new OwnQuestions('code@1', 21, 30, 0.6, true).warning).toContain('21 of 30 lines with an issue.');
  });

  it('a dataset of code needs 59 rows, the others 73', () => {
    expect(OwnQuestions.neededBy(['code', 'security_lines'])).toBe(59);
    expect(OwnQuestions.neededBy(['question', 'label'])).toBe(73);
    expect(OwnQuestions.neededBy(undefined)).toBe(73);
  });
});
