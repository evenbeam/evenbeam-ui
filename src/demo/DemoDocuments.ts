import type { DocumentPieces, DocumentText, FileCheck } from '../api/types';
import { DemoFlow } from './DemoFlow';
import { demoWorkshop } from './DemoWorkshop';
import { DemoRefusal } from './DemoSettings';

const SAMPLE = 20;

/** The files of the demo: what the server would read in them. */
export class DemoDocuments {
  static async check(body: Record<string, unknown>): Promise<FileCheck | DemoRefusal> {
    const { file } = body;
    if (body.kind === 'corpus') {
      const text = file instanceof File && /\.txt$/i.test(file.name) ? await file.text() : null;
      return { rows: null, fields: [], sample: [], characters: text?.length ?? null, text };
    }
    const rows = await demoWorkshop.read(file);
    if (rows instanceof DemoRefusal) return rows;
    return { rows: rows?.length ?? 0, fields: [...new Set((rows ?? []).flatMap((row) => Object.keys(row)))], sample: (rows ?? []).slice(0, SAMPLE), characters: null, text: null };
  }

  /** The document of the demo, also for a document that the visitor added. */
  static text(url: URL): DocumentText {
    const text = DemoFlow.document;
    const number = (name: string, usual: number) => Number(url.searchParams.get(name) ?? usual);
    const find = (url.searchParams.get('find') ?? '').toLowerCase();
    const offset = number('offset', 0);
    const places: number[] = [];
    for (let at = find ? text.toLowerCase().indexOf(find) : -1; at >= 0; at = text.toLowerCase().indexOf(find, at + find.length)) places.push(at);
    return { characters: text.length, offset, text: text.slice(offset, offset + number('limit', text.length)), places };
  }

  static pieces(body: Record<string, unknown>): DocumentPieces {
    return { pieces: DemoFlow.pieces({ question: String(body.question ?? '') }, Number(body.top_k ?? 2)) };
  }
}
