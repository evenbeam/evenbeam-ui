/** The records that the user accepted in the review and did not add yet. The browser keeps them, so a long review can stop and go on. */
export class KeptReview {
  private static key(id: number): string {
    return `evenbeam.review.${id}`;
  }

  static read(id: number): number[] {
    try {
      const kept: unknown = JSON.parse(window.localStorage.getItem(KeptReview.key(id)) ?? '[]');
      return Array.isArray(kept) ? (kept as number[]) : [];
    } catch {
      return [];
    }
  }

  static write(id: number, accepted: number[]): void {
    if (accepted.length) window.localStorage.setItem(KeptReview.key(id), JSON.stringify(accepted));
    else window.localStorage.removeItem(KeptReview.key(id));
  }
}
