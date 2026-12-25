import type {Topic} from './adaptive';
export function drill(topic:Topic,seed:number,en=false){
 const a=seed%17+1,b=a+2+Math.floor(seed/17)%6,c=b+3
 const i=seed%3
 const arr=[b,c,a]
 const item=(code:string,question:string,answer:number,steps:string[],pairs:[string,number][])=>({code,question,answer,steps,pairs})
 switch(topic){
 case 'loop':return en
  ? item('for (let i = '+a+'; i < '+b+'; i++) console.log(i);','What is the last number printed?',b-1,['Start at '+a+'.','Print and increment by 1 while i < '+b+'.','Stop before printing '+b+'.'],[['Start',a],['Last printed',b-1],['First stopped',b]])
  : item('for (let i = '+a+'; i < '+b+'; i++) console.log(i);','ما آخر رقم يُطبع؟',b-1,['يا كمبيوتر، ابدأ من '+a+'.','اطبع ثم زوّد واحدًا ما دام العدّاد أصغر من '+b+'.','عند '+b+' توقّف قبل الطباعة.'],[['البداية',a],['آخر طباعة',b-1],['أول قيمة مرفوضة',b]])
 case 'index':return en
  ? item('arr = ['+arr.join(', ')+']\narr['+i+']','What value is at the requested index?',arr[i],['Start counting at index 0.','Move '+i+' slot(s) from the first element and read the value.'],arr.map((v,j)=>['Index '+j,v]))
  : item('arr = ['+arr.join(', ')+']\narr['+i+']','ما القيمة الموجودة في الفهرس المطلوب؟',arr[i],['يا كمبيوتر، ابدأ العد من الفهرس صفر.','تحرّك '+i+' خانة من أول عنصر واقرأ القيمة.'],arr.map((v,j)=>['الفهرس '+j,v]))
 case 'assign':return en
  ? item('int x = '+a+';\nx = x + '+b+';','What is the new value of x?',a+b,['Read the old value '+a+'.','Add '+b+' and store the result back in x.'],[['Before',a],['Added',b],['After',a+b]])
  : item('int x = '+a+';\nx = x + '+b+';','كم أصبحت قيمة x؟',a+b,['يا كمبيوتر، اقرأ القيمة القديمة '+a+'.','اجمع عليها '+b+' ثم خزّن الناتج مكانها.'],[['قبل',a],['الزيادة',b],['بعد',a+b]])
 case 'join':return en
  ? item('Student.DepartmentID = '+arr[i]+'\nDepartments (ID, Room)\n'+arr.map((v,j)=>v+' → '+(v+10+j)).join('\n'),'Which room matches Student.DepartmentID = '+arr[i]+'?',arr[i]+10+i,['Take DepartmentID '+arr[i]+'.','Find the same ID and read its Room column.'],arr.map((v,j)=>['Dept '+v,v+10+j]))
  : item('Student.DepartmentID = '+arr[i]+'\nDepartments (ID, Room)\n'+arr.map((v,j)=>v+' → '+(v+10+j)).join('\n'),'ما رقم قاعة الطالب بعد ربط DepartmentID مع ID؟',arr[i]+10+i,['يا كمبيوتر، خذ رقم القسم '+arr[i]+'.','ابحث عن نفس الرقم في ID واقرأ Room في صفه.'],arr.map((v,j)=>['قسم '+v,v+10+j]))
 case 'filter':return en
  ? item('Score = ['+arr.join(', ')+']\nWHERE Score >= '+arr[i],'How many rows remain?',arr.filter(v=>v>=arr[i]).length,['Compare each score to '+arr[i]+'.','Count only values greater than or equal to it.'],arr.map(v=>[v>=arr[i]?'Kept':'Filtered out',v]))
  : item('Score = ['+arr.join(', ')+']\nWHERE Score >= '+arr[i],'كم صفًا يبقى؟',arr.filter(v=>v>=arr[i]).length,['يا كمبيوتر، قارن كل درجة بالحد '+arr[i]+'.','احسب الدرجات الأكبر أو المساوية فقط.'],arr.map(v=>[v>=arr[i]?'يبقى':'يُستبعد',v]))
 case 'html':return en
  ? item(arr.map((v,j)=>'<p '+(j===i?'id':'class')+'="note">'+v+'</p>').join('\n'),'Which number is inside the element matching #note?',arr[i],['The # selector targets id attributes.','Ignore class and read the element with id="note".'],arr.map((v,j)=>[j===i?'id':'class',v]))
  : item(arr.map((v,j)=>'<p '+(j===i?'id':'class')+'="note">'+v+'</p>').join('\n'),'ما الرقم داخل العنصر الذي يطابق ‎#note؟',arr[i],['يا كمبيوتر، الرمز # يشير إلى id.','تجاهل class واقرأ محتوى عنصر id="note".'],arr.map((v,j)=>[j===i?'id':'class',v]))
 case 'css':return en
  ? item('padding: '+a+'px '+b+'px;','How many pixels of right padding are applied?',b,['The first value sets top and bottom padding.','The second value sets right and left padding.'],[['Top & bottom',a],['Right & left',b]])
  : item('padding: '+a+'px '+b+'px;','كم بكسل للحشو الأيمن؟',b,['يا كمبيوتر، القيمة الأولى تخص أعلى وأسفل.','القيمة الثانية تخص اليمين واليسار.'],[['أعلى وأسفل',a],['يمين ويسار',b]])
 case 'binding':return en
  ? item('count = '+a+';\nbonus = '+b+';\n<p>{{ count + bonus }}</p>','What number is displayed in the paragraph?',a+b,['Replace each variable with its value.','Add them inside the braces.'],[['count',a],['bonus',b],['Displayed',a+b]])
  : item('count = '+a+';\nbonus = '+b+';\n<p>{{ count + bonus }}</p>','ما الرقم المعروض في الفقرة؟',a+b,['يا كمبيوتر، استبدل اسم كل متغير بقيمته.','اجمع القيمتين داخل الأقواس واعرض الناتج.'],[['count',a],['bonus',b],['المعروض',a+b]])
 case 'branch':{
  const pass=seed%2===0,x=pass?b:a,limit=a+1,out=pass?a+b:a
  return en
   ? item('x = '+x+';\nif (x >= '+limit+') res = '+a+' + '+b+';\nelse res = '+a+';','What is res after the condition runs?',out,['Compare x ('+x+') against '+limit+'.',pass?'The condition is true, so compute '+a+' + '+b+'.':'The condition is false, so run the else branch.'],[['x',x],['Limit',limit],['res',out]])
   : item('x = '+x+';\nif (x >= '+limit+') res = '+a+' + '+b+';\nelse res = '+a+';','ما قيمة res بعد تنفيذ الشرط؟',out,['يا كمبيوتر، قارن x ('+x+') بالحد '+limit+'.',pass?'الشرط تحقق، فنفّذ فرع if واحسب '+a+' + '+b+'.':'الشرط لم يتحقق، فتجاوز if ونفّذ فرع else.'],[['x',x],['الحد',limit],['res',out]])
 }
 case 'func':return en
  ? item('function calc(x, y) {\n  return x * 2 + y;\n}\ncalc('+a+', '+b+')','What value does the function return?',a*2+b,['Substitute '+a+' for x and '+b+' for y.','Compute '+a+' × 2 first, then add '+b+'.'],[['x × 2',a*2],['y',b],['return',a*2+b]])
  : item('function calc(x, y) {\n  return x * 2 + y;\n}\ncalc('+a+', '+b+')','ما القيمة التي تعيدها الدالة؟',a*2+b,['يا كمبيوتر، ضع '+a+' مكان x و'+b+' مكان y.','احسب '+a+' × 2 أولًا ثم اجمع '+b+' وأرجع الناتج.'],[['x × 2',a*2],['y',b],['return',a*2+b]])
 case 'object':return en
  ? item('item = { price: '+a+', tax: '+b+' };\nitem.price = item.price + 2;\nitem.price + item.tax','What is the result after updating the property?',a+2+b,['Update item.price from '+a+' to '+(a+2)+'.','Add tax ('+b+') to the updated price.'],[['price before',a],['price after',a+2],['Total',a+2+b]])
  : item('item = { price: '+a+', tax: '+b+' };\nitem.price = item.price + 2;\nitem.price + item.tax','ما الناتج بعد تعديل الخاصية؟',a+2+b,['يا كمبيوتر، عدّل price داخل الكائن من '+a+' إلى '+(a+2)+'.','اقرأ القيمة الجديدة واجمع عليها tax ('+b+').'],[['price قبل',a],['price بعد',a+2],['المجموع',a+2+b]])
 case 'collection':{
  if(seed%2===0)return en
   ? item('Stack s;\ns.push('+a+'); s.push('+b+'); s.push('+c+');\ns.pop();','What value is on top of the stack now?',b,['A stack removes the last item pushed (LIFO).','pop() removes '+c+', leaving '+b+' on top.'],[['Pushed first',a],['Top after pop',b],['Popped',c]])
   : item('Stack s;\ns.push('+a+'); s.push('+b+'); s.push('+c+');\ns.pop();','ما القيمة الموجودة الآن على قمة المكدّس؟',b,['يا كمبيوتر، المكدّس يُخرج آخر قيمة دخلت (LIFO).','pop() تزيل '+c+' فتبقى '+b+' في الأعلى.'],[['أدخل أولًا',a],['القمة بعد pop',b],['أُزيل بـ pop',c]])
  return en
   ? item('Queue q;\nq.enqueue('+a+'); q.enqueue('+b+'); q.enqueue('+c+');\nq.dequeue();','What value is returned by dequeue()?',a,['A queue removes the first item enqueued (FIFO).','The first item enqueued is '+a+'.'],[['First (dequeued)',a],['Second',b],['Third',c]])
   : item('Queue q;\nq.enqueue('+a+'); q.enqueue('+b+'); q.enqueue('+c+');\nq.dequeue();','ما القيمة التي خرجت من الطابور عند dequeue()؟',a,['يا كمبيوتر، الطابور يُخرج أول قيمة دخلت (FIFO).','أول عنصر دخل هو '+a+' فيخرج أولًا.'],[['الأول (يخرج)',a],['الثاني',b],['الثالث',c]])
 }
 case 'algo':{
  const sorted=[a,b,c,c+2,c+5],lo=seed%2,hi=4,mid=Math.floor((lo+hi)/2)
  return en
   ? item('sorted = ['+sorted.join(', ')+']\nlo = '+lo+', hi = '+hi+'\nmid = Math.floor((lo + hi) / 2)\nsorted[mid]','What value is at sorted[mid]?',sorted[mid],['Compute mid = floor(('+lo+' + '+hi+') / 2) = '+mid+'.','Read the element at index '+mid+'.'],[['lo',lo],['mid',mid],['sorted[mid]',sorted[mid]]])
   : item('sorted = ['+sorted.join(', ')+']\nlo = '+lo+', hi = '+hi+'\nmid = Math.floor((lo + hi) / 2)\nsorted[mid]','ما القيمة عند منتصف البحث sorted[mid]؟',sorted[mid],['يا كمبيوتر، احسب المنتصف: floor(('+lo+' + '+hi+') / 2) = '+mid+'.','اقرأ العنصر عند الفهرس '+mid+' في المصفوفة المرتبة.'],[['lo',lo],['mid',mid],['sorted[mid]',sorted[mid]]])
 }
 case 'aggregate':return en
  ? item('Scores (Dept, Score)\nA: '+a+'\nA: '+b+'\nB: '+c+'\nSELECT SUM(Score) FROM Scores WHERE Dept = \'A\'','What is SUM(Score) for Dept A?',a+b,['Keep only rows where Dept is A ('+a+' and '+b+').','Sum those values and ignore Dept B.'],[['First A row',a],['Second A row',b],['Sum',a+b]])
  : item('Scores (Dept, Score)\nA: '+a+'\nA: '+b+'\nB: '+c+'\nSELECT SUM(Score) FROM Scores WHERE Dept = \'A\'','ما ناتج SUM(Score) للقسم A؟',a+b,['يا كمبيوتر، اختر صفوف القسم A فقط ('+a+' و'+b+').','اجمع قيمها وتجاهل صف القسم B.'],[['صف A أول',a],['صف A ثانٍ',b],['المجموع',a+b]])
 case 'order':{
  const sorted=[a,b,c]
  return en
   ? item('Prices = ['+c+', '+a+', '+b+']\nSELECT Price FROM Items\nORDER BY Price ASC LIMIT 1 OFFSET '+i,'Which price does the query return?',sorted[i],['Sort ascending: '+sorted.join(', ')+'.','Skip '+i+' row(s) and read the next price.'],sorted.map((v,j)=>['OFFSET '+j,v]))
   : item('Prices = ['+c+', '+a+', '+b+']\nSELECT Price FROM Items\nORDER BY Price ASC LIMIT 1 OFFSET '+i,'ما السعر الذي يعيده الاستعلام؟',sorted[i],['يا كمبيوتر، رتّب الأسعار تصاعديًا: '+sorted.join('، ')+'.','تجاوز '+i+' صفًا واقرأ السعر التالي.'],sorted.map((v,j)=>['OFFSET '+j,v]))
 }
 case 'schema':{
  const commit=seed%2===0,end=commit?a+b:a
  return en
   ? item('Balance = '+a+'\nBEGIN;\nUPDATE Wallet SET Balance = Balance + '+b+';\n'+(commit?'COMMIT;':'ROLLBACK;'),'What is the final Balance?',end,['Balance started at '+a+'.',commit?'COMMIT persists the update to '+(a+b)+'.':'ROLLBACK reverts Balance to '+a+'.'],[['Before',a],['Inside tx',a+b],['Final',end]])
   : item('Balance = '+a+'\nBEGIN;\nUPDATE Wallet SET Balance = Balance + '+b+';\n'+(commit?'COMMIT;':'ROLLBACK;'),'ما قيمة Balance النهائية بعد انتهاء المعاملة؟',end,['يا كمبيوتر، الرصيد قبل المعاملة كان '+a+'.',commit?'COMMIT يثبّت التعديل فيصبح الرصيد '+(a+b)+'.':'ROLLBACK يلغي التعديل ويعيد الرصيد كما كان ('+a+').'],[['قبل',a],['أثناء المعاملة',a+b],['النهائي',end]])
 }
 case 'structure':{
  const k=i+1,children=Array.from({length:k},(_,n)=>'  <p>'+(a+n)+'</p>').join('\n')
  return en
   ? item('<section>\n'+children+'\n  <div><p>'+b+'</p></div>\n</section>','How many direct child elements are inside <section>?',k+1,['Count only direct children of <section>.','The <p> inside <div> is a child of <div>, not <section>.'],[['Direct <p>',k],['Direct <div>',1],['Total direct',k+1]])
   : item('<section>\n'+children+'\n  <div><p>'+b+'</p></div>\n</section>','كم عنصرًا ابنًا مباشرًا داخل <section>؟',k+1,['يا كمبيوتر، عدّ العناصر الموجودة مباشرة داخل <section> فقط.','الفقرة داخل <div> تابعة لـ <div> وليست ابنًا مباشرًا لـ <section>.'],[['عناصر <p> مباشرة',k],['عنصر <div> مباشر',1],['المجموع المباشر',k+1]])
 }
 case 'forms':{
  const vals=[a-1,a,seed%2===0?a+1:b+1,i===0?b:c],ok=vals.filter(v=>v>=a&&v<=b)
  return en
   ? item('<input type="number" min="'+a+'" max="'+b+'" />\nTest values: ['+vals.join(', ')+']','How many values from the list are valid?',ok.length,['The input accepts values from '+a+' to '+b+' inclusive.','Check each value and count the valid ones.'],vals.map(v=>[v>=a&&v<=b?'Valid':'Invalid',v]))
   : item('<input type="number" min="'+a+'" max="'+b+'" />\nقيم للتجربة: ['+vals.join(', ')+']','كم قيمة من القائمة يقبلها الحقل؟',ok.length,['يا كمبيوتر، الحقل يقبل أي قيمة بين '+a+' و'+b+' شاملًا الحدين.','اختبر كل رقم في القائمة وعدّ المقبول فقط.'],vals.map(v=>[v>=a&&v<=b?'مقبول':'مرفوض',v]))
 }
 case 'media':{
  const rows=i+2,cols=(Math.floor(seed/3)%3)+2
  const row='  <tr>'+Array.from({length:cols},(_,n)=>'<td>'+(a+n)+'</td>').join('')+'</tr>'
  return en
   ? item('<table>\n'+Array.from({length:rows},()=>row).join('\n')+'\n</table>','How many <td> cells are in the table?',rows*cols,['Count rows ('+rows+') and cells per row ('+cols+').','Multiply: '+rows+' × '+cols+'.'],[['Rows <tr>',rows],['Cells/row <td>',cols],['Total cells',rows*cols]])
   : item('<table>\n'+Array.from({length:rows},()=>row).join('\n')+'\n</table>','كم خلية <td> موجودة في الجدول بالكامل؟',rows*cols,['يا كمبيوتر، عدّ صفوف <tr> ('+rows+') وعدد خلايا <td> في كل صف ('+cols+').','اضرب عدد الصفوف في عدد الخلايا: '+rows+' × '+cols+'.'],[['الصفوف <tr>',rows],['خلايا الصف <td>',cols],['إجمالي الخلايا',rows*cols]])
 }
 case 'selector':{
  const tag=i===0?'<p>Text</p>':i===1?'<p class="card">Text</p>':'<p id="hero" class="card">Text</p>'
  const win=[a,b,c][i]
  return en
   ? item('p { font-size: '+a+'px; }\n.card { font-size: '+b+'px; }\n#hero { font-size: '+c+'px; }\n'+tag,'What font-size (px) applies to the paragraph?',win,['Specificity: #id beats .class, which beats tag.','Choose the strongest matching rule.'],[['Tag p',a],['Class .card',b],['ID #hero',c]])
   : item('p { font-size: '+a+'px; }\n.card { font-size: '+b+'px; }\n#hero { font-size: '+c+'px; }\n'+(i===0?'<p>نص</p>':i===1?'<p class="card">نص</p>':'<p id="hero" class="card">نص</p>'),'ما حجم الخط المطبق على الفقرة بالبكسل؟',win,['يا كمبيوتر، أسبقية المحددات: المعرّف # أقوى من الفئة . وأقوى من الوسم.',i===2?'العنصر يحمل #hero فتفوز قاعدته.':i===1?'العنصر يحمل .card فتفوز قاعدته.':'العنصر يطابق الوسم p فقط فتفوز قاعدته.'],[['الوسم p',a],['الفئة .card',b],['المعرّف #hero',c]])
 }
 case 'flexgrid':{
  const cols=i+2,w=a*10,g=(b%5+1)*5,total=cols*w+(cols-1)*g
  return en
   ? item('display: grid;\ngrid-template-columns: repeat('+cols+', '+w+'px);\ngap: '+g+'px;','What is the total grid width (px)?',total,['Columns width: '+cols+' × '+w+' = '+(cols*w)+'.','There are '+(cols-1)+' gaps of '+g+'px between columns.'],[['Columns width',cols*w],['Gaps ('+(cols-1)+')',(cols-1)*g],['Total width',total]])
   : item('display: grid;\ngrid-template-columns: repeat('+cols+', '+w+'px);\ngap: '+g+'px;','ما العرض الكلي للشبكة (الأعمدة + الفواصل بينها) بالبكسل؟',total,['يا كمبيوتر، احسب عرض الأعمدة: '+cols+' × '+w+' = '+(cols*w)+'.','يوجد '+(cols-1)+' فاصلًا بين '+cols+' أعمدة، فاجمع '+(cols-1)+' × '+g+'.'],[['عرض الأعمدة',cols*w],['الفواصل ('+(cols-1)+')',(cols-1)*g],['العرض الكلي',total]])
 }
 case 'box':{
  const w=a*10,p=b,bd=i+1,total=w+2*p+2*bd
  return en
   ? item('box-sizing: content-box;\nwidth: '+w+'px;\npadding: '+p+'px;\nborder: '+bd+'px solid;','What is the total rendered box width (px)?',total,['In content-box, left+right padding and border add to width.','Compute '+w+' + (2 × '+p+') + (2 × '+bd+').'],[['width',w],['Padding ×2',2*p],['Border ×2',2*bd]])
   : item('box-sizing: content-box;\nwidth: '+w+'px;\npadding: '+p+'px;\nborder: '+bd+'px solid;','ما العرض الكلي للصندوق على الشاشة بالبكسل؟',total,['يا كمبيوتر، في content-box يُضاف الحشو والحدود من اليمين واليسار إلى width.','احسب '+w+' + (2 × '+p+') + (2 × '+bd+').'],[['width',w],['حشو جانبي ×2',2*p],['حدود جانبية ×2',2*bd]])
 }
 case 'signal':return en
  ? item('count = signal('+a+');\ntotal = computed(() => count() * 2);\ncount.update(v => v + '+b+');\ntotal()','What value does total() return now?',(a+b)*2,['update changes count from '+a+' to '+(a+b)+'.','computed recalculates: '+(a+b)+' × 2.'],[['count before',a],['count after',a+b],['total()',(a+b)*2]])
  : item('count = signal('+a+');\ntotal = computed(() => count() * 2);\ncount.update(v => v + '+b+');\ntotal()','ما القيمة الجديدة التي يعيدها total()؟',(a+b)*2,['يا كمبيوتر، update تغيّر count من '+a+' إلى '+(a+b)+'.','computed يعيد الحساب تلقائيًا: '+(a+b)+' × 2.'],[['count قبل',a],['count بعد',a+b],['total()',((a+b)*2)]])
 case 'component':{
  const show=seed%2===0,items=show?b:a,limit=a+1,out=show?items+b:items
  return en
   ? item('items = '+items+'; bonus = '+b+';\n@if (items >= '+limit+') {\n  <p>{{ items + bonus }}</p>\n} @else {\n  <p>{{ items }}</p>\n}','What number does the template render?',out,['Check @if: is '+items+' >= '+limit+'?',show?'True, so render items + bonus.':'False, so render the @else branch (items).'],[['items',items],['Limit',limit],['Rendered',out]])
   : item('items = '+items+'; bonus = '+b+';\n@if (items >= '+limit+') {\n  <p>{{ items + bonus }}</p>\n} @else {\n  <p>{{ items }}</p>\n}','ما الرقم الذي يعرضه القالب؟',out,['يا كمبيوتر، افحص شرط @if: هل '+items+' >= '+limit+'؟',show?'الشرط صحيح، فيُعرض items + bonus.':'الشرط غير صحيح، فيُعرض فرع @else وهو items فقط.'],[['items',items],['الحد',limit],['المعروض',out]])
 }
 }
}
