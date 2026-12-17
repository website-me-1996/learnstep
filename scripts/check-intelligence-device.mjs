// Build an offline, opt-in measurement page. No server, user input, identifiers or analytics.
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
const out=await build({stdin:{resolveDir:process.cwd(),contents:`
import {teach} from './src/app/features/lessons/intelligence'
const cases=[['اشرح LEFT JOIN','NULL'],['الفرق بين WHERE و HAVING','التجميع'],['اشرح SELF JOIN','مدير'],['ايه الفرق بين id و class','مشاركة'],['اشرح for و join','تقصد'],['فين الغلط','Score'],['اديني مثال على GROUP BY','GROUP BY']]
document.querySelector('button').onclick=async function(){
this.disabled=true
const box=document.querySelector('output')
box.innerText='جارٍ القياس…'
const t=[], wrong=new Set()
for(let i=0;i<10;i++){
for(const [question,want] of cases){
const start=performance.now()
const text=teach(question,'database','العمود Score ناقص')
t.push(performance.now()-start)
if(!text.includes(want))wrong.add(question)
}
await new Promise(r=>requestAnimationFrame(r))
}
t.sort((a,b)=>a-b)
const heap=performance.memory?.usedJSHeapSize
box.innerText=['عرض الشاشة '+innerWidth+' px','عدد المحاولات '+t.length,'تطابق مؤشرات الإجابة '+(cases.length-wrong.size)+' / '+cases.length,'زمن الاستجابة في 95٪ من المحاولات حتى '+t[Math.ceil(t.length*.95)-1].toFixed(2)+' ms',heap?'ذاكرة JavaScript التقريبية '+(heap/1048576).toFixed(1)+' MB':'قياس الذاكرة غير متاح','الأسئلة غير المطابقة '+([...wrong].join('، ')||'لا يوجد')].join('\\\n')
this.disabled=false
}`},bundle:true,minify:true,write:false})
writeFileSync('../Learn-Step-Mobile.html','<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Learn Step</title><style>body{font:17px/1.9 Arial;color:#143e35;background:#edf5f1;padding:20px;max-width:500px;margin:auto}button{font:inherit;color:white;border:none;background:#00694b;border-radius:12px;padding:10px 24px}output{display:block;white-space:pre-wrap;border-radius:12px;padding:18px;margin-top:20px;background:white}</style><h2>Learn Step · اختبار الهاتف</h2><p>يقيس محرك الشرح وحده على جهازك. لا يرسل أي بيانات. اجعل الصفحة مفتوحة حتى تظهر النتيجة.</p><button>ابدأ القياس</button><output>سبعة أسئلة تتكرر عشر مرات. الاختبار يتحقق من كلمات محددة في الإجابات.</output><script>'+out.outputFiles[0].text.replace(/<\/script/gi,'<\\\/script')+'</script></html>')
