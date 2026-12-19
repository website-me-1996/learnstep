// Conservative presentation filter, not a proof of semantic correctness.
// Identifiers from a checked diagnostic are stronger than generic word overlap.
export function diagnosticSymbols(anchor:string):string[]{
 const quoted=[...anchor.matchAll(/[\x60'"]([A-Za-z_$][\w$]*)[\x60'"]/g)].map(x=>x[1]);
 const fields=[...anchor.matchAll(/(?:^|[\s·,])([A-Za-z_$][\w$]*)\s*:\s*(?:string|number|boolean|int|double|float|decimal|char|bool|unknown|any)\b/g)].map(x=>x[1]);
 return [...new Set([...quoted,...fields])];
}
export function containsSymbol(text:string,symbol:string):boolean{
 // Symbols accepted here are programming identifiers, not arbitrary regex input.
 if(!/^[A-Za-z_$][\w$]*$/.test(symbol))return false;
 return text.split(/[^A-Za-z0-9_$]+/).includes(symbol);
}
export function cleanGeneratedHint(raw:unknown,language:"ar"|"en",anchor:string,verifiedSymbols:readonly string[]=diagnosticSymbols(anchor)):string|null{
 if(typeof raw!=="string")return null;
 const text=raw.trim().replace(/\s+/g," ");
 if(text.length<16||text.length>350||/[<>\x60{}]|https?:|www\.|\b(?:javascript|data):|(?:^|\s)(?:SELECT|INSERT|UPDATE|DELETE|CREATE)\s+.+\b(?:FROM|INTO|SET|TABLE)\b/i.test(text))return null;
 if(/(?:^|\s)(?:const|let|var|return|function|class)\s+[\w$]+\s*(?:=|\(|\{)|[;]\s*$/.test(text))return null;
 if(/\b(?:int|double|string|bool|var|let|const)\s+[\w$]+\s*=|\b[\w$]+\s*:\s*(?:string|number|boolean|int|double|float|decimal|char|bool|unknown|any)\b|\b(?:background|color|font-size|margin|padding)\s*:\s*[\w#-]+|\bON\s+\w+\.\w+\s*=\s*\w+\.\w+/i.test(text))return null;
 // A matching identifier can still accompany invented context or a cut-off sentence.
 if(text.length>160&&!/[.!?؟]["'”»)]?$/u.test(text))return null;
 if(/\b(?:teaching angle|this instruction|a hint that|the given code snippet)\b/i.test(text))return null;
 const technologies=/\b(?:python|java|javascript|typescript|angular|react|html|css|sql|sqlite|mysql|postgresql)\b/gi;
 const known=new Set((anchor.match(technologies)??[]).map(name=>name.toLowerCase()));
 if((text.match(technologies)??[]).some(name=>!known.has(name.toLowerCase())))return null;
 if(language==="ar"){
  const arabic=(text.match(/\p{Script=Arabic}/gu)||[]).length;
  const latin=(text.replace(/[A-Za-z_$][\w$]*/g,word=>verifiedSymbols.includes(word)?"":word).match(/[A-Za-z]/g)||[]).length;
  if((text.match(/[\u0621-\u064a]+/g)||[]).length<3||arabic<latin*2)return null;
 }
 if(/^(?:the (?:given )?(?:sentence|text|question|answer)|here(?:'s| is) (?:a|the)|translation|as an ai|الترجمة|النص المقدم)/i.test(text))return null;
 if(language==="en"&&(!/[a-z]{3,}/i.test(text)||/[\u0621-\u064a]{2,}/.test(text)))return null;
 if(verifiedSymbols.some(x=>!containsSymbol(text,x)))return null;
 const tokens=(s:string):string[]=>Array.from(s.toLowerCase().match(/[\p{L}\p{N}_$]{3,}/gu)??[]);
 const stop=new Set(["the","and","your","you","this","that","with","from","for","على","التي","هذا","هذه","الى","إلى","في","من","عند","يمكن","راجع","check"]);
 const evidence=tokens(anchor).filter(x=>!stop.has(x));
 const unique=[...new Set(evidence)];
 const overlap=unique.filter(x=>tokens(text).includes(x)).length;
 if(unique.length&&overlap<Math.min(unique.length,2)&&!verifiedSymbols.length)return null;
 // A symbol alone is insufficient: require a second grounded word, or a
 // relevant instructional action for short anchors. Still not semantic proof.
 if(verifiedSymbols.length&&overlap<2&&!/(?:راجع|تتبّع|تتبع|تحقق|قارن|افحص|تأكد|يحتاج|طابق|check|inspect|review|match|trace|compare|must|verify)/i.test(text))return null;
 return text;
}
