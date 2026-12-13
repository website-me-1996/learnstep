export function previewDocument(track: string, code: string, en: boolean): string {
  const start = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'; ' +
    (track === "js" ? "script-src 'unsafe-inline';" : "") + '">';
  if (track === "html") return start + code;
  const dir = en ? "ltr" : "rtl";
  const title = en ? "My project" : "مشروعي";
  if (track === "css") {
    return start + '<style>body{font:16px system-ui;padding:1rem}.card{padding:1rem;background:#eef5e9;border-radius:12px}</style>' +
      '<style>' + code.replace(/<\/style/gi,"<\\/style") + '</style><main class="card" dir="' + dir + '"><h1>' + title +
      '</h1><p>Learn Step</p><a href="#card">HTML</a><div class="tiles"><span>1</span><span>2</span><span>3</span></div>' +
      '<form><input><button type="button">' + (en ? "Save" : "حفظ") + '</button></form></main>';
  }
  if (track !== "js") throw new Error("Unsupported preview");
  const source = JSON.stringify(code).replace(/</g, "\\u003c");
  return start + '<body dir="' + dir + '"><h1 id="result">' + title + '</h1><button id="change">' +
    (en ? "Try the button" : "جرّب الزر") + '</button><canvas width="180" height="70"></canvas><pre dir="ltr" id="output"></pre>' +
    '<script>(()=>{const out=document.getElementById("output"); const print=(...args)=>{if(out.textContent.length<12000)out.textContent+=args.map(String).join(" ").slice(0,500)+"\\n"};' +
    'console.log=console.error=console.warn=print; window.addEventListener("error",e=>print(e.message));window.addEventListener("unhandledrejection",e=>print(e.reason));' +
    'const script=document.createElement("script");script.textContent=' + source + ';document.body.append(script)})();</script>';
}
