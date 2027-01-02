# Changelog

## 1.1.0

Version 1.0.1 has no release of its own: its changes are part of 1.1.0.

### Added
- A manual in the help: nine examples step by step with files to download, and pages for agents with steps, data, operation and the usual problems.
- Each step and each page of the manual has a moving picture. It stands still for people who want less movement.
- The demo has a clear choice between scenarios to do and recorded runs to watch. A recorded run opens again: before, the player closed at the start.
- New pages and windows in one look: one job on each screen, a window in the middle in place of a panel at the side, and the whole width of a large screen. This is true for the agents, the gates, the data, Workflow Studio, the labs and Operate.
- The page of an agent has one line that says where the version is and what comes next, with the buttons for it. A chart shows the accuracy from version to version.
- A gate page shows the wrong questions and which step broke them, with a way to fix this step.
- Workflow Studio shows its four parts with their state, the answers while they come, and where the time of a run went.
- A new dataset checks its fields before you save it, and you repair or leave out the rows that do not fit.
- The accuracy rule of a workflow can be tried on a few answers before a run.
- A browser where you are signed in shows in your profile, and you can sign it out.
- The archive shows who archived a thing and why. The list of people shows when a person was last there.
- The documents lab, the prompts lab and the other labs have one button that starts the work, and show the result beside the setup. The prompts lab scores several prompts at once and shows the questions that changed.
- A new top bar: the project is next to the mark, a thin line shows the open page, and the
  language, the theme, the help and the sign-out are in the account panel.
- Search (Ctrl K) opens an agent, a dataset, a prompt, a gate or a page, and starts a gate or
  a new version.
- Fleet shows the accuracy, its interval and the limit as a line, the step of each agent on its
  way to live, the gates of the last ten days and what happened in the project.
- The settings of the nightly checks are in a window. The page shows how many live versions are
  proven.
- The last 14 checks of each live version, the requests by hour, and a line that says when a local model is not in memory.
- The fields of a dataset: what each one holds, its rule, and how many rows fit. The window of a field counts the rows before you save.
- Comments are talks: answers stay below their comment, `@` names a person, and the comment waits in the inbox of this person. An agent has one list for all its versions.
- Daily tokens by model: what each model used, who used it, and a limit for each person, for everybody, for one person or for one project.
- A button that starts many model requests shows the requests, the tokens and the cost
  first, and starts after you say yes. A single question shows its tokens beside the
  button.
- The top bar shows the percentage of your tokens that is left, and follows a run live.
  It turns yellow at 50%, orange at 25% and red at 10%.
- **Tokens** in Operate: an admin sets the daily tokens of everybody and of one person.
- The judge has five steps: model, question, your opinion, compare, limit. You mark
  the answers first and do not wait for the judge. Your marks stay when you change
  the judge or its question.
- You can write the limit of a gate check as a number, and the buttons go to the
  next 0.05 both ways.
- Datasets, documents, prompts and imports have a list, a page for each thing and a form with steps. A new file shows its rows or its text before you save it. Edit mode is a page of its own.
- The page of a document shows its text and the pieces that an agent gets for a question.
- A review of production records shows one record at a time. You can stop and continue later.
- **Archive** in Operate: all archived things, with a filter.
- A new agent and a new version are forms with steps.
- The overview of an agent opens in a window. An agent with steps shows them as a graph.
- A long list opens in a window with a search and groups. Datasets, documents, prompts, agents and workflows always do.
- The window Input and output shows the answers of the model while it works, next to the questions.
- A note gives the time that a cold model needed to load. It is not in the latency.
- The UI starts in English, until the user chooses another language. The choice stays.
- The row of versions names the live version and the candidate. A long list has the versions in use on top, a search and pages.
- A comparison shows the whole text and marks the words that differ. The system prompt is in it too.
- The canvas of a test workflow shows the next node where it will stand. A click adds it.
- The Prompts page has every prompt of the project with its agent version and last gate.
- The Observability page shows a user the use of their own projects. The platform numbers are for admins and auditors.
- A gate page names the dataset and its version.
- Studio keeps your work: a reload keeps unsaved changes and the run, and "Bring back" gives back a workflow that New or Open replaced. Drafts belong to one user.
- Agent flow: undo and redo, a note when the agent has a newer version, and a question about a field that looks like a typing error.
- A picture that moves explains the gate. You can close it; the Gates tab of the agent brings it back.
- The pencil of a dataset changes its name too.
- The tab "Test workflow" starts from the agent version of the flow page.
- **Agent flow** in the Studio (`/studio/flow`): the steps of an agent from the question to the answer. A step searches documents or asks a model, and uses the output of an earlier step with its name in braces. One question shows what each step gave and how long it took.
- **Save as a version**: the flow becomes the next version of an agent, or the first one of a new agent. The page shows what changes.
- The gate of an agent with steps shows the errors, the time and the wrong answers of each step, and a wrong question step by step.
- The page of an agent shows the flow of the live version, its **live address** with an example and an API key, and its use today.
- A closed project shows one message with the people to ask.
- Prompt lab works with the saved prompts of the project and scores them with your own dataset. Schema lab gives its schema to a test suite.
- A half-written version or agent form is still there after you visit another page.
- Each page has its own title in the browser tab.
- Buttons for the auditor right and the language of the messages.
- What a gate is, on the page of an agent until its first gate, and why it needs its number of questions, in numbers.
- An upload that starts on the page of an agent gives the questions to that agent and goes back to it. An upload from Data offers the agents without questions.
- An optional name for a version. The number of the prompt comes by itself.
- Turkish texts for the explanations of the statistical terms.
- A tour for each new user, one time: it lights the menus one by one in the order of the work and ends on "Register agent". Skip or Esc closes it; the ? menu shows it again. It replaces the card with five steps.
- **Try models** (`/try`): one question to up to four models, side by side. Choose the best answer and make an agent with it. It finds an Ollama on this computer.
- **Providers**: enter a provider key, add provider models, choose the egress mode and use your own Ollama. No restart is necessary.
- **Judge**: choose a model that reads the answers. You judge some answers first; the page shows if the judge agrees with you.
- **Own check service**: add the address of your program and test it. The secret shows one time.
- **Own gates** on the Suites page: change the limits, see what changes on the last versions, propose, publish.
- **Continue** for a stopped gate, and NO ANSWER when the model does not answer for 2 minutes.
- **Messages** on the Teams page: one channel for each team, and the choice of each project.
- **Labs**: always on, when needed, or off, with the memory of each lab.
- **Settings** (`/settings`): what works at once and where to change it, the limits of runs and the hour of the morning message. The hour of the nightly check is on the Checks page.
- The agent page and the agent cards show the gate or the Studio run that works on the agent now, with its answers and a link to it.
- **Input and output** of a node in Workflow Studio: double click a node after a run.
- **Archive** for agents, datasets, corpora, prompts, workflows and teams. The Projects page brings them back.
- Comments: edit, delete, "needs an answer" and "solved". A question shows in the inbox. Ctrl+Enter sends.
- **Pause** and **Resume** for a run or a gate. The same run goes on with the answers it has.
- Workflow Studio: Run, Pause, Resume and Stop are always in the state line. **Edit and run** opens the graph of an old run as a new workflow.
- **Continue in a new run** for a stopped run in Workflow Studio.
- The inbox shows a newer version that failed its gate.
- Each model has a coloured sign: green for this computer, blue for your Ollama on another computer, violet for a cloud provider. The model lists have a group for each.
- Providers: a window with a list chooses the projects that may use a provider. Before, it was a text with commas.
- The top bar and the pages that start a model show the tokens or requests that the project may still use today.
- The audit log has filters for the person, the action and the days.
- **My profile** (`/profile`): your name, your roles and your password.
- **Password link**: an admin sends a link and the user sets the password (`/password/{token}`). The old password works until then. The user sees who made the link and can cancel it. A new user starts in the same way. An admin can sign a user out everywhere.
- Comments on a gate run.
- Models of a server without a key (vLLM, LM Studio). A server on this computer has the green sign.
- Edit an agent (owner, contact, description), a team name and descriptions. Give or take admin rights. Delete a trace file. Switch the nightly check off.
- A page that breaks shows a message and keeps the menu.
- The demo answers with sample data for what needs a server.

### Changed
- When no question gets an answer, the gate says why in one sentence, without the technical text.
- After 6 seconds without an answer, the page says that the model still loads.
- Counts use the singular: "1 row", not "1 rows".
- A long user name does not push the sign-out button out of the window.
- A team lead sees the pause, stop and run again buttons in each project of the team.
- The labs start empty. The sample texts are gone.
- Errors of the server are in the language of the app and say what to do.
- A viewer does not see buttons that the server refuses.
- Studio draws nothing by itself. From an agent, you choose: a blank canvas, its model, prompt and questions, or its gate. Agents of every type can open Studio.
- The way in Studio has four steps: Agent, Build, Gate, Live. "Try" is gone.
- "Ready for a gate" counts what the gate of the agent needs, for example 73 questions for a limit of 95%.
- **Only your own questions.** An agent without a dataset cannot start a gate, and Workflow Studio does not run a sample file. When the questions are too few for a verdict, the page tells how many are missing: on the dataset, on the agent, before a run in Studio and before a gate. The tab with the built-in datasets and the copy of a suite's dataset are gone.
- A gate on sample questions from an earlier version shows SAMPLE DATA, not a verdict.
- An admin does not type passwords any more.
- A live version without a new check is blue (NOT CHECKED) and shows when it last passed. A failed check stays red.
- The light theme: soft green cards on a quieter ground, with no white areas.
- The Operate menu has four entries; the tabs of the page have the rest.

### Fixed
- A user without a project saw "Loading" without an end on the pages that read the projects.
- A comparison of two runs names a result in plain words.
- "Open in Studio" after the gate of an agent with steps also opens the test workflow.
- Another project in the top bar leaves the page of an agent, a gate or a run of the old project. Workflow Studio keeps one draft for each project.
- A gate that stopped shows the real reason.
- The list of runs shows every run after a run in Workflow Studio, and follows a run until it ends.
- The first page after the sign-in keeps what you type while the projects load.
- When the last project of a user does not exist any more, the app opens the personal project.
- File upload: the field shows the chosen file, takes a dropped file, and the page says when the upload is done. After an upload, the field is empty again.
- The window "New project" closes when the project is made.
- A long project name does not push the end of the top bar off the page.

### Security
- Two-step sign-in: set it up in the profile with a QR code, keep ten spare codes. An admin can ask it of every admin (**Operate > Settings**).
- A sensitive action asks for the password again, one time in 15 minutes.
- **Archive** shows the day on which a thing is deleted, and deletes it now when an admin says so. **Operate > Settings** has the days for the archive, runs and the audit log.
- **People** erases the personal data of a closed account. **Audit** shows what to look at first.
- Links for an invite or a new password have their code after `#`. A link that was sent before this version does not work: make a new one.
- The log of nginx has the path of a request, without the query and the page before it.
- `TRUSTED_PROXY`: the address of a proxy with HTTPS in front of the UI.
- Security headers (Content-Security-Policy and others). The build takes the exact packages of `package-lock.json`.


## 1.0.1 (part of 1.1.0)

### Added
- **Stop** for a running or queued gate or workflow run, and the state STOPPED. An earlier verdict of the version stays.
- **Roll back to this version** on a version that was in production before. It needs a note.
- Team rule "A roll back needs a gate" on the Teams page, for the team lead. A new team can get its lead at once.
- Access page: deactivate or activate a user, set a new password for a user, change your own password, find a user.
- Pages and a search box on the Fleet, Agents and Gate runs pages. Pages on the Runs page. A verdict filter on the Gate runs page.
- **Inbox** (`/inbox`, with a number in the top bar): what waits for you in the project. A live agent that fails its gate, a candidate to approve, a live agent without a clear gate, a lab or gateway that does not answer. An item goes away when it is done.
- **Change the model** on the agent page: a copy of the live version with another model, a gate against the live version, then one click to make it live and one click to go back. Each model shows if it is local or from a provider.
- Workflow Studio: the reason of a refused connection and a button that puts the missing node between, the nodes that fit after the selected one, connections to nodes that are on the canvas already, **Start with a gate**, **Align**, selection with a box, and what goes in and out of each node.
- A gate page shows the four steps of the gate (rows, answers, checks, verdict) and where it is.
- Workflow Studio: a preview of each node before you add it, and three ways to start (an agent, a gate, an empty canvas).
- **Restore** on the YAML and JSON inputs: it puts the first text back.
- The Lab status page (`/operate/labs`): which labs answer, and the command that starts a lab.
- The demo plays four recorded runs from the first click to the verdict. Each sample gate opens as a graph in Workflow Studio.

### Changed
- The agent page has tabs (Overview, Versions, Gates, Datasets, Settings, Comments), a version picker and a line with the state of the version and its next step. The tab is in the address.
- Fleet is a table, with the agents that need a person at the top.
- The Suites page is now **Gate catalog**: a picture of each check, what it reads, when it passes and fails, the order of a gate and how to add a suite.
- The Teams page shows one team at a time, with tabs for members, projects, invite links and rules, and a table of what each role may do.
- The documentation has folders and pages with examples to try.
- Each page has the same parts: the path, the title, a line with the state and the next step, then tables.
- The Access page is now **People**. The Operate, Data and lab pages have tabs.
- The labs show the input on the left and the result on the right. The menu opens a lab directly.
- The light theme has a light green background, not white.

### Fixed
- Workflow Studio: an input that takes more than one connection (the rates of a gate node) accepts the second one.
- The Gate runs page showed only the newest 100 gates and the Runs page only the newest 200 runs.
- Workflow Studio: the steps Try and Live show the real state. Before, they were always open.
- Workflow Studio: a run or a version that does not exist shows an error, not an empty canvas.

## 1.0.0 (2026-12-22)

### Changed
- Renamed to Evenbeam: the repository and the npm package are `evenbeam-ui` (was `llmops-studio-ui`). The Evenbeam mark and favicon replace the old icon. Browser storage keys start with `evenbeam.` (was `llmops.`), so the saved project choice and the studio draft start again one time.
- Under 1280 px the menu groups go into a menu button. Wide forms use two columns on narrow screens.
- The sign-in page tells a person without an account to ask the team lead for an invite link.

### Added
- New design: a top bar with menu groups, dark theme (default) and light theme, an animated sign-in page, card layouts, a ? help button for each page and ? icons on the terms.
- Turkish text. The EN / TR button changes the language; the browser language sets the first one.
- A demo with sample data on GitHub Pages (`VITE_DEMO=1`). The sign-in page of the demo has an **Open the demo** button.
- Invite links on the Teams page and the sign-up page `/join/<token>`.

### Removed
- The unused `axios` dependency.

## 0.4.0 (Stage 4: fleet, run queue and project quotas)

### Added
- Gate runs page: the **Nightly** tab with the affected versions, the checks and their reports. An admin can start a check.
- Gate page: the trigger (`manual`, `ci`, `nightly`) and the changed inputs. A waiting gate shows its place in the queue.
- Runs page: the queue card and the place of each queued run.
- Projects page: the model-use panel (requests and tokens today, daily limits). An admin edits the limits.
- Fleet page: filters for project, agent type and verdict, and pages.
- Gate settings: "Official, else latest" uses the dataset by name.
- Playwright: `e2e/stage4.spec.ts` (S10, S15-3, S16, queue, quota).

## 0.3.0 (Stage 3: teams, projects and project roles)

### Added
- Projects page: your role in each project, a members panel and an activity panel. A project with no role for you shows a message and cannot be selected.
- Access page: an API key for one project, with a role.
- Providers page: the projects that can use each provider.
- Datasets page: the official version of a golden set (badge, "Make official", "Clear").
- Agent page: notes on the agent and on the selected version.
- Gate settings: the margin vs production.
- Playwright: `e2e/stage3.spec.ts` (S3, S5, S8, S11, S12, S17, S19, S20).

### Changed
- The buttons and forms use the role in the project (`project_permissions` of `/me`).
- The lab pages call the labs through the studio, with the selected project.
- The project picker shows only the projects with a role. The model pickers show only the models that the project can use.

## 0.2.0 (Stage 2: one person, more projects and agents)

### Added
- Project picker in the header (search, All projects, New project). The URL holds `?project=`, so a reload or a shared link opens the same project.
- Projects page: list with counts, create, rename, archive.
- The forms show the project that they save to.
- Agent page: Datasets card (dataset versions of the gates, sha256, last verdict; a new golden set).
- Datasets page: Import traces (upload, map with a preview, review, accept).
- Teams page: a team with no lead shows "no lead".
- Playwright: `e2e/stage2.spec.ts` (N1 to N6) and `e2e/screenshots.spec.ts`.

### Fixed
- The gate settings, the corpus and the saved prompt of a version list only the items of the agent's project.

## 0.1.0 (Stage 1: one person, one agent)

### Added
- Datasets and corpora pages: upload, versions, row edit. Prompts page with versions and diff.
- Gate settings card; baseline choice; gate and run comparison; decision notes; export card.
- Studio: save and open workflows, versions, undo and redo, runs list.
- Providers page (admin). Speed and tokens on the gate page; tokens and cost in the run log.
- Labs that are not installed are hidden in the menu, Help and the Studio palette.
- The first sign-in in a browser opens How to use.
- Agent type `code`; labels for security recall and finding precision.
- Playwright: `e2e/acceptance.spec.ts` for the Stage 1 scenarios.

### Changed
- The hallucination rate is marked experimental.
