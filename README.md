# AURA

AURA | Fragrance discovery and blind sampling studio

عرض شخصي مستقل لدار عطور خيالية. تعمل الواجهة بالعربية والإنجليزية محليًا باستخدام TypeScript وVite. يعمل المسار المحلي دون حساب أو خادم بيانات. النسخة السحابية اختيارية وتتطلب تشغيل واجهة الخادم وقاعدة البيانات.

## Quick start

Node.js 24 and npm

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by the development server. The production build is in `dist/`.

This portfolio demo runs in the browser. Use sample data only.

[Asset credits and licensing](ASSETS.md)

## AURA cloud domain

Use the cloud toolbar to explicitly save or restore the language, favourites, finder answers, comparison pair and phase, discovery selection and constraints, cart, latest demo order, journal and blind ratings. The server projects the catalog, notes and size availability from domain.ts. It validates each line and computes gift costs and totals in halalas with unit(), then returns up to three matches using rank() and the finder exclusions. No client pricing, free text, imported files or payment data are accepted. Trial and journal entries are numeric. The limit is 512 KiB per snapshot and 2,500 projected rows.

Before reveal, the server sees a random test identifier, letter positions and numeric impressions. It receives no ordered scent identifiers for that test. The mapping stays in this browser under aura-cloud-codes-v1. Other selections such as purchases and the journal still identify their own scents. Losing a required local mapping blocks restore before any changes. Once a complete stage is revealed, the same test identifier locks its order and ratings on subsequent saves. The guest demo cannot independently verify the physical samples or the visitor’s choice to reveal.

Restoring writes the app preference and rating keys and uses a one-use session handoff for temporary bag, receipt, comparison and discovery data. Subsequent normal reloads retain the original local behaviour. Restored engraving retains its charge without the inscription. Enter the text again when editing a restored item. Gift messages are omitted. The wardrobe, named pairings and taste view settings stay local and are outside this cloud reset.

من لوحة السحابة اختر الحفظ أو الاستعادة صراحةً. يحسب الخادم التكلفة والترشيحات من فهرس العطور وإجاباتك. لا تُرسل نصوص البطاقات أو النقش. يبقى مفتاح ترتيب العينات المجهولة في هذا المتصفح وتحتاج إليه عند استعادة اختبار لم يُكشف. تحفظ النسخة آخر طلب تجريبي فقط. تبقى الخزانة والتنسيقات المسماة وإعدادات عرض البصمة محلية.

## Blind test

`/blind` opens the sample picker when no test exists, otherwise the last open test. Every rating is written to `aura-blind-v1` as it is made, so a reload or a closed tab loses nothing, and other open tabs follow through the storage event. A deleted test stays deleted in every tab. Retesting a set shuffles the letters again and replaces its result. Before the reveal the page shows letters only. The letter order is kept in this browser and is not hidden from its developer tools. "Save my favourite" adds the winner to the same favourites the wardrobe lists. "Reset demo" also clears saved tests. After a build, `node qa/blind.mjs` checks this flow. Set `AURA_EVIDENCE` to an existing directory for screenshots.

يُحفظ اختبار العطور تلقائيًا على هذا الجهاز مع كل تقييم، وتتابعه النوافذ المفتوحة. لا تظهر الأسماء قبل الكشف. زر «احفظ عطري المفضّل» يضيف العطر إلى المفضلة التي تعرضها خزانتي.

Domain checks run with Node 24 via npm test, node --experimental-strip-types --test qa/domain-cloud.test.mjs and npm run build. Database and browser integration checks are separate.

## Guest workspace API

الحفظ السحابي اختياري لكل متصفح. استخدم بيانات تجريبية فقط. الحفظ والاستعادة والحذف تتم من زر السحابة. مسح ملفات تعريف الارتباط يفقدك الوصول للنسخة المحفوظة.

The local UI works offline after loading. A manual save sends a validated snapshot to a Node Vercel Function. No sign-in is required. The server uses Zod, Drizzle and PostgreSQL. A random HttpOnly cookie identifies this browser for 30 days of inactivity. Only its scoped hash is stored in the database. Restore explicitly before editing a copy from another tab. A version conflict preserves the local changes and rejects the write.

1. Use Node 24 and run `npm ci`. In a disposable local PostgreSQL database run `db/schema.sql` once as an administrator. Set the generated application role's password separately using psql's `\password`.
2. Set `DATABASE_URL` in the server process environment with that restricted role. Use a loopback host for local tests. Never expose the URL through a Vite variable.
3. Run `npm test`, `npm run build`, `npm run test:api` and `npm run preview:api`. The standard front-end dev server alone does not serve the API. Integration tests require a disposable local database.
4. Deploy with the normal build command and a sensitive `DATABASE_URL` pointing to Supabase's transaction pooler on port 6543. Schedule `db/expire.sql` hourly as the migration owner. The build generates the server bundle outside the static site.

The endpoint at `/api/workspace` requires the header `X-Workspace: 1`. GET reads the snapshot. PUT and DELETE require same-origin JSON and a matching version. Writes replace the snapshot and its domain rows in one transaction under row-level security. Limits include 512 KiB input, 2,500 projected rows and 40 writes per IP per minute. Only use sample data.


## تجارب الارتداء المحلية | Wear sessions

من مجموعة مكتملة أو من اختبار العطور اختر «تجربة الارتداء». عرّف العينات الفعلية بالحروف واستخدم ترتيب الجلسة الجديدة، ولا تفترض أن الحرف يماثل حروف جولة أخرى. يذكّر التطبيق المفتوح بالمراجعة عند البدء وبعد ساعة وثماني ساعات، ولا يرسل تنبيهات خارجية. راجع «سجل الجولات» لاستئناف تسجيل محفوظ. قبل كشف جولة محفوظة يتعيّن نجاح حفظ قفلها. يمكن اختيار عطر وتسجيل جولة ثانية من عطرين بعد الكشف. لا ينتقل أي منهما تلقائيًا إلى السلة أو المفكرة.

- `/wear` starts from a complete set or quick test, or lists local trios. `/wear/history` lists both kinds of rounds. `/rematch` lists independent pair trials started from a revealed trio.
- Dates are absolute instants displayed in the current time zone. The eight-hour point is a demo check-in, not a claim about longevity. A skipped check, undetected scent, incomplete entry and preference zero are distinct. Rank uses complete detectable readings at the same phase. Compare by scent ID only after reveal.
- Explicit saves write `aura-wear-v1:<uuid>` and `aura-wear-key-v1:<uuid>` on this browser. Unsaved drafts do not survive reload. A missing key blocks matching. A saved round is locked on explicit reveal before names render. Save again to keep a later favourite. The mapping is local, not designed to conceal data from browser developer tools.
- Cloud capture, restore, delete and reset do not include these local keys. Clear site storage to remove them, which also removes other local data. Existing quick tests, journal entries and recommendations remain independent.
- With Node 24 and Chromium available, build first, then run `node qa/wear.mjs final`, `node qa/phase.mjs final` and `node qa/reflection.mjs final` sequentially. Set `AURA_EVIDENCE` to an existing local directory for screenshots. The test fixture intercepts the cloud request and never uploads it.