/** Whether a user closed the explanation of the gate. The browser keeps it. */
export class GateIntro {
  private static readonly PREFIX = 'evenbeam.gate-intro.';
  private static listeners = new Set<() => void>();

  static isClosed(username: string): boolean {
    return window.localStorage.getItem(GateIntro.PREFIX + username) === 'closed';
  }

  static set(username: string, closed: boolean): void {
    if (closed) window.localStorage.setItem(GateIntro.PREFIX + username, 'closed');
    else window.localStorage.removeItem(GateIntro.PREFIX + username);
    GateIntro.listeners.forEach((listener) => listener());
  }

  static subscribe(listener: () => void): () => void {
    GateIntro.listeners.add(listener);
    return () => GateIntro.listeners.delete(listener);
  }
}
