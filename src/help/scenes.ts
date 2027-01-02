import { t } from '../i18n';
import { Scene, type Node, type ScenePiece } from './Scene';

const ASK: Node = [t('Question'), 'blue'];
const SEARCH: Node = [t('Search'), 'amber'];
const RULE: Node = [t('Rule'), 'amber'];
const ANSWER: Node = [t('Answer'), 'violet'];
const DAY3 = t('Day 3, 20 calls?');
const YES = t('yes');
const NO = t('no');

/** One scene for each step of an example, in the order of the steps. */
export const STEP_SCENES: Record<string, ScenePiece[][]> = {
  'ex-first': [
    Scene.form([[t('Name'), 'Refunds'], [t('Address'), 'refunds'], [t('Team'), t('Only me')]], t('New project')),
    Scene.form([[t('Name'), 'refund-bot'], [t('What does it do?'), t('Chat')]], t('Create and open Studio')),
    Scene.write('Policy: full refund', 'on day 1 to day 14 ...', '{question}', 'Answer yes or no.'),
    Scene.ask(DAY3, YES, true, '0.4 s'),
    Scene.press(t('Save as a version'), 'v1'),
    Scene.rows('.jsonl', [[t('Day 3'), YES], [t('Day 20'), NO], [t('Day 14'), YES], ['+ 72', '']]),
    Scene.gate('PASS', 2),
    Scene.stages('v1', 0, 2),
    Scene.flow([[t('Your app'), 'blue'], ['refund-bot', 'violet']], [DAY3, `${YES} · v1`]),
  ],
  'ex-fix': [
    Scene.write('Always answer yes.', '{question}'),
    Scene.gate('FAIL', 19),
    Scene.rows('v2', [[t('Day 20?'), YES, false], [t('700 calls?'), YES, false], [t('Day 30?'), YES, false]]),
    Scene.bars([['v1', 0.9, true, '95%'], ['v2', 0.5, false, '51%'], ['v3', 0.94, true, '97%']], 0.7),
    Scene.versions(['v1', 'v2', 'v3'], 0, 2),
  ],
  'ex-search': [
    Scene.pieces(t('Day 20?'), 1),
    Scene.form([[t('Name'), 'policy-bot'], [t('What does it do?'), t('Documents')]], t('Create and open Studio')),
    Scene.flow([ASK, SEARCH, ANSWER]),
    Scene.write('Policy:', '{search}', 'Question: {question}', 'Answer yes or no.'),
    Scene.flow([ASK, SEARCH, ANSWER], [t('Day 20?'), t('After day 14'), NO]),
    Scene.gate('PASS', 3),
    Scene.flow([ASK, SEARCH, ANSWER], [t('Day 20?'), t('wrong piece'), YES], 1),
  ],
  'ex-steps': [
    Scene.flow([ASK, SEARCH, RULE, ANSWER]),
    Scene.write('Rule: {rule}', 'Question: {question}', 'Answer yes or no.'),
    Scene.flow([ASK, SEARCH, RULE, ANSWER], [t('Day 20?'), t('After day 14'), t('no refund'), NO]),
    Scene.bars([['v1', 0.86, true, '91%'], ['v2', 0.93, true, '96%']], 0.7),
  ],
  'ex-real': [
    Scene.write('{"input": "Day 3?",', ' "output": "yes"}', '{"input": "700 calls?",', ' "output": "yes"}'),
    Scene.press(t('From production'), t('New import')),
    Scene.flow([['input', 'blue'], [t('question'), 'violet']], ['output', 'label']),
    Scene.rows(t('1 of 3'), [[t('Day 3'), '✓'], [t('700 calls?'), NO, false], [t('Day 14?'), '✓']]),
    Scene.versions(['@1', '@2'], 1, 0),
  ],
  'ex-model': [
    Scene.bars([['model A', 0.9, true, '2.1 s'], ['model B', 0.35, true, '0.8 s'], ['model C', 0.5, true, '1.2 s']]),
    Scene.press(t('Settings'), t('Change')),
    Scene.press(t('Copy and run the gate')),
    Scene.versions(['v1', 'v2'], 1, 0),
  ],
  'ex-judge': [
    Scene.gate('PASS', 3),
    Scene.press(t('Settings'), t('Choose a judge')),
    Scene.write(t('Is the answer polite'), t('and does it help?')),
    Scene.judge(t('You'), t('Judge')),
    Scene.bars([[t('Accuracy'), 0.94, true, '95%'], [t('Judge'), 0.88, true, '90%']], 0.7),
  ],
  'ex-team': [
    Scene.form([[t('Name'), 'Support'], [t('Lead'), 'lena']], t('New team')),
    Scene.talk(['L', t('Join the team with this link')], ['C', t('I choose my own password'), true]),
    Scene.stages('v2', 0, 1, t('The lead decides')),
    Scene.talk(['L', t('@can is day 14 included?')], ['C', t('Yes, it is in the prompt'), true]),
    Scene.stages('v2', 1, 2, 'lena'),
  ],
  'ex-ci': [
    Scene.form([[t('Project'), 'refunds'], [t('Role'), t('engineer')]], t('Create key')),
    Scene.write('model: llama3.2:3b', 'prompt:', '  template: |', '    {question}'),
    Scene.flow([['git push', 'blue'], ['gate', 'amber'], ['merge', 'violet']], ['v5', 'PASS', '✓']),
    Scene.match('v5', 'v5', true),
  ],
  'ag-outside': [
    Scene.flow([['Evenbeam', 'blue'], [t('Your app'), 'violet']], ['POST /chat', NO]),
    Scene.form([[t('Name'), 'my-agent'], [t('API address'), 'http://my-agent/v1']], t('Add a provider')),
    Scene.write('{question}'),
    Scene.versions(['2027-01', '2027-02'], 1, 0),
  ],
  'op-start': [
    Scene.form([[t('Password'), '••••••••••'], [t('Code'), '482 913']], t('Save')),
    Scene.way(false, 'Groq'),
    Scene.talk(['A', t('Join the team with this link')], ['L', t('I choose my own password'), true]),
    Scene.meter(t('Tokens today'), 10, 6),
    Scene.done(t('02:00 the check starts'), t('Nothing changed: no run'), t('New model: gate runs')),
    Scene.flow([['Evenbeam', 'blue'], [t('Backup'), 'amber'], [t('Restore'), 'violet']], ['', '', '✓']),
  ],
  'why-fail': [
    Scene.bars([[t('Accuracy'), 0.55, false, '61%'], [t('Same answer'), 0.95, true, '97%'], [t('Speed'), 0.9, true, '1.2 s']], 0.7),
    Scene.rows(t('wrong'), [[t('Day 14?'), NO, false], [t('Day 14?'), NO, false], [t('Day 14?'), NO, false]]),
    Scene.match(t('Yes, sure!'), YES, false),
    Scene.bars([['14B', 0.95, false, '12 s'], ['3B', 0.3, true, '2 s']], 0.75),
    Scene.bars([[t('live'), 0.93, true, '95%'], ['v4', 0.78, false, '83%']], 0.88),
    Scene.gate('PASS', 2),
  ],
};

/** The large scene at the top of a topic that has no steps and no example to try. */
export const TOPIC_SCENES: Record<string, ScenePiece[]> = {
  'ag-what': Scene.flow([ASK, SEARCH, ANSWER], [t('Day 20?'), t('After day 14'), NO]),
  'ag-boards': Scene.flow([[t('Questions'), 'blue'], [t('Agent'), 'amber'], [t('Check'), 'violet'], [t('Verdict'), 'violet']], ['75', NO, '✓', 'PASS']),
  'ag-broke': Scene.flow([ASK, SEARCH, ANSWER], [t('Day 20?'), t('wrong piece'), YES], 1),
  'data-kinds': Scene.rows('.jsonl', [[t('Day 3'), YES], [t('Day 20'), NO], [t('Day 14'), YES], ['+ 72', '']]),
  'data-many': Scene.bars([['5 / 5', 0.57, false, '≥ 57%'], ['30 / 30', 0.89, true, '≥ 89%'], ['73 / 73', 0.95, true, '≥ 95%']], 0.7),
  'data-versions': Scene.versions(['@1', '@2', '@3'], 2, 1),
  'data-docs': Scene.pieces(t('Day 20?'), 2, true),
  'op-providers': Scene.way(true, 'Groq'),
  'op-tokens': Scene.meter(t('Tokens today'), 12, 4),
  'op-messages': Scene.talk(['E', t('refund-bot v3 waits for you')], ['L', t('I look at it now'), true]),
  'op-safe': Scene.way(false, 'Internet'),
  'op-archive': Scene.flow([[t('Dataset'), 'blue'], [t('Archive'), 'amber'], [t('deleted'), 'violet']], [t('today'), t('30 days'), '']),
  'no-start': Scene.match('{soru}', 'question', false),
  'no-verdict': Scene.gate('NOT ENOUGH DATA', 3, 18),
  'no-model': Scene.way(false, 'Groq'),
  'no-button': Scene.stages('v2', 0, 1, t('The lead decides')),
  model: Scene.bars([[t('live'), 0.9, true, '2.1 s'], [t('new'), 0.4, true, '0.9 s']]),
  back: Scene.versions(['v1', 'v2', 'v3'], 1, 2),
  night: Scene.done(t('02:00 the check starts'), t('Nothing changed: no run'), t('New model: gate runs')),
  limits: Scene.bars([['v1', 0.62, false, '62%'], ['v2', 0.9, true, '90%']], 0.7),
  first: Scene.stages('v1', 0, 2),
  roles: Scene.stages('v2', 1, 2, t('The lead decides')),
  ci: Scene.flow([['git push', 'blue'], ['gate', 'amber'], ['merge', 'violet']], ['v5', 'PASS', '✓']),
  labs: Scene.pieces(t('Day 20?'), 2, true),
};
