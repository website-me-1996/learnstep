import type {Topic} from './adaptive';
export function drill(topic:Topic,seed:number){
 const a=seed%17+1,b=a+2+Math.floor(seed/17)%6,c=b+3
 const i=seed%3
 const arr=[b,c,a]
 const item=(code:string,question:string,answer:number,steps:string[],pairs:[string,number][])=>({code,question,answer,steps,pairs})
 switch(topic){
 case 'loop':return item('for (let i = '+a+'; i < '+b+'; i++) console.log(i);','ما آخر رقم يُطبع؟',b-1,['يا كمبيوتر، ابدأ من '+a+'.','اطبع ثم زوّد واحدًا ما دام العدّاد أصغر من '+b+'.','عند '+b+' توقّف قبل الطباعة.'],[['البداية',a],['آخر طباعة',b-1],['أول قيمة مرفوضة',b]])
 case 'index':return item('arr = ['+arr.join(', ')+']\narr['+i+']','ما القيمة الموجودة في الفهرس المطلوب؟',arr[i],['يا كمبيوتر، ابدأ العد من الفهرس صفر.','تحرّك '+i+' خانة من أول عنصر واقرأ القيمة.'],arr.map((v,j)=>['الفهرس '+j,v]))
 case 'assign':return item('int x = '+a+';\nx = x + '+b+';','كم أصبحت قيمة x؟',a+b,['يا كمبيوتر، اقرأ القيمة القديمة '+a+'.','اجمع عليها '+b+' ثم خزّن الناتج مكانها.'],[['قبل',a],['الزيادة',b],['بعد',a+b]])
 case 'join':return item('Student.DepartmentID = '+arr[i]+'\nDepartments (ID, Room)\n'+arr.map((v,j)=>v+' → '+(v+10+j)).join('\n'),'ما رقم قاعة الطالب بعد ربط DepartmentID مع ID؟',arr[i]+10+i,['يا كمبيوتر، خذ رقم القسم '+arr[i]+'.','ابحث عن نفس الرقم في ID واقرأ Room في صفه.'],arr.map((v,j)=>['قسم '+v,v+10+j]))
 case 'filter':return item('Score = ['+arr.join(', ')+']\nWHERE Score >= '+arr[i],'كم صفًا يبقى؟',arr.filter(v=>v>=arr[i]).length,['يا كمبيوتر، قارن كل درجة بالحد '+arr[i]+'.','احسب الدرجات الأكبر أو المساوية فقط.'],arr.map(v=>[v>=arr[i]?'يبقى':'يُستبعد',v]))
 case 'html':return item(arr.map((v,j)=>'<p '+(j===i?'id':'class')+'="note">'+v+'</p>').join('\n'),'ما الرقم داخل العنصر الذي يطابق ‎#note؟',arr[i],['يا كمبيوتر، الرمز # يشير إلى id.','تجاهل class واقرأ محتوى عنصر id="note".'],arr.map((v,j)=>[j===i?'id':'class',v]))
 case 'css':return item('padding: '+a+'px '+b+'px;','كم بكسل للحشو الأيمن؟',b,['يا كمبيوتر، القيمة الأولى تخص أعلى وأسفل.','القيمة الثانية تخص اليمين واليسار.'],[['أعلى وأسفل',a],['يمين ويسار',b]])
 case 'binding':return item('count = '+a+';\nbonus = '+b+';\n<p>{{ count + bonus }}</p>','ما الرقم المعروض في الفقرة؟',a+b,['يا كمبيوتر، استبدل اسم كل متغير بقيمته.','اجمع القيمتين داخل الأقواس واعرض الناتج.'],[['count',a],['bonus',b],['المعروض',a+b]])
 }
}
