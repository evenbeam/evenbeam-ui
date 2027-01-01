/**
 * The password again, before an action that is hard to undo. The API answers
 * such a request with `confirm_password`. The window asks for the password,
 * and then the same request goes out again: a page does not know about it.
 */
export class Confirmation {
  static readonly CODE = 'confirm_password';
  private ask: (() => Promise<boolean>) | null = null;
  private open: Promise<boolean> | null = null;

  /** The window of the app frame. Returns the way to take it away again. */
  listen(ask: () => Promise<boolean>): () => void {
    this.ask = ask;
    return () => {
      if (this.ask === ask) this.ask = null;
    };
  }

  /** Sends a request; on `confirm_password`, asks and sends it one more time. */
  async send(request: Request, fetch: (request: Request) => Promise<Response>): Promise<Response> {
    const again = request.clone();
    const response = await fetch(request);
    if (response.status !== 403 || !this.ask || !(await Confirmation.isAsked(response))) return response;
    return (await this.confirmed()) ? fetch(again) : response;
  }

  /** Two requests at the same time open one window. */
  private confirmed(): Promise<boolean> {
    this.open ??= this.ask!().finally(() => (this.open = null));
    return this.open;
  }

  private static async isAsked(response: Response): Promise<boolean> {
    const body = (await response
      .clone()
      .json()
      .catch(() => null)) as { error?: { code?: string } } | null;
    return body?.error?.code === Confirmation.CODE;
  }
}

export const confirmation = new Confirmation();
