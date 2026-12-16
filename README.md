# andalus-school-platform

Al Andalus School Platform — منصة المراكز التنافسية لمدارس الأندلس الأهلية.

## النشر التلقائي على Cloudflare

المنصة تعمل على Cloudflare Workers، والملفات الثابتة تُقدَّم من مجلد `dist`
الذي يُبنى من `index.html` ومجلد `chess`.

إعداد مرة واحدة في لوحة Cloudflare:

1. **Workers & Pages** ← **andalus-school-platform** ← **Settings** ← **Build**.
2. اربط مستودع GitHub هذا، واختر فرع الإنتاج `main`.
3. أمر البناء (Build command): `npm run build`
4. أمر النشر (Deploy command): `npx wrangler deploy`
5. احفظ، ثم شغّل نشرًا جديدًا (Retry deployment أو ادفع أي تعديل إلى `main`).

بعد ذلك يُنشر كل دمج في `main` تلقائيًا.

## البناء محليًا

```bash
npm run build   # يجهّز مجلد dist
npm run deploy  # يبني ثم ينشر بـ Wrangler
```
