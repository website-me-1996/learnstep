import {it,expect} from 'vitest';
import {setIntelligenceCatalog,teach} from './intelligence';
import {BILINGUAL_CONCEPTS} from './bilingual-concepts';
import {catalog} from './intelligence-catalog';
import {missingColumn} from '../practice/missing-column';
setIntelligenceCatalog(catalog);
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
it('defaults concept retrieval to the active attempt track while honoring explicit language overrides',()=>{
  const jsFunctions=teach('اشرح الدوال','js','');
  expect(jsFunctions).toContain('الدوال');
  expect(jsFunctions).not.toContain('CSS');

  const csharpObject=teach('اشرح object','csharp','');
  expect(csharpObject).not.toContain('object-fit');
  expect(csharpObject).not.toContain('object-position');
  expect(csharpObject).toContain('مش متأكد');

  const explicitCss=teach('اشرح الدوال في CSS','js','');
  expect(explicitCss).toContain('CSS');

  const explicitCssObject=teach('اشرح object في CSS','csharp','');
  expect(explicitCssObject).toContain('object-fit');

  const explicitArabicJs=teach('اشرح الدوال في جافاسكربت','html','');
  expect(explicitArabicJs).toContain('Functions');
  expect(explicitArabicJs).not.toContain('CSS');

  const languageOnly=teach('اشرح CSS','js','');
  expect(languageOnly).toContain('CSS');

  const globalFallback=teach('اشرح الدوال','','');
  expect(globalFallback).toContain('الدوال');
});
it('supports English diagnostic and conceptual Q&A without leaking Arabic catalog text',()=>{
  expect(teach('where is my error?','js','Line 2: check condition','en')).toBe('Line 2: check condition');
  expect(teach('difference between where and having','database','','en')).toContain('GROUP BY');
  expect(teach('compare inner and left join','database','','en')).toContain('NULL');
  expect(teach('how does a signal work?','angular','','en')).toContain('count()');
  const groupCount=teach('explain GROUP BY and COUNT','database','Check COUNT clause','en');
  expect(groupCount).toContain('GROUP BY');
  expect(groupCount).not.toMatch(/[\u0600-\u06FF]/);
  const translated=teach('explain CSS','css','Check selector','en',(_t,text)=>text.includes('CSS')?'CSS styles web pages.':'Styled lesson');
  expect(translated).not.toMatch(/[\u0600-\u06FF]/);
  expect(teach('what is class?','css','','en')).toContain('.class selector');
  expect(teach('what is class?','csharp','','en')).toContain('blueprint');
});
it('handles Egyptian Arabic & English concept contrasts and re-explanation follow-ups',()=>{
  expect(teach('الفرق بين let و const','js','')).toContain('const');
  expect(teach('ايه الفرق بين padding و margin','css','')).toContain('padding');
  expect(teach('الفرق بين map و filter','js','')).toContain('map');
  expect(teach('الفرق بين Write و WriteLine','csharp','')).toContain('WriteLine');
  expect(teach('الفرق بين primary key و foreign key','database','')).toContain('PRIMARY KEY');

  const enFlexGrid=teach('flexbox vs grid','css','','en');
  expect(enFlexGrid).toContain('Flexbox');
  expect(enFlexGrid).not.toMatch(/[\u0600-\u06FF]/);

  const enLetConst=teach('difference between let and const','js','','en');
  expect(enLetConst).toContain('const');
  expect(enLetConst).not.toMatch(/[\u0600-\u06FF]/);

  expect(teach('بسطها شوية','js','Line 1','ar',undefined,()=>'ALT-AR')).toBe('ALT-AR');
  expect(teach('explain another way','js','Line 1','en',undefined,()=>'ALT-EN')).toBe('ALT-EN');

  // Every English concept & example must stay strictly Arabic-free
  for(const entry of BILINGUAL_CONCEPTS){
    expect(entry.en).not.toMatch(/[\u0600-\u06FF]/);
    if(entry.example){
      const enExample=Array.isArray(entry.example)?entry.example[1]:entry.example;
      expect(enExample).not.toMatch(/[\u0600-\u06FF]/);
    }
  }
  const divSpanEn=teach('example of div and span','html','','en');
  expect(divSpanEn).toContain('Price:');
  expect(divSpanEn).not.toMatch(/[\u0600-\u06FF]/);
  const hrefSrcEn=teach('example of href and src','html','','en');
  expect(hrefSrcEn).toContain('About');
  expect(hrefSrcEn).not.toMatch(/[\u0600-\u06FF]/);
});
it('keeps all concepts',()=>expect(new Set(catalog.map(x=>x.id)).size).toBe(624));
it('names a single missing field without guessing aliases',()=>{
  const query='SELECT Name, Score FROM Students';
  expect(missingColumn(query,['name'])?.[0]).toContain('Score');
  expect(missingColumn(query,['Other'])).toBeUndefined();
  expect(missingColumn(query,['Name','Score'])).toBeUndefined();
  expect(missingColumn('SELECT Name, AVG(Score) AS total FROM Students',['Name'])).toBeUndefined();
});
