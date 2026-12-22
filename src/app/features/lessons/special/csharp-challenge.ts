import {runProgram,type Run,type TraceItem} from "./csharp-engine/csharp-runtime.ts";
interface Expression{op?:string;left?:Expression;right?:Expression;expression?:Expression;args?:Expression[];indices?:Expression[]}
interface Statement{kind:string;name?:string;update?:Statement|string;target?:Expression;expression?:Expression;condition?:Expression;method?:string;body?:Statement|Statement[];consequent?:Statement;alternate?:Statement;initializer?:Statement;creator?:Statement;methods?:Map<string,Statement>}
interface RuntimeTrace extends TraceItem{kind:string;name?:string;reads:string[];call?:{name:string};collectionOps?:{method:string}[];accesses?:{name:string;mode:string;indices:unknown[]}[];fields?:{field:string;mode:string}[];loop?:{kind:string;depth:number;phase:string};clause?:string}
type RuntimeResult=Omit<Run,'trace'>&{trace:RuntimeTrace[];statements:Statement[];variables:Record<string,{type:string;value:unknown}>};
interface Challenge{output?:string;differentOutput?:boolean;declared?:string[];types?:Record<string,string>;read?:string[];printed?:string[];minPrints?:number;values?:Record<string,unknown>;calls?:Record<string,number>;operation?:string;operationIn?:string;methods?:string[];branching?:boolean;elseRequired?:boolean;elseIfRequired?:boolean;indexAccess?:{name:string;mode:string;rank:number};fieldAccess?:{name:string;mode:string};loop?:{kind:string;depth?:number;effect?:string;reads?:string[];jumps?:string[]};cases?:{inputs?:object;stdin?:string;output:string}[];updated?:string[];conditionReads?:string[]}
interface CheckResult{passed:boolean;result?:RuntimeResult;message:string;error?:{line:number;code:string;message:string}}
const LOOP_KINDS = new Set(['while', 'for', 'foreach']);
function allStatements(statements:Statement[]):Statement[] {
  const result:Statement[] = [];
  for (const statement of statements) {
    result.push(statement);
    if (statement.kind === 'block') result.push(...allStatements(statement.body as Statement[]));
    if (statement.kind === 'if') {
      result.push(...allStatements([statement.consequent!]));
      if (statement.alternate) result.push(...allStatements([statement.alternate]));
    }
    if (LOOP_KINDS.has(statement.kind)) {
      if (statement.initializer) result.push(statement.initializer);
      result.push(...allStatements([statement.body as Statement]));
      if (statement.update) result.push(statement.update as Statement);
    }
    if (statement.kind === 'function') result.push(...allStatements((statement.body as Statement).body as Statement[]));
    if (statement.kind === 'class') {
      if (statement.creator) result.push(...allStatements((statement.creator.body as Statement).body as Statement[]));
      for (const method of statement.methods!.values()) result.push(...allStatements((method.body as Statement).body as Statement[]));
    }
  }
  return result;
}

export function checkChallenge(source:string,raw:Record<string,unknown>,baselineOutput:string|null=null,stdin=typeof raw['stdin']==='string'?raw['stdin']:''):CheckResult {
  const challenge=raw as Challenge;
  let result:RuntimeResult;try{result=runProgram(source,{},stdin) as RuntimeResult;}catch(error){return {passed:false,message:error instanceof Error?error.message:String(error),error:error as CheckResult['error']};}
  const statements=allStatements(result.statements);
  const fail=(message:string):CheckResult=>({passed:false,result,message});
  const outputDifference=(actual:string,expected:string)=>{
    const got=actual.split('\n'),wanted=expected.split('\n');
    let i=0;while(i<Math.max(got.length,wanted.length)&&got[i]===wanted[i])i++;
    return 'أول اختلاف في سطر الناتج رقم '+(i+1)+'. راجع القيمة أو أمر الطباعة في محاولتك.';
  };
  if(challenge.output!==undefined&&result.output!==challenge.output)return fail(outputDifference(result.output,challenge.output));
  if(challenge.differentOutput&&result.output===baselineOutput)return fail('غيّر قيمة تؤثر في الناتج، ثم شغّل. تغيير المسافات أو التعليقات وحده لا يغيّر التنفيذ.');
  for(const name of challenge.declared||[])if(!statements.some(s=>s.kind==='declare'&&s.name===name))return fail('أنشئ المتغير «'+name+'» واستخدمه في الحل.');
  for(const[name,type]of Object.entries(challenge.types||{}))if(result.variables[name]?.type!==type)return fail('استخدم النوع '+type+' للمتغير «'+name+'» كما تطلب الخطوة؛ تشابه المخرجات لا يثبت النوع.');
  for(const name of challenge.read||[])if(!result.trace.some(t=>t.reads.includes(name)))return fail('استخدم قيمة المتغير «'+name+'» في التنفيذ؛ كتابة الناتج مباشرة لا تثبت الفكرة.');
  for(const name of challenge.printed||[])if(!result.trace.some(t=>t.kind==='print'&&t.reads.includes(name)))return fail('اطبع قيمة المتغير «'+name+'» باسمه؛ كتابة الناتج يدويًا لا تثبت قراءة المتغير.');
  if(challenge.minPrints&&result.trace.filter(t=>t.kind==='print').length<challenge.minPrints)return fail('أضف أوامر الطباعة المطلوبة، ثم راقب ترتيبها.');

  for(const[name,expected]of Object.entries(challenge.values||{}))if(result.variables[name]?.value!==expected)return fail('راجع القيمة النهائية للمتغير «'+name+'».');
  for (const [name, count] of Object.entries(challenge.calls || {})) {
    const reached = result.trace.reduce((total, step) => total + Number(step.kind === 'call' && step.call?.name === name) +
      (step.collectionOps?.filter(operation => operation.method === name).length ?? 0), 0);
    if (reached < count) {
      return fail('استدعِ الدالة «' + name + '» في المهمة المطلوبة.');
    }
  }
  if (challenge.operation) {
    const matchesOperation = statements.some(statement => {
      if (challenge.operationIn && statement.name !== challenge.operationIn) return false;
      return statement.update === challenge.operation || containsOperator(statement.target, challenge.operation!) ||
        containsOperator(statement.expression || statement.condition, challenge.operation!);
    });
    if (!matchesOperation) return fail('استخدم المعامل ' + challenge.operation + (challenge.operationIn ? ' لحساب «' + challenge.operationIn + '».' : ' لحساب النتيجة المطلوبة.'));
  }
  if(challenge.methods&&!challenge.methods.every(m=>statements.some(s=>s.method===m)))return fail('استخدم أمر الطباعة المطلوب في هذه الخطوة.');
  if(challenge.branching&&!statements.some(s=>s.kind==='if'))return fail('استخدم if ليختار البرنامج متى ينفذ الأمر.');
  if(challenge.elseRequired&&!statements.some(s=>s.kind==='if'&&s.alternate))return fail('أضف مسار else عندما لا يتحقق الشرط.');
  const conditionReads = new Set(), executedUpdates = new Set();
  const loopReads = new Set(), loopJumps = new Set();
  let hasLoopEffect = false;
  let testedElseIf = false;
  let reachedIndex = false;
  let reachedField = false;
  const observe = (trace:RuntimeTrace[]) => {
    for (const step of trace) {
      if(step.kind==='assign' && step.name) executedUpdates.add(step.name);
      const required = challenge.indexAccess;
      if (required && step.accesses?.some(access => access.name === required.name &&
        access.mode === required.mode && access.indices.length === required.rank)) reachedIndex = true;
      const field = challenge.fieldAccess;
      if (field && step.fields?.some(access => access.field === field.name && access.mode === field.mode)) reachedField = true;
      if (challenge.loop && step.loop && step.loop.kind === challenge.loop.kind && step.loop.depth >= (challenge.loop.depth ?? 1)) {
        if (step.kind === 'loop-condition') for (const name of step.reads) loopReads.add(name);
        if (step.kind === 'break' || step.kind === 'continue') loopJumps.add(step.kind);
        if (challenge.loop.effect === 'print' && step.kind === 'print') hasLoopEffect = true;
        if (step.kind === 'assign' && step.name === challenge.loop.effect && step.loop.phase !== 'initialize') hasLoopEffect = true;
      }
      if (step.kind !== 'condition') continue;
      for (const name of step.reads) conditionReads.add(name);
      if (step.clause === 'else if') testedElseIf = true;
    }
  };
  observe(result.trace);
  for (const [caseIndex,example] of (challenge.cases || []).entries()) {
    try {
      const alternate = runProgram(source, example.inputs??{}, example.stdin ?? stdin) as RuntimeResult;
      if (alternate.output !== example.output) return fail('الناتج الحالي صحيح، لكن الحل لم ينجح في حالة الاختبار الإضافية رقم '+(caseIndex+1)+'. '+outputDifference(alternate.output,example.output));
      observe(alternate.trace);
    } catch {
      return fail('لم تنجح إحدى حالات الاختبار. راجع الأنواع واعتماد القرار على المتغيرات.');
    }
  }
  // An update may intentionally occur only on another authored input (zero-iteration lessons).
  for(const name of challenge.updated||[])if(!executedUpdates.has(name))return fail('المطلوب تنفيذ تحديث المتغير «'+name+'» بعد تعريفه. راجع هل يصل التنفيذ إلى سطر الإسناد في إحدى حالات الاختبار.');
  if (challenge.elseIfRequired && !testedElseIf) return fail('استخدم else if لفحص شرط بديل عند تجاوز الشرط الأول.');
  if (challenge.indexAccess && !reachedIndex) {
    const {name, mode} = challenge.indexAccess;
    return fail('نفّذ ' + (mode === 'write' ? 'تحديث خانة في «' : 'قراءة خانة من «') + name + '» باستخدام فهرسها.');
  }
  if (challenge.fieldAccess && !reachedField) {
    const {name, mode} = challenge.fieldAccess;
    return fail('نفّذ ' + (mode === 'write' ? 'الإسناد للحقل «' : 'القراءة من الحقل «') + name + '» في الكائن.');
  }
  for (const name of challenge.conditionReads || []) {
    if (!conditionReads.has(name)) return fail('اجعل قرار if يقرأ المتغير «' + name + '» بدل شرط ثابت.');
  }
  if (challenge.loop) {
    const {kind, depth = 1, reads = [], jumps = []} = challenge.loop;
    const label = depth > 1 ? 'حلقات ' + kind + ' متداخلة' : 'حلقة ' + kind;
    if (!hasLoopEffect) return fail('نفّذ التحديث أو الطباعة المطلوبة داخل ' + label + '.');
    for (const name of reads) if (!loopReads.has(name)) return fail('اقرأ قيمة «' + name + '» عند فحص ' + label + '.');
    for (const jump of jumps) if (!loopJumps.has(jump)) return fail('استخدم ' + jump + ' في مسار يمكن تنفيذه داخل ' + label + '.');
  }
  return {passed:true,result,message:'صحيح. نفّذت المطلوب وشاهدت أثره.'};
}
function containsOperator(node:Expression|undefined, op:string):boolean {
  return !!node && (node.op === op || containsOperator(node.left, op) || containsOperator(node.right, op) ||
    containsOperator(node.expression, op) || node.args?.some(arg => containsOperator(arg, op)) ||
    node.indices?.some(index => containsOperator(index, op)) || false);
}
