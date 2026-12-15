// Keep the task small: a verified error, two demonstrations and one hint.
// Never send learner IDs or use the model as the scoring authority.
export function groundedMessages(assessment,choice){
 const ar=assessment.language==="ar";
 const fact=String(assessment.verifiedDiagnostic||"").slice(0,400);
 const angle=String(assessment.options?.[choice]||"").slice(0,400);
 return ar?[
 {role:"user",content:"أنت مدرس برمجة للمبتدئين. اكتب تلميحًا عربيًا بسيطًا في جملة واحدة. حافظ على الاسم البرمجي. لا تكتب الحل.\nالخطأ: الخاصية 'color' مفقودة من التنسيق."},
 {role:"assistant",content:"راجع تعريف الخاصية color، فهي المسؤولة عن لون النص."},
 {role:"user",content:"الخطأ: الدالة 'sum' لا ترجع قيمة إلى المستدعي."},
 {role:"assistant",content:"تتبّع ناتج الدالة sum: هل يصل الناتج إلى مكان استدعائها؟"},
 {role:"user",content:"اكتب تلميحًا بالعربية فقط. لا تترجم النص ولا تضف معلومات غير مؤكدة.\nالخطأ المؤكد: "+JSON.stringify(fact)+"\nطريقة التوضيح: "+JSON.stringify(angle)+"\nالتلميح:"}
 ]:[
 {role:"user",content:"Give one short programming hint without the solution. Verified error: the field 'title' is missing."},
 {role:"assistant",content:"Check the declaration of title against the required fields."},
 {role:"user",content:"Write one English hint only. Keep identifiers. Verified error: "+JSON.stringify(fact)+"\nTeaching angle: "+JSON.stringify(angle)}
 ];
}
