import { t } from '../i18n';

/** One short explanation per page, for "Explain this page" in the ? menu. */
export class PageHelp {
  private static readonly PAGES: [prefix: string, title: string, text: string][] = [
    ['/fleet', 'Fleet', 'The agents of the project with their production version and the figures of their latest gate. The agents that need you are at the top.'],
    ['/inbox', 'Inbox', 'What waits for you: a live agent that fails, a candidate to approve, a part that does not answer. An item goes away when it is done.'],
    ['/agents/', 'Agent', 'The release flow of one agent: register, version, gate, candidate, production. Run a gate on a version. A lead promotes a version with a PASS gate.'],
    ['/agents', 'Agents', 'The agents of the project. Open an agent to push a version and run its gate.'],
    ['/gates/', 'Gate run', 'The verdict of one gate. PASS needs the lower bound of the 95% interval over the threshold. With few items the interval is wide.'],
    ['/gates', 'Gate runs', 'Every gate of the project: by hand, from CI and from the nightly check. The bar shows the 95% interval and the red line the threshold.'],
    ['/datasets', 'Datasets', 'Questions with the answers that you expect. Each edit makes a new version, so a gate always names the exact rows it asked.'],
    ['/documents', 'Documents', 'Texts that an agent searches. Look at the text, and ask a question to see the pieces that an agent gets.'],
    ['/imports', 'From production', 'Real questions of your users. Match the fields, review the records one by one and add the good ones to a dataset.'],
    ['/archive', 'Archive', 'Things that you put away. Bring a thing back until the day in the list: then it is gone for good.'],
    ['/suites', 'Suites', 'The checks that a gate runs for each agent type, with their thresholds.'],
    ['/prompts', 'Prompts', 'Every prompt of the project, wherever you wrote it. A version shows the agents that use it and the result of their gate.'],
    ['/studio/flow', 'Agent flow', 'The steps of an agent from the question to the answer. A step uses the output of an earlier one with its name in braces. Try it with one question, then save it as a version.'],
    ['/studio', 'Workflow Studio', 'Connect data, models, labs and checks as nodes, then run the workflow. Save it to keep its versions and runs.'],
    ['/runs', 'Runs', 'The workflow runs of the project and the queue. Choose two runs to compare their settings and results.'],
    ['/labs', 'Labs', 'Each lab is a service of its own. Use it here, or add it to a workflow as a node.'],
    ['/observability', 'Observability', 'Every model call goes through the gateway. Latency, tokens, rejections and the queue.'],
    ['/projects', 'Projects', 'Your role in each project, its members and its model use today.'],
    ['/teams', 'Teams', 'Members of each team and their roles. A role gives the same rights in every project of the team.'],
    ['/operate/labs', 'Lab status', 'Which labs run. Gates and workflows that use a stopped lab end with an error.'],
    ['/tokens', 'Daily tokens', 'How many tokens each person may use in a day. When they are finished, no model answers this person until 00:00 UTC.'],
    ['/access', 'People', 'API keys for CI and scripts. A key has a role and works only in its projects.'],
    ['/profile', 'My profile', 'Your name, your roles and your password.'],
    ['/providers', 'Providers', 'The model providers of the gateway, their keys and prices, and the projects that may use them.'],
    ['/checks', 'System', 'The nightly check of the live versions, the run limits and the state of each service.'],
    ['/settings', 'Settings', 'Where each setting is, who may change it and when it takes effect.'],
    ['/try', 'Try models', 'One question to several models at the same time. Compare the answers and the time, then make an agent from the best one.'],
    ['/audit', 'Audit log', 'Who changed what, and when.'],
  ];

  static of(path: string): { title: string; text: string } | null {
    const found = PageHelp.PAGES.find(([prefix]) => path.startsWith(prefix));
    return found ? { title: t(found[1]), text: t(found[2]) } : null;
  }
}
