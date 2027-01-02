/** Where a step of a guide points: a button by its text, or a part of the page by its selector. */
export type Target = { press: string } | { look: string };

/** Finds the element of a step on the page. An open window is before the page behind it. */
export class GuideTarget {
  static find(target: Target): HTMLElement | null {
    const place = [...document.querySelectorAll<HTMLElement>('[role=dialog][aria-modal]')].at(-1) ?? document.querySelector<HTMLElement>('main');
    if (!place) return null;
    if ('look' in target) return place.querySelector<HTMLElement>(target.look);
    const buttons = [...place.querySelectorAll<HTMLElement>('button, a, summary')];
    return buttons.find((element) => element.textContent?.trim() === target.press && !(element as HTMLButtonElement).disabled) ?? null;
  }
}
