import type { Cut } from '../shared/types.ts';

export type CsvCut = Pick<Cut, 'code' | 'start' | 'end' | 'crop' | 'title'>;

const HEADER = 'codigo,entrada,saida,duracao_s,recorte,titulo';

/** Divide uma linha de CSV respeitando aspas, inclusive aspas duplas escapadas dentro do campo. */
function splitRow(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted && ch === '"' && line[i + 1] === '"') {
      field += '"';
      i += 1;
    } else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) {
      fields.push(field);
      field = '';
    } else field += ch;
  }
  fields.push(field);
  return fields;
}

function timecode(text: string, row: number): number {
  const match = /^(\d{2,}):(\d{2}):(\d{2})$/.exec(text.trim());
  if (!match) throw new Error(`linha ${row}: tempo "${text}" não está no formato HH:MM:SS.`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

/** Lê o cortes.csv que o Decupa exporta (codigo,entrada,saida,duracao_s,recorte,titulo). */
export function parseCutsCsv(text: string): CsvCut[] {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .filter((l) => l.trim());
  if (lines[0]?.trim() !== HEADER) throw new Error(`cabeçalho inesperado: esperado "${HEADER}".`);
  return lines.slice(1).map((line, i) => {
    const [code, start, end, , crop, title] = splitRow(line);
    const row = i + 2;
    if (!code || title === undefined) throw new Error(`linha ${row}: faltam colunas.`);
    const cut = {
      code,
      title,
      start: timecode(start ?? '', row),
      end: timecode(end ?? '', row),
      crop: Number(crop),
    };
    if (!(cut.end > cut.start)) throw new Error(`linha ${row}: a saída tem que vir depois da entrada.`);
    if (!Number.isFinite(cut.crop) || cut.crop < 0 || cut.crop > 1)
      throw new Error(`linha ${row}: recorte "${crop}" fora de 0 a 1.`);
    return cut;
  });
}
