import type { DocumentPieces, DocumentText, FieldRule, FileCheck } from '../api/types';
import { DemoFields } from './DemoFields';
import { DemoFlow } from './DemoFlow';
import { demoWorkshop } from './DemoWorkshop';
import { DemoRefusal } from './DemoSettings';

const SAMPLE = 20;
/** How near the pieces are, the best first. */
const SCORES = [0.84, 0.71, 0.44, 0.31];

/** The files of the demo: what the server would read in them. */
export class DemoDocuments {
  static async check(body: Record<string, unknown>): Promise<FileCheck | DemoRefusal> {
    const { file } = body;
    if (body.kind === 'corpus') {
      const text = file instanceof File && /\.txt$/i.test(file.name) ? await file.text() : null;
      return { rows: null, fields: [], sample: [], wrong_rows: [], characters: text?.length ?? null, text };
    }
    const rows = await demoWorkshop.read(file);
    if (rows instanceof DemoRefusal) return rows;
    const read = DemoFields.read(rows ?? [], typeof body.rules === 'string' ? (JSON.parse(body.rules) as { rules: FieldRule[] }).rules : undefined);
    return { ...read, rows: rows?.length ?? 0, fields: [...new Set((rows ?? []).flatMap((row) => Object.keys(row)))], sample: (rows ?? []).slice(0, SAMPLE), characters: null, text: null };
  }

  /** The document of the demo, also for a document that the visitor added. */
  static text(body: Record<string, unknown>): DocumentText {
    const text = DemoFlow.document;
    const find = String(body.find ?? '').toLowerCase();
    const offset = Number(body.offset ?? 0);
    const places: number[] = [];
    for (let at = find ? text.toLowerCase().indexOf(find) : -1; at >= 0; at = text.toLowerCase().indexOf(find, at + find.length)) places.push(at);
    return { characters: text.length, offset, text: text.slice(offset, offset + Number(body.limit ?? text.length)), places };
  }

  static pieces(body: Record<string, unknown>): DocumentPieces {
    const pieces = DemoFlow.pieces({ question: String(body.question ?? '') }, Number(body.top_k ?? 2));
    return { pieces, scores: pieces.map((_, index) => SCORES[index] ?? 0.1) };
  }
}
