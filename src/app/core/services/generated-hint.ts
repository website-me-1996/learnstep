// Conservative presentation filter, not a proof of semantic correctness.
export function cleanGeneratedHint(raw:unknown,language:"ar"|"en",anchor:string):string|null{
 if(typeof raw!=="string")return null;
 const text=raw.trim().replace(/\s+/g," ");
 if(text.length<16||text.length>350||/[<>\x60{}]|https?:|www\.|\b(?:javascript|data):|(?:^|\s)(?:SELECT|INSERT|UPDATE|DELETE|CREATE)\s+.+\b(?:FROM|INTO|SET|TABLE)\b/i.test(text))return null;
 if(/(?:^|\s)(?:const|let|var|return|function|class)\s+[\w$]+\s*(?:=|\(|\{)|[;]\s*$/.test(text))return null;
 if(language==="ar"&&!/[\u0621-\u064a]{2,}/.test(text))return null;
 if(language==="en"&&(!/[a-z]{3,}/i.test(text)||/[\u0621-\u064a]{2,}/.test(text)))return null;
 const symbols=[...anchor.matchAll(/[\x60'"]([A-Za-z_$][\w$]*)[\x60'"]/g)].map(x=>x[1]);
 if(symbols.length&&!symbols.every(x=>text.includes(x)))return null;
 const tokens=(s:string)=>s.toLowerCase().match(/[\p{L}\p{N}_$]{3,}/gu)||[];
 const stop=new Set(["the","and","your","you","this","that","with","from","for","على","التي","هذا","هذه","الى","إلى","في","من","عند","يمكن","راجع","check"]);
 const evidence=tokens(anchor).filter(x=>!stop.has(x));
 if(evidence.length&&!tokens(text).some(x=>evidence.includes(x)))return null;
 return text;
}
