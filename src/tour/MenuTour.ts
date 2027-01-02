/** One place that the tour points at, and what it is for in one line. */
export interface TourStop {
  /** The value of `data-tour` on the element. */
  target: string;
  title: string;
  text: string;
}

/** The tour of the menus: whether it is open, and the elements it points at. */
export class MenuTour {
  private static open = false;
  private static listeners = new Set<() => void>();

  static isOpen(): boolean {
    return MenuTour.open;
  }

  static set(open: boolean): void {
    MenuTour.open = open;
    MenuTour.listeners.forEach((listener) => listener());
  }

  static subscribe(listener: () => void): () => void {
    MenuTour.listeners.add(listener);
    return () => MenuTour.listeners.delete(listener);
  }

  static element(stop: TourStop): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-tour="${stop.target}"]`);
  }

  /** The stops that are on the screen now: a narrow screen hides the menus. */
  static visible(stops: TourStop[]): TourStop[] {
    return stops.filter((stop) => (MenuTour.element(stop)?.getClientRects().length ?? 0) > 0);
  }
}
