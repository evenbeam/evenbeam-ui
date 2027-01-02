import { t } from '../i18n';
import { DemoData } from './data';
import { DemoTokens } from './DemoTokens';
import { demoWorkshop } from './DemoWorkshop';
import type { Target } from './GuideTarget';

/** One step of a guide: what to know, and where to click or look. */
export interface GuideStep {
  title: string;
  say: string;
  /** The page to open first; without it the page stays. */
  path?: string;
  /** What the sample data needs before this step. */
  before?: () => void;
  /** Without a target the box stands alone. */
  target?: Target;
  /** The step ends by itself when this is true. */
  until?: () => boolean;
}

export interface Guide {
  key: string;
  title: string;
  /** What the visitor learns, in one line. */
  about: string;
  before: () => void;
  steps: GuideStep[];
}

const STATE: Target = { look: '[role=region][data-state]' };
const agent = (slug: string, version: number, tab = '') => `/agents/${DemoData.PROJECT}/${slug}?v=${version}${tab && `&tab=${tab}`}`;
/** The answers of the newest gate so far. */
const answered = () => demoWorkshop.newest?.answered ?? 0;
const ended = () => !['running', 'paused'].includes(demoWorkshop.newest?.status ?? 'running');

/** The days on which something goes wrong: the visitor plays each one on the pages of the app. */
export const GUIDES: Guide[] = [
  {
    key: 'few',
    title: t('Too few questions'),
    about: t('Why a good score is not always a proof.'),
    before: () => demoWorkshop.calm(),
    steps: [
      { path: '/gates/5', title: t('No verdict'), say: t('15 of 18 answers are right. That looks good, but with 18 questions it can be luck.'), target: STATE },
      { path: agent('ticket-triage', 2), title: t('The next step'), say: t('The page of the version says what is missing. Click it.'), target: { press: t('Add questions') } },
      { title: t('How many are enough?'), say: t('30 questions prove a rate. To compare with the live version, the gate needs 73. Open the reason.'), target: { press: t('Why {0} questions?', 73) } },
      { title: t('Nothing went live by luck'), say: t('Until the questions are there, v1 stays live. You add them from a file, from real conversations or by hand.'), target: { look: `[role=region][aria-label="${t('Questions of this agent')}"]` } },
    ],
  },
  {
    key: 'worse',
    title: t('Worse than the live version'),
    about: t('A cheaper model wants to go live.'),
    before: () => demoWorkshop.calm(),
    steps: [
      { path: agent('refund-bot', 3, 'gates'), title: t('A smaller model'), say: t('Version 3 uses the smallest model. It is fast and free. Is it as good as the live version? Ask the gate.'), target: { press: t('Run gate') } },
      { title: t('The same questions'), say: t('Both versions answer the same questions. Start it.'), target: { press: t('Run gate') } },
      { title: t('The model answers'), say: t('The steps show how far it is. This takes about 20 seconds.'), target: STATE, until: ended },
      { title: t('It fails'), say: t('The gate shows how many answers are right, and that it is worse than the live version.'), target: STATE },
      { title: t('See the wrong answers'), say: t('Each wrong answer stands beside the right one, so you know what to repair.'), target: { look: '[data-part=wrong]' } },
      { path: '/fleet', title: t('The users saw nothing'), say: t('v1 is still live. A version without a PASS does not replace it.') },
    ],
  },
  {
    key: 'tokens',
    title: t('The tokens of the day are used up'),
    about: t('A gate stops in the middle and loses nothing.'),
    before: () => {
      demoWorkshop.calm();
      DemoTokens.leave(6_000);
    },
    steps: [
      { path: agent('refund-bot', 2, 'gates'), title: t('Almost no tokens left'), say: t('You have 6,000 tokens left today. Start a gate.'), target: { press: t('Run gate') } },
      { title: t('It warns you first'), say: t('The window says that the tokens do not reach to the end. Start it anyway.'), target: { press: t('Run gate') } },
      { title: t('It runs until the limit'), say: t('The limit is checked before every question, so it never uses more.'), target: STATE, until: ended },
      { title: t('Stopped, not lost'), say: t('The answers so far are kept. An admin now gives you more tokens, or you wait until tomorrow.'), target: STATE },
      { before: () => DemoTokens.leave(69_000), title: t('Go on with the rest'), say: t('You have tokens again. It asks only the questions that have no answer.'), target: { look: '[data-go=rest]' } },
      { title: t('Start it'), say: t('See how much less it needs now.'), target: { press: t('Start it') } },
      { title: t('The rest of the answers'), say: t('The first answers are there already.'), target: STATE, until: ended },
      { title: t('The verdict'), say: t('One result from two parts. No question was asked two times.'), target: STATE },
    ],
  },
  {
    key: 'pause',
    title: t('Pause a gate'),
    about: t('Give the model to somebody else for a moment.'),
    before: () => {
      demoWorkshop.calm();
      DemoTokens.leave(69_000);
    },
    steps: [
      { path: agent('refund-bot', 2, 'gates'), title: t('Start a gate'), say: t('A gate can take long with a local model. Start one.'), target: { press: t('Run gate') } },
      { title: t('Start it'), say: t('Here you see the questions, the tokens and the time.'), target: { press: t('Run gate') } },
      { title: t('The first answers'), say: t('Wait for a few answers.'), target: STATE, until: () => answered() >= 10 || ended() },
      { title: t('Pause it'), say: t('Somebody needs the model now.'), target: { press: t('Pause') } },
      { title: t('The model is free'), say: t('The answers so far are kept, and the gate asks nothing.'), target: STATE },
      { title: t('Resume it'), say: t('The same gate goes on from here.'), target: { press: t('Resume') } },
      { title: t('The rest of the answers'), say: t('It asks only the questions that have no answer.'), target: STATE, until: ended },
      { title: t('The verdict'), say: t('The pause changed nothing in the result.'), target: STATE },
    ],
  },
];
