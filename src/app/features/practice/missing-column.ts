import type {Pair} from './lab-model';

// Restrict feedback to simple, unique column names. Expressions and aliases stay with the checker.
export function missingColumn(reference:string, actual?:readonly string[]):Pair|undefined {
  const fields=/^\s*select\s+([a-z_]\w*(?:\s*,\s*[a-z_]\w*)*)\s+from\s/i.exec(reference)?.[1];
  if(!fields||!actual?.length)return;
  const names=fields.split(/\s*,\s*/);
  if(names.length!==actual.length+1)return;
  const expected=names.map(s=>s.toLowerCase());
  const seen=new Set(actual.map(s=>s.toLowerCase()));
  if(new Set(expected).size!==names.length||seen.size!==actual.length)return;
  const absent=names.filter(n=>!seen.has(n.toLowerCase()));
  if(absent.length!==1)return;
  return ['العمود '+absent[0]+' ناقص في النتيجة. راجع ترتيبه بعد SELECT.',
    'The result is missing '+absent[0]+'. Check the column order after SELECT.'];
}
