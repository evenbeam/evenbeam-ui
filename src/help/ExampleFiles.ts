export type ExampleFile = 'questions' | 'policy' | 'documentQuestions';

/** The files of the examples. They are made here, so the reader needs no internet and no other page. */
export class ExampleFiles {
  private static readonly QUESTIONS = 75;
  private static readonly LAST_DAY = 14;
  private static readonly MOST_CALLS = 500;
  private static readonly NAMES: Record<ExampleFile, string> = { questions: 'refund-questions.jsonl', policy: 'refund-policy.txt', documentQuestions: 'document-questions.jsonl' };

  static nameOf(file: ExampleFile): string {
    return ExampleFiles.NAMES[file];
  }

  static text(file: ExampleFile): string {
    if (file === 'policy') return ExampleFiles.policy();
    return ExampleFiles.cases()
      .map(({ day, calls }) => {
        const question = `I cancel my subscription on day ${day} after ${calls} API calls. Do I get a full refund?`;
        const answer = day <= ExampleFiles.LAST_DAY && calls <= ExampleFiles.MOST_CALLS ? 'yes' : 'no';
        const source = day > ExampleFiles.LAST_DAY ? 'After day 14' : calls > ExampleFiles.MOST_CALLS ? 'more than 500 API calls' : 'in the first 14 days';
        return `${JSON.stringify(file === 'questions' ? { question, label: answer } : { question, answer, expected_source: source })}\n`;
      })
      .join('');
  }

  static save(file: ExampleFile): void {
    const url = URL.createObjectURL(new Blob([ExampleFiles.text(file)], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = ExampleFiles.nameOf(file);
    link.click();
    URL.revokeObjectURL(url);
  }

  private static policy(): string {
    return [
      'Refund policy',
      'A customer gets a full refund when the subscription is cancelled in the first 14 days and the account made 500 or fewer API calls.',
      'After day 14 there is no refund. The number of API calls does not change this.',
      'With more than 500 API calls there is no refund, also in the first 14 days.',
    ].join('\n\n');
  }

  /** Different cases: about half inside the policy, a part too late, a part with too many calls. */
  private static cases(): { day: number; calls: number }[] {
    return Array.from({ length: ExampleFiles.QUESTIONS }, (_, index) => {
      const day = 1 + ((index * 5) % ExampleFiles.LAST_DAY);
      const calls = 20 + ((index * 37) % 400);
      if (index % 4 === 1) return { day: day + 16, calls };
      if (index % 4 === 3) return { day, calls: calls + 600 };
      return { day, calls };
    });
  }
}
