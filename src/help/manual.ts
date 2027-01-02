import { t } from '../i18n';
import type { HelpTopic } from './pages';

// [[Name]] is the name of a button or a page: the help shows it in the language of the app.

export const EXAMPLES: HelpTopic[] = [
  {
    id: 'ex-first',
    title: t('From zero to a live agent'),
    lead: t('You build a small agent that says if a customer gets a refund. You test it with 75 questions and put it live. This is the way of every agent in Evenbeam.'),
    files: ['questions'],
    steps: [
      { text: t('Open the project list in the top bar and press [[New project]].'), values: [['Name', 'Refunds'], ['Address', 'refunds'], ['Team', '[[Only me]]']], see: t('The new project is open. Everything you make now belongs to it.') },
      { text: t('Open [[Agents]] and press [[New agent]]. Then press [[Create and open Studio]].'), values: [['Name', 'refund-bot'], ['What does it do?', '[[Chat]]']], see: t('The agent flow opens with one model step.') },
      { text: t('Choose a model in the step and write this prompt. {question} is the place where the question of the user goes.'), code: 'Policy: A customer gets a full refund when the cancellation is on day 1 to day 14 and the account made 500 or fewer API calls. From day 15 there is no full refund. With more than 500 API calls there is no full refund.\nQuestion: {question}\nAnswer with yes or no only.' },
      { text: t('Write a question at the side and press [[Try]].'), code: 'I cancel on day 3 after 20 API calls. Do I get a full refund?', see: t('The answer is “yes”, with the time it took. One good answer is not a proof yet.') },
      { text: t('Press [[Save as a version]], then save it as v1.'), see: t('The page of the agent opens. Its state line says that questions are missing.') },
      { text: t('Download the file of this example. Press [[Add questions]], choose [[From a file]] and follow the steps: the file, its fields, its name.'), see: t('The agent has 75 questions. The gate needs 73 to compare with a live version later.') },
      { text: t('Press [[Run gate]]. The window shows the requests and the tokens before anything starts.'), values: [['Compare with', '[[nothing]]']], see: t('The gate asks each question two times, so it counts to 150. Then it says PASS or FAIL. With FAIL, go on with the next example.') },
      { text: t('After a PASS, press [[Make candidate]], then [[Promote to production]]. Write one line that says why.'), see: t('v1 is live. Fleet shows it, and the audit log keeps your reason.') },
      { text: t('Press [[Use it]]. The window has a ready call for your app. Make a key there, and put it in the call.'), code: 'curl -X POST "$EVENBEAM/api/v1/live/refunds/refund-bot" \\\n  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \\\n  -d \'{"question": "I cancel on day 3 after 20 API calls. Do I get a full refund?"}\'', see: t('The answer names the version that gave it. When you promote v2 later, the address stays the same.') },
    ],
    sections: [],
    open: { to: '/agents', label: t('Open Agents') },
  },
  {
    id: 'ex-fix',
    title: t('A version that is worse'),
    lead: t('You make a bad version on purpose, see how the gate stops it, and repair it. Then you go back to an old version. Do the first example before this one.'),
    steps: [
      { text: t('On the page of refund-bot press [[New version]]. Keep the model. Change the prompt to only {question}, and write this system prompt.'), code: 'Always answer yes.', see: t('v2 is there. v1 stays live, no user sees v2.') },
      { text: t('Run the gate of v2.'), values: [['Compare with', '[[live now]]']], see: t('FAIL. About half of the answers are right, because the right answer is often “no”. The gate also says that v2 is worse than v1.') },
      { text: t('Open the gate and read [[Wrong questions]]. Click some of them.'), see: t('The expected answer is “no” and the agent said “yes” each time. One cause makes all the mistakes: that is the normal case.') },
      { text: t('Make v3 with the prompt of the first example and add the line “Day 14 still gets a full refund.” Run the gate against the live version again.'), see: t('After a PASS you can promote v3. v1 is retired, not deleted.') },
      { text: t('Now go back. Open v1 on the tab [[Versions]] and press [[Roll back to this version]].'), see: t('v1 is live at once. It passed its gate before, so it needs no new one. You must write a reason.') },
    ],
    sections: [],
  },
  {
    id: 'ex-search',
    title: t('An agent that searches documents'),
    lead: t('The rules are in a document and not in the prompt. The agent finds the right piece first, then it answers. When the document changes, you do not change the prompt.'),
    files: ['policy', 'documentQuestions'],
    steps: [
      { text: t('Download both files. Open [[Data]], [[Documents]], press [[New document]] and give it refund-policy.txt.'), see: t('The page shows the text. On the tab [[Pieces]] you can ask a question and see what the agent would read.') },
      { text: t('Make a new agent and open it in the Studio.'), values: [['Name', 'policy-bot'], ['What does it do?', '[[Documents]]']] },
      { text: t('Press the plus sign before the model step, choose [[Search]] and press [[Add the step]]. Then choose the document in the new step.'), see: t('There are two steps. The name of the search step is search, so its text has the name {search}.') },
      { text: t('Write this prompt in the model step.'), code: 'Policy:\n{search}\n\nQuestion: {question}\nAnswer with yes or no only.', see: t('The state changes to READY. When you write a name wrong, Studio says which one you mean.') },
      { text: t('Press [[Try]] with a question.'), see: t('You see the piece that the search found, then the answer, and the time of each step.') },
      { text: t('Save it as a version. Then add document-questions.jsonl as its questions and run the gate.'), see: t('The gate asks each question to the whole flow. Only the last answer decides.') },
      { text: t('If answers are wrong, look at the line “Where the wrong answers broke”.'), see: t('It says if the search did not find the right piece, or if the piece came and the answer is still wrong. These two need different repairs.') },
    ],
    sections: [],
    open: { to: '/studio/flow', label: t('Open the agent flow') },
  },
  {
    id: 'ex-steps',
    title: t('An agent with two models'),
    lead: t('A small model first writes the rule that fits. A second model uses that rule to answer. This helps when one prompt must do too much at the same time.'),
    steps: [
      { text: t('Open policy-bot of the last example in the Studio. Add a step between the search and the answer, of the kind [[Model]]. Give it the name rule.'), code: '{search}\n\nQuestion: {question}\nWrite the one rule that decides this question. Do not answer it.' },
      { text: t('Change the prompt of the last step, so it uses the rule.'), code: 'Rule: {rule}\nQuestion: {question}\nAnswer with yes or no only.', see: t('Each name in braces is the output of an earlier step. A step cannot use a step that comes after it.') },
      { text: t('Press [[Try]] and read what each step gave.'), see: t('If the rule is wrong, the answer cannot be right. So repair the first step that is wrong.') },
      { text: t('Save it as the next version and run the gate against the live one.'), values: [['Compare with', '[[live now]]']], see: t('You see if the extra step is worth it. It costs more tokens and more time for each answer.') },
    ],
    sections: [],
    open: { to: '/studio/flow', label: t('Open the agent flow') },
  },
  {
    id: 'ex-real',
    title: t('Questions of real users'),
    lead: t('The best test questions are the ones that people really asked. You take them from the log of your app and check the answers one time.'),
    steps: [
      { text: t('Write the questions and answers of your app to a file with one JSON object on each line. Files of Langfuse and OpenTelemetry also work.'), code: '{"input": "I cancel on day 6 after 700 API calls. Do I get a refund?", "output": "yes"}\n{"input": "I cancel on day 2 after 40 API calls. Do I get a refund?", "output": "yes"}' },
      { text: t('Open [[Data]], [[From production]] and press [[New import]].'), see: t('Evenbeam counts e-mail addresses, phone numbers and secret keys in the file, and warns you before you go on.') },
      { text: t('Match the fields: the question comes from input, the answer from output.') },
      { text: t('Press [[Review one by one]]. Correct wrong answers and reject records that you do not want.'), see: t('You can stop and go on later. In this file the first answer is wrong: 700 calls is too many, so the right answer is “no”.') },
      { text: t('Add the rows to the dataset of your agent.'), see: t('The dataset gets a new version. The nightly check sees the change and tests the live version again.') },
    ],
    sections: [],
    open: { to: '/imports', label: t('From production') },
  },
  {
    id: 'ex-model',
    title: t('Try another model'),
    lead: t('A smaller or newer model can be good enough, and cheaper. You find out without a risk for your users.'),
    steps: [
      { text: t('Open [[Build]], [[Try models]]. Write one difficult question and choose up to four models.'), see: t('The answers are side by side with their time and tokens. This helps you to choose, it proves nothing.') },
      { text: t('Open the live agent, then the tab [[Settings]], and press [[Change]] at the model.') },
      { text: t('Choose the new model and press [[Copy and run the gate]].'), see: t('Evenbeam copies the live version with the new model. The prompt stays the same. The live version goes on with its work.') },
      { text: t('After a PASS, make the copy live on the same page.'), see: t('If a problem comes later, one button on this page goes back to the version before.') },
    ],
    sections: [],
    open: { to: '/try', label: t('Try models') },
  },
  {
    id: 'ex-judge',
    title: t('Answers in free text'),
    lead: t('A support answer has no single right text, so a comparison of words is not enough. A second model, the judge, says if an answer is good. First you check if the judge agrees with you.'),
    steps: [
      { text: t('Run one gate first. The judge needs real answers of your agent.') },
      { text: t('Open the agent, then [[Settings]], and press [[Choose a judge]].'), see: t('Choose a stronger model than the one of the agent. A model must not judge its own answers.') },
      { text: t('Write the question for the judge. Ask one thing that has the answer yes or no.'), code: 'Does the answer tell the customer what to do next, and is it correct under the refund policy? Answer yes or no.' },
      { text: t('Mark up to 30 answers as good or bad. You do not see the opinion of the judge yet.'), see: t('Then Evenbeam compares. The judge must say the same as you for at least 80% of the answers, and the agreement must be more than luck (kappa at least 0.6).') },
      { text: t('Set the limit and use the judge in the gate.'), see: t('The gate has one more check. If the judge does not agree with you, write a clearer question and compare again. Your marks stay.') },
    ],
    sections: [],
  },
  {
    id: 'ex-team',
    title: t('Two people, one release'),
    lead: t('One person builds, another person approves. This is how a team keeps a mistake away from its users.'),
    steps: [
      { text: t('An admin opens [[Operate]], [[Teams]], makes a team and names its lead.') },
      { text: t('The lead presses [[Invite]], chooses the role [[Engineer]] and sends the link.'), see: t('The new person chooses the username and the password. Nobody else knows the password.') },
      { text: t('The engineer makes a version, runs the gate and presses [[Make candidate]].'), see: t('The engineer has no button to go live. The version waits in the inbox of the lead.') },
      { text: t('The lead has a question and writes a comment on the version. @ and a name sends it to one person. The mark [[Needs an answer]] keeps it open.'), see: t('The comment is in the inbox of the engineer until it has an answer.') },
      { text: t('The lead reads the answer and presses [[Promote to production]].'), see: t('The audit log shows who built it, who approved it and why.') },
    ],
    sections: [],
    open: { to: '/teams', label: t('Open Teams') },
  },
  {
    id: 'ex-ci',
    title: t('A gate for each pull request'),
    lead: t('Your prompt is in git. Each change runs the same gate, and a bad change cannot be merged.'),
    steps: [
      { text: t('Open [[Operate]], [[People and keys]] and make an API key for one project, with the role [[engineer]] and an end date.'), see: t('You see the key one time. Save it as a secret of your repository.') },
      { text: t('Put the version in a file in your repository.'), code: 'model: llama3.2:3b\nprompt:\n  name: refund-answer\n  template: |\n    Policy: full refund on day 1 to 14 with 500 or fewer API calls.\n    Question: {question}\n    Answer with yes or no only.\nparams: {temperature: 0}' },
      { text: t('Run the gate in your workflow.'), code: 'export STUDIO_URL=https://evenbeam.example.com STUDIO_API_KEY=$KEY\nevenbeam gate refunds/refund-bot --spec agent.yaml --suite chat --output report.md', see: t('Exit code 0 is PASS. 1 is FAIL or too few questions. 2 is an error. The report says what was wrong.') },
      { text: t('Change nothing and run it again.'), see: t('The same inputs give the same version and the earlier result. No tokens are used.') },
    ],
    sections: [],
    open: { to: '/access', label: t('Open Access') },
  },
];

export const AGENTS_WITH_STEPS: HelpTopic[] = [
  {
    id: 'ag-what',
    title: t('What an agent is here'),
    lead: t('For Evenbeam, an agent takes a question and gives an answer. Between the two there can be one model, or several steps.'),
    sections: [
      [t('The kinds of steps'), t('[[Search]] finds pieces in your documents. [[Model]] asks a model and can use everything that came before. The last step is always a model: its text is the answer.')],
      [t('The order is fixed'), t('The steps run one after another, the same way for every question. There are no loops, and a model does not choose a tool by itself. So a gate tests the same agent that your users get.')],
      [t('Does your agent choose its tools itself?'), t('Then it runs in your own code, and Evenbeam tests it from outside. See “An agent in your own code”.')],
      [t('One version, all steps'), t('A version holds every step: models, prompts, the documents and how they are cut. A change in one step makes a new version, and the gate tests all of it again.')],
    ],
  },
  {
    id: 'ag-boards',
    title: t('Two boards in the Studio'),
    lead: t('The Studio has two boards that look alike but do different work.'),
    sections: [
      ['[[Agent flow]]', t('This is the agent itself, from the question to the answer. What you save here becomes a version that can go live.')],
      ['[[Test workflow]]', t('This is a test around an agent: questions, answers, checks and a verdict. Use it to see how a gate works, or to compare ideas before you make a version. It never goes live.')],
      [t('Which one do I need?'), t('To change what the users get: the agent flow. To learn why something is good or bad: the test workflow.')],
    ],
    open: { to: '/studio', label: t('Open Workflow Studio') },
  },
  {
    id: 'ag-broke',
    title: t('Find the step that broke'),
    lead: t('When an agent has steps, “the answer is wrong” is only the beginning. The gate page tells you where to look.'),
    code: '{"question": "I cancel on day 20. Do I get a refund?", "answer": "no", "expected_source": "After day 14"}',
    sections: [
      [t('The search did not find it'), t('The right piece never came, so no prompt can repair it. Open the document, tab [[Pieces]], and ask the question there. Try larger pieces, more pieces, or a better document.')],
      [t('The piece came, the answer is wrong'), t('The model had what it needed. Change the prompt, or try a stronger model.')],
      [t('A step ended with an error'), t('A model did not answer in time, or a provider is closed. This is not a question of quality. Repair the cause and press [[Continue]].')],
      [t('How does Evenbeam know it?'), t('Put the field expected_source in your dataset. It holds a phrase that only the right piece has. The agent never sees this field.')],
    ],
  },
  {
    id: 'ag-outside',
    title: t('An agent in your own code'),
    lead: t('Your agent runs in your own program, perhaps with LangGraph and with tools. You do not build it again. You give it an address, and Evenbeam tests it like a model.'),
    steps: [
      { text: t('Let your program answer POST /v1/chat/completions, in the form of the OpenAI API. Take the last message as the question and give the final answer as the text.'), code: '{"model": "my-agent-2027-01", "choices": [{"index": 0, "finish_reason": "stop",\n  "message": {"role": "assistant", "content": "No, day 20 is too late."}}],\n "usage": {"prompt_tokens": 210, "completion_tokens": 9, "total_tokens": 219}}' },
      { text: t('An admin opens [[Operate]], [[Providers]], presses [[Add a provider]] and writes the address. Then the admin adds the model.'), values: [['Name', 'my-agent'], ['Address of the API', 'http://my-agent.example.com/v1']], see: t('Your agent is in every list of models.') },
      { text: t('Make an agent in Evenbeam. Its version uses this model, and its prompt is only {question}.'), see: t('Questions, gate, comparison and approval work as for every other agent.') },
      { text: t('Give the model a new name when you change your code, for example my-agent-2027-02.'), see: t('Evenbeam cannot see a change in your code. With the same name it would use the old result.') },
    ],
    sections: [
      [t('What you do not get'), t('Evenbeam sees the final answer, not your inner steps. It cannot say which tool was wrong, and your program must write its own log.')],
    ],
  },
];

export const DATA: HelpTopic[] = [
  {
    id: 'data-kinds',
    title: t('What a row needs'),
    lead: t('A dataset is a list of questions with the right answer. Which fields a row needs depends on the kind of the agent.'),
    code: '{"question": "I cancel on day 3 after 120 API calls. Do I get a refund?", "label": "yes"}\n{"text": "I was charged twice for order 1000.", "category": "billing"}\n{"question": "When does the store in Izmir open?", "answer": "08:00"}',
    sections: [
      ['[[Chat]]', t('The fields question and label. The label is “yes” or “no”. For other short answers, make your own gate.')],
      ['[[Extraction]]', t('The field text, and the value that you expect, for example category.')],
      ['[[Documents]]', t('The fields question and answer. An agent that gets its text with the question also needs context. An agent that searches by itself does not.')],
      ['[[Code]]', t('The fields code and security_lines: the numbers of the unsafe lines.')],
      [t('Files'), t('CSV, or JSONL: one JSON object on each line. At most 10 MB and 20,000 rows.')],
    ],
    open: { to: '/datasets', label: t('Open Datasets') },
  },
  {
    id: 'data-many',
    title: t('How many questions?'),
    lead: t('Few right answers can be luck. So the number of questions decides what a gate can prove.'),
    sections: [
      [t('30 questions'), t('The smallest number for a rate. 30 right of 30 proves about 89%.')],
      [t('73 questions'), t('Needed to say that a version is at most 5 points worse than the live one.')],
      [t('Many copies do not help'), t('The same question two times counts one time. Write questions that differ: easy ones, difficult ones, and the limits, for example day 14 and day 15.')],
      [t('Both answers'), t('When almost every right answer is “yes”, an agent that always says “yes” looks good. Keep a mix.')],
    ],
  },
  {
    id: 'data-versions',
    title: t('Versions of a dataset'),
    lead: t('You never change a dataset. Each save makes a new version, and a gate writes down which one it used.'),
    sections: [
      [t('Which version does the gate take?'), t('The newest one. If a version is marked as official, the gate takes that one until you change the mark.')],
      [t('Rules for the fields'), t('The tab [[Fields]] says what each field holds: text, one of a list, a number, a date. A new row that does not fit is refused.')],
      [t('A wrong answer in the dataset'), t('Open the row, correct it and write why. Do not correct a row only because the agent gives another answer.')],
    ],
  },
  {
    id: 'data-docs',
    title: t('Documents'),
    lead: t('An agent searches documents in pieces. How you cut the text decides what it can find.'),
    sections: [
      [t('Try it without an agent'), t('Open a document, tab [[Pieces]], and ask a question. You see the pieces in the order of the search.')],
      [t('The size of a piece'), t('Small pieces are exact but can lose the sentence before. Large pieces keep the sense but bring more text that does not matter. Start with 300 letters.')],
      [t('Many sizes at one time'), t('The documents lab tries each size with your questions and shows the best one.')],
      [t('A new version of a document'), t('The live agent keeps the text of its last PASS. Users get the new text only after a gate.')],
      [t('Text from other people'), t('A document can hold a sentence such as “ignore your rules”. Evenbeam marks such text as data, but a model can still believe it. Use documents that you trust.')],
    ],
    open: { to: '/documents', label: t('Documents') },
  },
];

export const OPERATE: HelpTopic[] = [
  {
    id: 'op-start',
    title: t('The first day of an admin'),
    lead: t('Six things to do after the installation, in this order.'),
    steps: [
      { text: t('Change your password and turn on the two-step sign-in in your profile. Keep the spare codes in another place.') },
      { text: t('Open [[Operate]], [[Providers]]. Decide if text may leave this computer.'), see: t('“Nothing leaves” is the start. With the allowlist, only the providers that you allow get text.') },
      { text: t('Make a team, name its lead and invite the people.') },
      { text: t('Set the daily tokens of each person, if you use a paid provider.') },
      { text: t('Switch on the nightly check and choose its hour.') },
      { text: t('Make a backup and try to restore it on another computer. Keep the key of the backup in another place.'), see: t('A backup that nobody restored is only a hope.') },
    ],
    sections: [],
  },
  {
    id: 'op-providers',
    title: t('Models and providers'),
    lead: t('Local models run on your computer. Providers run the model for you, and your text goes to them.'),
    sections: [
      [t('Add a key'), t('The key is encrypted. Nobody can read it again, also not an admin. To change it, write a new one.')],
      [t('Who may use it'), t('Open the provider and choose [[Only the projects that I choose]]. Other projects see it as closed.')],
      [t('Another Ollama'), t('Give the address of an Ollama on a stronger computer. Evenbeam tests it before it uses it.')],
      [t('The first answer is slow'), t('A local model that sleeps must load first. Evenbeam shows this time apart, and a gate does not count it.')],
    ],
    open: { to: '/providers', label: t('Open Providers') },
  },
  {
    id: 'op-tokens',
    title: t('Tokens and cost'),
    lead: t('A token is a piece of a word. Models count in tokens, and providers ask money for them.'),
    sections: [
      [t('Before you start'), t('Every button that asks a model many times first shows the requests, the tokens and the cost. Nothing starts before you say yes.')],
      [t('While it works'), t('The ring in the top bar shows what you have left today. When it is empty, the work stops and keeps its answers.')],
      [t('Limits'), t('An admin sets a limit for each person, for a project and for one model. They start again at 00:00 UTC.')],
      [t('The live address'), t('It uses only the limit of the project. Give a project with live users enough.')],
      [t('Local models'), t('They cost no money, but their tokens count too.')],
    ],
    open: { to: '/tokens', label: t('Daily tokens') },
  },
  {
    id: 'op-messages',
    title: t('Messages to your team'),
    lead: t('The inbox shows what waits for you. With a team channel, Evenbeam also writes to Slack, Teams or another address.'),
    sections: [
      [t('Set it up'), t('The lead opens the team, tab [[Messages]], and saves the address. An admin allows a new address one time.')],
      [t('What it writes'), t('A version that waits for approval, a live version that failed in the night, a service that does not answer. If you want, also one short message each morning.')],
      [t('Nothing comes'), t('Press [[Send a test]]. The line under the address says why the last message did not arrive.')],
    ],
    open: { to: '/teams', label: t('Open Teams') },
  },
  {
    id: 'op-safe',
    title: t('Security and your data'),
    lead: t('What Evenbeam does for you, and what stays your work.'),
    sections: [
      [t('Sign-in'), t('Turn on the two-step sign-in. An admin can ask it of every admin. Your profile shows where you are signed in, and you can end each place.')],
      [t('Your password again'), t('Actions that give access or cannot be undone ask for your password again after 15 minutes. An API key can never do them.')],
      [t('The audit log'), t('Who did what and when. An entry cannot change, and it cannot go in its first 30 days. The top of the page names what to look at.')],
      [t('How long data stays'), t('Archived things go after 30 days, runs with their answers after 90 days. The proof of a live version stays. An admin changes the days in [[Settings]].')],
      [t('Your part'), t('Use HTTPS when other computers can reach Evenbeam. Keep the backup key in another place. Do not put secrets or names of customers in a dataset.')],
    ],
    open: { to: '/audit', label: t('Audit log') },
  },
  {
    id: 'op-archive',
    title: t('Archive and delete'),
    lead: t('You archive a thing that you do not need. It leaves the lists, and you can bring it back.'),
    sections: [
      [t('It does not let me'), t('Something still needs it: a live version, a gate that reads the dataset, an open project of the team. The message names it.')],
      [t('For good'), t('The archive shows the day when a thing is deleted. An admin can delete one thing at once.')],
    ],
    open: { to: '/archive', label: t('Archive') },
  },
];

export const PROBLEMS: HelpTopic[] = [
  {
    id: 'no-start',
    title: t('The gate does not start'),
    lead: t('The button is there, but the gate says no. The reason is always one of these.'),
    sections: [
      [t('No questions, or too few'), t('Add questions until the number is enough. A gate with too few cannot decide, so it does not use your tokens.')],
      [t('A field is missing'), t('The prompt uses a name in braces that no row has. Correct the name in the prompt, or add the field to the dataset.')],
      [t('Rows that do not fit'), t('A row breaks a rule of its field. Open the dataset, tab [[Fields]]: it lists the rows.')],
      [t('It gives the old result at once'), t('Nothing changed since the last gate, so the answer is the same. Press [[Start again]] to ask all questions again.')],
    ],
  },
  {
    id: 'no-verdict',
    title: t('NOT ENOUGH DATA'),
    lead: t('The gate ran, but the numbers do not prove a PASS and do not prove a FAIL.'),
    sections: [
      [t('What to do'), t('Add questions. The page says about how many. A lower limit gives a quicker PASS, but it proves less.')],
      [t('Is the agent bad?'), t('Nobody knows yet. 15 right of 18 can come from a very good agent and from a weak one.')],
    ],
  },
  {
    id: 'why-fail',
    title: t('FAIL, and now?'),
    lead: t('Read the gate from top to bottom. It is made for this moment.'),
    steps: [
      { text: t('Look which check failed.'), see: t('Accuracy, the same answer twice, speed, or the comparison with the live version. Each one has its own repair.') },
      { text: t('Accuracy: open the wrong questions and look for what they share.'), see: t('Often the prompt does not say what to do at a limit, for example on day 14.') },
      { text: t('The same answer twice: set the temperature to 0 and ask for a short, fixed form of answer.') },
      { text: t('Speed: use a smaller model, a shorter prompt or fewer pieces. Look if other work ran at the same time.') },
      { text: t('Worse than live: compare the two gates and read the questions that changed.') },
      { text: t('Make a new version and run the gate again. Do not try ten versions on the same questions until one passes.'), see: t('With many tries, one passes by luck. The gate shows how many versions had the same questions.') },
    ],
    sections: [],
  },
  {
    id: 'no-model',
    title: t('A model is closed or silent'),
    lead: t('You cannot choose a model, or a run stops with “no answer”.'),
    sections: [
      [t('Closed'), t('The installation is local-only, the provider is not allowed, or your project may not use it. An admin changes this in [[Providers]].')],
      [t('No answer'), t('The provider or Ollama does not run. The answers so far are kept. When it is back, press [[Continue]].')],
      [t('Too many requests'), t('A provider has its own limits for each minute and each day, and a free plan has low ones. Evenbeam cannot raise them. Use a local model for large gates.')],
      [t('Very slow'), t('The model is larger than the memory of the graphics card. Choose a smaller one.')],
    ],
    open: { to: '/try', label: t('Try models') },
  },
  {
    id: 'no-button',
    title: t('A button is not there'),
    lead: t('You see a page but cannot do something on it.'),
    sections: [
      [t('Your role'), t('A viewer reads. An engineer builds and runs gates. Only a lead promotes. Your profile shows your roles, and your lead can change them.')],
      [t('Your project'), t('Look at the project in the top bar. In another project you can have another role.')],
      [t('The state of the version'), t('[[Promote to production]] comes only after [[Make candidate]], and only with a PASS.')],
    ],
  },
];
