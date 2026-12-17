import {it,expect} from 'vitest';
import {teach} from './intelligence';
import {catalog} from './intelligence-catalog';
import {missingColumn} from '../practice/missing-column';
it('keeps the checker authoritative',()=>{
  expect(teach('فين الغلط','database','Score')).toBe('Score');
  expect(teach('فين الغلط','html','id')).toBe('id');
});
it('matches the correct join and handles mixed requests',()=>{
  expect(teach('اشرح left join','database','')).toContain('NULL');
  expect(teach('اشرح for و join','database','')).toContain('تقصد');
  expect(teach('الفرق بين where و having','database','')).toContain('التجميع');
  expect(teach('اشرح اسلوب المذاكرة','js','')).not.toContain('حلقة');
});
it('keeps all concepts',()=>expect(new Set(catalog.map(x=>x.id)).size).toBe(614));
it('names a single missing field without guessing aliases',()=>{
  const query='SELECT Name, Score FROM Students';
  expect(missingColumn(query,['name'])?.[0]).toContain('Score');
  expect(missingColumn(query,['Other'])).toBeUndefined();
  expect(missingColumn(query,['Name','Score'])).toBeUndefined();
  expect(missingColumn('SELECT Name, AVG(Score) AS total FROM Students',['Name'])).toBeUndefined();
});
