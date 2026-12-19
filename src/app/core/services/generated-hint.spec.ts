import {expect,it} from "vitest";
import {cleanGeneratedHint} from "./generated-hint";
it("keeps localized evidence-related wording and rejects obvious unsafe or unrelated output",()=>{
 expect(cleanGeneratedHint("راجع تعريف الحقل price ثم تحقق من نوعه.","ar","راجع تعريف الحقل price")).not.toBeNull();
 expect(cleanGeneratedHint("Check the price field before continuing.","en","Check the price field")).not.toBeNull();
 for(const s of ["","Here is the full solution: <h1>Hello</h1>","https://example.org/price","Check the price field before continuing.","راجع عنصر مختلف تمامًا عن المطلوب."])expect(cleanGeneratedHint(s,"ar","راجع تعريف الحقل price")).toBeNull();
 expect(cleanGeneratedHint("Check the title field before continuing.","en","Check the 'price' field")).toBeNull();
});

it("rejects the real SmolLM2 regression and substring-only identifier matches",()=>{
 const anchor="Check src/app/models/movie.model.ts · price:number";
 expect(cleanGeneratedHint('The student code module ("Movie") was incorrectly written and resulted in incorrect output.',"en",anchor)).toBeNull();
 expect(cleanGeneratedHint("Check the priceValue declaration inside the model.","en",anchor)).toBeNull();
 expect(cleanGeneratedHint("The price field must match its declared type.","en",anchor)).not.toBeNull();
 expect(cleanGeneratedHint("حقل price يحتاج إلى مراجعة نوعه.","ar","راجع price:number")).not.toBeNull();
});

it("rejects the observed Qwen false positive and mixed-language irrelevant output",()=>{
 expect(cleanGeneratedHint('The question is: What does the word "مُطلَّق" mean in Arabic?', "ar", "المعرف 'question' المطلوب غير موجود.")).toBeNull();
 expect(cleanGeneratedHint("The price of the land is not available for inspection. راجع هذه الجملة", "ar", "الحقل 'price' غير موجود.")).toBeNull();
});

it("rejects unrelated technology and prompt commentary even with the right symbol",()=>{
 const anchor="The 'background' property is missing.";
 expect(cleanGeneratedHint("Check the background property in a Python dictionary.","en",anchor)).toBeNull();
 expect(cleanGeneratedHint("The teaching angle is to check the background property.","en",anchor)).toBeNull();
 expect(cleanGeneratedHint("Check the CSS background property.","en","The CSS 'background' property is missing.")).not.toBeNull();
});
