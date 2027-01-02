import { StudioApi } from '../api/client';
import { ServerText } from '../api/serverText';
import { projectSelection } from '../projects/selection';

/** An error answer of a lab API, with FastAPI's "detail" as the message. */
export class LabError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'LabError';
  }
}

/**
 * Client of one lab API. The labs run as separate services; the browser
 * calls them through the studio (`/api/v1/labs/<lab>`), which checks the
 * role in the selected project, the provider of the model and the files.
 */
export class LabApi {
  private static readonly SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

  constructor(readonly lab: string) {}

  get baseUrl(): string {
    return `${window.location.origin}/api/v1/labs/${this.lab}`;
  }

  get<T>(path: string, query?: Record<string, string>): Promise<T> {
    const search = query ? `?${new URLSearchParams(query)}` : '';
    return this.send<T>(path + search, { method: 'GET' });
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.send<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  upload<T>(path: string, file: File): Promise<T> {
    const form = new FormData();
    form.append('file', file);
    return this.send<T>(path, { method: 'POST', body: form });
  }

  private async send<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    if (!LabApi.SAFE_METHODS.has(init.method ?? 'GET')) {
      const token = StudioApi.readCookie(StudioApi.CSRF_COOKIE);
      if (token) headers.set(StudioApi.CSRF_HEADER, token);
    }
    let response: Response;
    try {
      const request = new Request(this.baseUrl + path, { ...init, headers, credentials: 'same-origin' });
      response = await globalThis.fetch(await projectSelection.scope(request));
    } catch {
      throw new LabError(0, ServerText.say(`the ${this.lab} lab does not answer. Try again in a minute`));
    }
    const body = await response.json().catch(() => undefined);
    if (!response.ok) throw new LabError(response.status, ServerText.say(LabApi.detail(body) ?? `HTTP ${response.status}`));
    return body as T;
  }

  private static detail(body: unknown): string | undefined {
    const detail = (body as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === 'string') return detail;
    // A 422 of FastAPI: a list of {loc, msg}.
    if (Array.isArray(detail)) return detail.map((item: { msg?: string }) => item.msg).join('. ');
    return undefined;
  }
}

export const LABS = {
  rag: new LabApi('rag'),
  prompt: new LabApi('prompt'),
  schema: new LabApi('schema'),
  memory: new LabApi('memory'),
  review: new LabApi('review'),
};
