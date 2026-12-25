// حماية بوبو: يفشل البناء بصوت عالٍ إذا اختفت تعديلات بوبو من الملفات،
// مثلًا عند رفع نسخة قديمة يدويًا فوق index.html أو worker.js.
// عند الفشل يبقى الموقع الحي على النسخة السابقة التي فيها بوبو،
// بدل أن يُنشر صامتًا بلا بوبو. الإصلاح: ارفع من أحدث نسخة في GitHub.
import { readFileSync } from "node:fs";

const checks = [
  ["index.html", ["بوبو", "aiOwner", "aiVoice", "aiBob"]],
  ["worker.js", ["بوبو", "asstDaily", "asstintro", "assttea", "asstprob", "asstprobCur", "asstwp", "asstwpclose", "viewerCanRead", "لا تخرج لأحد"]],
];

let failed = false;
for (const [file, markers] of checks) {
  const text = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  for (const marker of markers) {
    if (!text.includes(marker)) {
      console.error(`✗ علامة بوبو مفقودة في ${file}: ${marker}`);
      failed = true;
    }
  }
}

if (failed) {
  console.error(
    "توقف البناء: تعديلات بوبو غير موجودة في هذه النسخة (غالبًا رُفعت نسخة قديمة يدويًا). " +
      "الموقع الحي يبقى على النسخة السابقة. ارفع ملفاتك من أحدث نسخة في GitHub ثم أعد النشر."
  );
  process.exit(1);
}
console.log("✓ علامات بوبو موجودة في index.html وworker.js");
