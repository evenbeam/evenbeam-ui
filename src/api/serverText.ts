import { t } from '../i18n';

/**
 * The sentences of the server in the language of the user. The server
 * writes English with names and numbers in it; a pattern takes them out
 * and gives the text for people. A sentence without a pattern stays.
 */
export class ServerText {
  private static readonly PATTERNS: [RegExp, string][] = [
    [/^'.+' may not \S+ in project '(.+)'$/, 'Your role in the project {0} does not allow this. Ask a lead of the project.'],
    [/^'.+' may not \S+ in team '(.+)'$/, 'Your role in the team {0} does not allow this. Ask a lead of the team.'],
    [/^'(.+)' is the name of a test workflow$/, '“{0}” is the name of a test workflow. Give the agent flow another name.'],
    [/^'(.+)' is the name of an agent flow$/, '“{0}” is the name of an agent flow. Give the test workflow another name.'],
    [/^the provider of model '(.+)' failed during the answer$/, 'The provider of the model {0} stopped during the answer. Try again.'],
    [/^'.+' may not [\w.]+$/, 'Only an admin can do this.'],
    [/^project '(.+)' does not exist$/, 'You cannot open the project {0}. It does not exist, or you have no role in it.'],
    [/^the dataset has (\d+) different questions and this gate needs (\d+)\..* Add (\d+) more$/, 'The dataset has {0} different questions and this gate needs {1}. With fewer, even perfect answers prove nothing. Add {2} more.'],
    [/^the dataset has (\d+) marked lines and this gate needs (\d+)\..* Add (\d+) more$/, 'The dataset has {0} marked lines and this gate needs {1}. With fewer, even perfect answers prove nothing. Add {2} more.'],
    [/^rows (\d+) and (\d+) ask the same and expect different answers: '(.*)' and '(.*)'$/, 'Rows {0} and {1} ask the same and expect different answers: “{2}” and “{3}”.'],
    [/^row (\d+) has no expected answer \((.+)\)$/, 'Row {0} has no expected answer ({1}).'],
    [/^only (\d+) of (\d+) rows have the field (.+)$/, 'Only {0} of {1} rows have the field {2}.'],
    [/^rows (\d+) and (\d+) have the same id '(.*)'$/, 'Rows {0} and {1} have the same id “{2}”.'],
    [/^(.+) has no field (.+), which suite (.+) needs\. .*$/, '{0} has no column {1}. The gate {2} needs it. Rename the column, or choose another gate on the Settings tab.'],
    [/^you are not a member of team '(.+)'\. Add yourself to it first$/, 'You are not a member of the team {0}. Add yourself to it on the Teams page first.'],
    [/^row (\d+) has no field (.+)$/, 'Row {0} has no field {1}.'],
    [/^the PDF is not complete.*$/, 'The PDF is not complete: its end is missing.'],
    [/^the file is not UTF-8 text$/, 'The file is not UTF-8 text.'],
    [/^the file is larger than 10 MB$/, 'The file is larger than 10 MB.'],
    [/^somebody saved version (\d+) while you worked on version (\d+)\..*$/, 'Somebody saved version {0} while you worked on version {1}. Look at it, then save again.'],
    [/^somebody saved the same thing at the same moment\..*$/, 'Somebody saved the same thing at the same moment. Load the page again and check.'],
    [/^the server is busy or starts again\..*$/, 'The server is busy or starts again. Try again in a few seconds.'],
    [/^a value is too large or has a character that is not text$/, 'A value is too large or has a character that is not text.'],
    [/^live agents use '(.+)': (.+)\. Give them another model first$/, 'Live agents use {0}: {1}. Give them another model first.'],
    [/^the gateway has no model '(.+)'$/, 'The model {0} cannot be used now. Choose another one.'],
    [/^there is no model '(.+)'$/, 'The model {0} cannot be used now. Choose another one.'],
    [/^the project used its daily limit: (\S+) of (\S+) (model requests|tokens)\. It resets.*$/, 'The project used its daily limit: {0} of {1} {2}. It starts again at 00:00 UTC.'],
    [/^the project used its daily limit: (\S+) of (\S+) (model requests|tokens)\. The answers so far stay.*$/, 'The project used its daily limit: {0} of {1} {2}. The answers so far stay. Continue after 00:00 UTC.'],
    [/^you have (\S+) of (\S+) tokens left today\. They come back at 00:00 UTC$/, 'You have {0} of {1} tokens left today. They come back at 00:00 UTC.'],
    [/^all (\d+) requests failed\. First: (?:\w+: )?(?:\w+ lab \S+: )?(?:HTTP \d+: )?(?:\{"detail":")?(.*?)(?:"\})?$/s, 'None of the {0} questions got an answer. The first one: {1}'],
    [/^The model answer is not a review in the expected JSON shape.*$/s, 'The model did not answer in the form of a code review. Try another model.'],
    [/^(?:NotAskedError: )?(\d+) of (\d+) calls have an answer, then the provider stopped: (.*)$/s, '{0} of {1} questions have an answer. Then the provider stopped: {2}'],
    [/^the worker stopped during this run, again and again$/, 'The worker stopped during this run, again and again. Tell your admin.'],
    [/^the name '(.+)' is in use$/, 'The name {0} is in use. An archived one counts too.'],
    [/^(.+) reads '(.+)' by its name$/, '{0} reads {1} by its name, and a version never changes. Upload the documents with a new name.'],
    [/^the version has no gate result$/, 'The version has no gate result.'],
    [/^the questions or the gate of the agent changed after the last result.*$/, 'The questions or the gate changed after the last result. Run the gate again.'],
    [/^no gate compares it with the live version v(\d+)$/, 'No gate compares it with the live version v{0}. Run the gate again.'],
    [/^a gate of this version is still running$/, 'A gate of this version is still running.'],
    [/^the documents of the agent changed after the last result$/, 'The documents of the agent changed after the last result. Run the gate again.'],
    [/^compare this judge and its question with your own opinion first$/, 'Compare this judge and its question with your own opinion first.'],
    [/^compare the judge with your own opinion first$/, 'Compare this judge and its question with your own opinion first.'],
    [/^compare at least (\d+) answers\. You compared (\d+)$/, 'Compare at least {0} answers. You compared {1}.'],
    [/^the judge said the same as you for (\d+) of (\d+) answers\. It needs (\d+)$/, 'The judge said the same as you for {0} of {1} answers. It needs {2}.'],
    [/^the project has no (.+) '(.+)'$/, 'The project has no {0} “{1}”.'],
    [/^the (\w+) lab does not answer\. Try again in a minute$/, 'The {0} lab does not answer. Try again in a minute.'],
    [/^the limit of the provider is used up\. Try again later$/, 'The limit of the provider is used up. Try again later.'],
    [/^the provider refused the key of this model$/, 'The provider refused the key of this model.'],
    [/^the model does not exist\. Choose another model$/, 'The model does not exist. Choose another model.'],
    [/^the model did not answer in time\. Try a smaller model$/, 'The model did not answer in time. Try a smaller model.'],
    [/^the model service does not answer\. Try again in a minute$/, 'The model service does not answer. Try again in a minute.'],
    [/^the document search does not answer\. Try again in a minute$/, 'The document search does not answer. Try again in a minute.'],
    [/^a prompt of the agent uses \{(.+)\}, but (\d+) of (\d+) questions do not have that field, for example row (\d+)$/, 'A prompt of the agent uses the field {0}, but {1} of {2} questions do not have it, for example row {3}.'],
    [/^the prompt does not use the documents\..*$/, 'The prompt does not use the documents. Put {context} where their text goes.'],
    [/^corpus_ref (.+): (?:no such corpus version|the project has no such corpus)$/, 'The project has no documents “{0}”.'],
    [/^the agent needs the field '(.+)' as text$/, 'The agent needs the field {0}.'],
    [/^the model could not finish the work\. Try again$/, 'The model could not finish the work. Try again.'],
  ];

  /** Every text, so a test finds one without a translation. */
  static get texts(): string[] {
    return ServerText.PATTERNS.map(([, text]) => text);
  }

  static say(message: string): string {
    for (const [pattern, text] of ServerText.PATTERNS) {
      const match = pattern.exec(message);
      if (match) return t(text, ...match.slice(1).map((part) => ServerText.say(t(part))));
    }
    return message;
  }
}
