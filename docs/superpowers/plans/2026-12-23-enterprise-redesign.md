# Enterprise Redesign and Connect-Your-Product Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the IncidentPilot web app for premium B2B customers using Taste Skill 2.6, and add a guided-preview wizard that collects a customer's product details and generates the app config, two IAM policies and a setup summary.

**Architecture:** Frontend only, inside the existing Next.js App Router app in `frontend/`. Fonts and tokens change first, then the public pages, then a pure TypeScript `src/connect/` module (validation and file generation) with a wizard view on top, then the Overview handover board, then a restyle pass over the remaining console pages.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, plain CSS tokens, `next/font/google`, lucide-react, Playwright 1.66 (also used for pure-module tests, since the project has no unit runner).

**Spec:** `docs/superpowers/specs/2026-12-23-enterprise-redesign-design.md`

## Global Constraints

- Branch `enterprise-redesign` only. Never push to or merge into `main`.
- No backend file changes (`backend/`, `infra/`).
- Next.js code stays: no route, layout, `providers.tsx`, `next.config.ts`, `.ts` or `.tsx` file is deleted. The only files this plan deletes are `frontend/src/styles/glass.css` and `frontend/public/sky-bg.webp`.
- No new npm dependencies.
- Public site and auth pages: **Figtree**, titles about weight 560, menu 480. Console: **Instrument Sans**, titles about 520, menu 470. IDs, versions, digests and times: **JetBrains Mono**.
- Remove: Instrument Serif and every italic accent, glass surfaces (frosted fills, glow, aurora), the sky backdrop, badge chips above headings, eyebrow labels, uppercase mono labels, 01/02 numbering, grids of three cards, routine arrows, decorative rules.
- Keep brand tokens (porcelain canvas, ink, blue accent) and the five status tones; no purple or neon; one-colour lucide icons.
- Honesty: never invent logos, testimonials, certifications, SLAs, uptime, prices; simulated data stays labelled; the rules-based investigator is never called a model; every wizard step shows "Preview".
- Supported today, stated and not exceeded: AWS Lambda behind an alias, a DynamoDB results table, CloudWatch Logs, runbook `document-alias-rollback-v1`, a 10-minute plan expiry.
- Copy: plain English, one new fact per section, buttons of 2–4 words naming the action.
- Accessibility: keyboard access, visible focus, labelled regions, reduced motion goes straight to the result, no horizontal scroll at 320 px.
- Taste Skill code runs only from a scratchpad clone of `github.com/leonxlnx/taste-skill` at commit `bada7b7`, on local pages, never its photo, icon or font fetch scripts.
- Done means `npm run typecheck`, `npm run build` and `npm run test:e2e` pass in `frontend/`.

## Review Focus

1. **A saved draft that is corrupt, from an older version, or from another account** → the wizard starts empty and never crashes. Test in Task 5.
2. **Reaching Review with an earlier step invalid** (reload mid-wizard, editing a value, clicking a later step in the step list) → the wizard opens the first invalid step and shows its errors instead of generating files. Test in Task 6.
3. **Whitespace and case in pasted values** (`" 1234 5678 9012"`, trailing spaces in names) → spaces are trimmed before validation, the account ID rejects inner spaces with its normal message, and generated files contain only trimmed values. Test in Task 5.
4. **Board totals when columns are empty or a filter is applied** → every column shows `0`, never blank, and the column totals add up to the incident count. Test in Task 7.
5. **Phone width with a keyboard** → the wizard step list and the board's stage switch work by keyboard with no horizontal scroll on the Pixel 7 project. Tests in Tasks 6 and 7.

---

### Task 1: Fonts and tokens

**Files:**
- Modify: `frontend/app/layout.tsx`
- Modify: `frontend/app/styles/tokens.css` (font variables, lines ~46–52)
- Test: `frontend/e2e/design.spec.ts` (create)

**Interfaces:**
- Produces: CSS variables `--font-figtree`, `--font-instrument-sans`, `--font-jetbrains-mono` on `<html>`; `--font-sans` resolves to Figtree outside `.app`, and to Instrument Sans inside `.app`. `--font-serif` no longer exists.

- [ ] **Step 1: Write the failing tests** in `e2e/design.spec.ts`

```ts
test('public pages set type in Figtree, the console in Instrument Sans', async ({ page }) => {
  await page.goto('/');
  const h1 = await page.locator('h1').first().evaluate((n) => getComputedStyle(n).fontFamily);
  expect(h1).toMatch(/Figtree/i);
  await createAccount(page); // from ./api-stub, after stubApi(page)
  const h1App = await page.getByRole('heading', { level: 1 }).first().evaluate((n) => getComputedStyle(n).fontFamily);
  expect(h1App).toMatch(/Instrument Sans/i);
});
test('no element uses a serif or italic accent', async ({ page }) => {
  await page.goto('/');
  const offenders = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((n) => {
    const s = getComputedStyle(n); return /serif/i.test(s.fontFamily.replace(/sans-serif/gi, '')) || s.fontStyle === 'italic';
  }).length);
  expect(offenders).toBe(0);
});
```

- [ ] **Step 2: Run** `npx playwright test e2e/design.spec.ts` → both FAIL (Inter, Instrument Serif present).
- [ ] **Step 3: Implement.** In `layout.tsx` replace `Inter` and `Instrument_Serif` with `Figtree` (variable `--font-figtree`) and `Instrument_Sans` (variable `--font-instrument-sans`), keep `JetBrains_Mono`; update the comments. In `tokens.css` set `--font-sans: var(--font-figtree), ui-sans-serif, system-ui, sans-serif`, add `.app { --font-sans: var(--font-instrument-sans), ui-sans-serif, system-ui, sans-serif; }`, delete `--font-serif` and every rule that reads it.
- [ ] **Step 4: Run** the two tests and `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Set Figtree for public pages and Instrument Sans for the console"`

### Task 2: Remove the glass layer and relabel the theme toggle

**Files:**
- Modify: `frontend/src/styles/index.ts` (drop `import './glass.css'`)
- Delete: `frontend/src/styles/glass.css`
- Modify: `frontend/src/components/AppShell.tsx:300-315` (`GlassToggle` → `ThemeToggle`)
- Modify: CSS that references glass-only classes (`glass-toggle` → `theme-toggle`) in `frontend/src/styles/app.css`
- Test: `frontend/e2e/account.spec.ts:321` (theme test), `frontend/e2e/design.spec.ts`

**Interfaces:**
- Produces: `<div role="group" aria-label="Theme">` with buttons named **Light** and **Dark**; `THEME_KEY` (`incidentpilot.theme`) unchanged.

- [ ] **Step 1: Update the theme test** at `account.spec.ts:321` to use `getByRole('group', { name: 'Theme' })` and buttons `/^Dark$/`, `/^Light$/`; add to `design.spec.ts`:

```ts
test('console surfaces have no blur or glow', async ({ page }) => {
  await createAccount(page);
  const blurred = await page.evaluate(() => [...document.querySelectorAll('.app *')].filter((n) => {
    const s = getComputedStyle(n); return s.backdropFilter !== 'none' && s.backdropFilter !== '';
  }).length);
  expect(blurred).toBe(0);
});
```

- [ ] **Step 2: Run** both → FAIL.
- [ ] **Step 3: Implement**: remove the import, delete `glass.css`, rename the component and labels, move any layout rule that only lived in `glass.css` and is still needed (sidebar, drawer sizing) into `app.css` with flat surfaces (solid `--surface`, 1px `--line` hairline, no shadow beyond the existing card hairline).
- [ ] **Step 4: Run** `npx playwright test e2e/design.spec.ts e2e/account.spec.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Remove the glass layer; theme toggle reads Light and Dark"`

### Task 3: Public chrome and sign-in pages

**Files:**
- Modify: `frontend/src/components/site/SiteChrome.tsx` (drop the `sky` prop and its classes from `SiteNav` and `SiteFooter`)
- Modify: `frontend/src/views/AuthPage.tsx` (flat card, no `sky-backdrop`, no blur)
- Modify: `frontend/app/styles/tokens.css` (delete `.sky-backdrop` rules)
- Delete: `frontend/public/sky-bg.webp` once `grep -r sky-bg frontend/src frontend/app` is empty
- Test: `frontend/e2e/design.spec.ts`

**Interfaces:**
- Produces: `SiteNav({ children, onSkip })` and `SiteFooter()` without `sky`. Task 4 uses them.

- [ ] **Step 1: Write the failing test**

```ts
test('public and sign-in pages use flat surfaces', async ({ page }) => {
  for (const path of ['/', '/signin', '/signup']) {
    await page.goto(path);
    const images = await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter((n) => getComputedStyle(n).backgroundImage.includes('url(')).length);
    expect(images, path).toBe(0);
  }
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** design and account specs → PASS.
- [ ] **Step 5: Commit** `git commit -m "Flat public header, footer and sign-in pages"`

### Task 4: Landing page in the "sentence" direction

**Files:**
- Modify: `frontend/src/views/Landing.tsx` (rewrite sections; keep the export `Landing`)
- Modify: `frontend/src/components/site/IncidentSimulation.tsx`, `WorkbenchPreview.tsx`, `SampleReceipt.tsx` (restyle only; keep behaviour and "Example incident · Simulated" labelling)
- Modify: `frontend/app/(marketing)/page.tsx` metadata title only if the headline changes
- Test: `frontend/e2e/landing.spec.ts` (rewrite)

**Interfaces:**
- Consumes: `SiteNav`, `SiteFooter` (Task 3); `paths.connect` = `'/app/connect'` (defined here in `src/router.ts`; Task 6 adds the route).
- Produces: section ids, in order: `opening`, `example`, `how-it-works`, `refusals`, `connect`, `security`, `receipt`, `setup`, `status`, `faq`.

- [ ] **Step 1: Rewrite `landing.spec.ts`** keeping the still-valid tests (scripted example, reduced motion, refusal filter, notes, not-found, phone menu, footer MIT line) and adding:

```ts
test('the opening is one sentence with an inline example and one main action', async ({ page }) => {
  await page.goto('/');
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1.locator('[data-inline-example]')).toContainText(/v\d+\s*→\s*v\d+/);
  const main = page.locator('#opening').getByRole('link', { name: 'Connect your product' });
  await expect(main).toHaveAttribute('href', '/signup?next=%2Fapp%2Fconnect');
});
test('the page has its ten sections in order', async ({ page }) => {
  await page.goto('/');
  const ids = await page.locator('main > section[id]').evaluateAll((s) => s.map((n) => n.id));
  expect(ids).toEqual(['opening','example','how-it-works','refusals','connect','security','receipt','setup','status','faq']);
});
test('the page makes no claim the product cannot back', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).not.toContainText(/SOC ?2|ISO 27001|uptime|SLA|trusted by|\$\d/i);
  await expect(page.locator('#connect')).toContainText('AWS Lambda');
  await expect(page.locator('#setup')).toContainText(/can.t connect.*yet|not connected yet/i);
});
test('no eyebrow chips, numbering or card trios', async ({ page }) => {
  await page.goto('/');
  const upperMono = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((n) => {
    const s = getComputedStyle(n); return s.textTransform === 'uppercase' && /mono/i.test(s.fontFamily);
  }).length);
  expect(upperMono).toBe(0);
  await expect(page.locator('main')).not.toContainText(/\b0[1-9]\b/);
});
```

- [ ] **Step 2: Run** `npx playwright test e2e/landing.spec.ts` → new tests FAIL.
- [ ] **Step 3: Implement** the ten sections per the spec's "Public site sections". The opening follows the generated `sentence` layout: grid `2fr 5fr 2fr`, title spanning the row, the inline example (`<span data-inline-example>` showing the alias change in mono) inside the sentence, context paragraph left, work example centre, action right; on phones the sentence stays whole above the example. Signed-in visitors' main link goes to `/app/connect` directly (reuse `usePrimaryAction` from `SiteChrome.tsx`). Add `connect: '/app/connect'` to `paths` in `src/router.ts`.
- [ ] **Step 4: Run** landing and design specs on both projects → PASS; `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Rebuild the landing page in the sentence direction with ten sections"`

### Task 5: Connect module (validation, generation, drafts)

**Files:**
- Create: `frontend/src/connect/types.ts`, `regions.ts`, `validate.ts`, `generate.ts`, `draft.ts`
- Modify: `frontend/src/storageKeys.ts` (add `CONNECT_DRAFT_PREFIX = 'incidentpilot.connect.v1.'`)
- Test: `frontend/e2e/connect-module.spec.ts` (create; pure tests, no `page` fixture)

**Interfaces:**
- Produces:
  - `types.ts`: `type Environment = 'production' | 'staging'`; `type StepId = 'workspace' | 'account' | 'application' | 'evidence' | 'approvers' | 'review'`; `const STEPS: StepId[]` in that order; `interface ConnectDraft { version: 1; company: string; workspace: string; environment: Environment; accountId: string; region: string; label: string; functionName: string; aliasName: string; roleArn: string; logGroup: string; resultsTable: string; forbiddenTable: string; approvers: string[]; reachedReview: boolean }`; `type FieldErrors = Partial<Record<keyof ConnectDraft, string>>`.
  - `regions.ts`: `const AWS_REGIONS: readonly string[]` = us-east-1, us-east-2, us-west-1, us-west-2, ca-central-1, ca-west-1, mx-central-1, sa-east-1, eu-west-1, eu-west-2, eu-west-3, eu-central-1, eu-central-2, eu-north-1, eu-south-1, eu-south-2, il-central-1, me-south-1, me-central-1, af-south-1, ap-south-1, ap-south-2, ap-east-1, ap-southeast-1, ap-southeast-2, ap-southeast-3, ap-southeast-4, ap-southeast-5, ap-southeast-7, ap-northeast-1, ap-northeast-2, ap-northeast-3.
  - `validate.ts`: `normalise(d: ConnectDraft): ConnectDraft` (trim every string, trim and drop empty approvers); `slugify(text: string): string` (lowercase, runs of non `[a-z0-9]` → `-`, trim `-`, max 64); `validateStep(step: StepId, d: ConnectDraft): FieldErrors`; `firstInvalidStep(d: ConnectDraft): StepId | null`.
  - `generate.ts`: `APP_CONFIG_KEYS` (the 13 `AppConfig` keys in spec order); `roleFingerprint(roleArn: string): Promise<string>` (SHA-256 hex via `crypto.subtle`); `buildAppConfig(d): Promise<Record<string, string>>`; `buildInvestigatorPolicy(d): PolicyDocument`; `buildExecutorPolicy(d): PolicyDocument`; `buildSetupSummary(d): string`; `generateFiles(d): Promise<{ name: string; contents: string }[]>` returning `<app_id>.app.json`, `investigator-policy.json`, `executor-policy.json`, `<app_id>.setup.md`, JSON pretty-printed with 2 spaces. `type PolicyDocument = { Version: '2012-10-17'; Statement: { Sid: string; Effect: 'Allow'; Action: string[]; Resource: string[] }[] }`.
  - `draft.ts`: `emptyDraft(): ConnectDraft` (environment `production`, aliasName `live`, everything else empty, `approvers: ['']`); `loadDraft(accountId: string): ConnectDraft | null`; `saveDraft(accountId: string, d: ConnectDraft): void`; `clearDraft(accountId: string): void`.

**Validation rules and exact messages** (the wizard shows these verbatim):

| Field | Rule | Message |
|---|---|---|
| company, workspace, label | non-empty | `Enter a company name.` / `Enter a workspace name.` / `Enter a display name.` |
| accountId | `^\d{12}$` | `Enter the 12-digit AWS account ID.` |
| region | in `AWS_REGIONS` | `Choose a region.` |
| functionName | `^[A-Za-z0-9_-]{1,64}$` | `Use up to 64 letters, numbers, hyphens or underscores.` |
| aliasName | `^(?!^[0-9]+$)[A-Za-z0-9_-]{1,128}$` | `Use letters, numbers, hyphens or underscores, not only numbers.` |
| roleArn | `^arn:aws:iam::<accountId>:role/[\w+=,.@/-]{1,64}$` | `Enter the function's execution role ARN in account <accountId>.` |
| logGroup | `^[\.\-_/#A-Za-z0-9]{1,512}$` | `Use up to 512 letters, numbers and . - _ / #.` |
| resultsTable, forbiddenTable | `^[A-Za-z0-9_.-]{3,255}$` | `Use 3 to 255 letters, numbers and . - _.` |
| forbiddenTable | differs from resultsTable | `This must be a different table from the results table.` |
| approvers | at least one; each `^[^\s@]+@[^\s@]+\.[^\s@]+$` | `Add at least one approver.` / `Enter a valid email address.` (key `approvers`) |

**Generated values:** `app_id = slugify(label)`, `workspace_id = slugify(workspace)`, `runbook_id = 'document-alias-rollback-v1'`, `schema_version = '1.0'`. ARNs: function `arn:aws:lambda:<r>:<a>:function:<fn>` and `<that>:*`; alias `<function arn>:<alias>`; log group `arn:aws:logs:<r>:<a>:log-group:<lg>` and `<that>:*`; table `arn:aws:dynamodb:<r>:<a>:table:<t>`. Investigator statements (Sids `ReadLogs`, `ReadFunction`, `ReadResults`): `logs:FilterLogEvents, logs:GetLogEvents, logs:DescribeLogStreams` on the two log-group ARNs; `lambda:GetAlias, lambda:GetFunctionConfiguration, lambda:ListVersionsByFunction` on the two function ARNs; `dynamodb:GetItem` on the results table. No Bedrock statement. Executor statements (Sids `MoveAlias`, `Canary`, `VerifyResult`): `lambda:UpdateAlias, lambda:GetAlias` on the alias ARN; `lambda:InvokeFunction` on the alias ARN; `dynamodb:GetItem` on the results table.

- [ ] **Step 1: Write the failing tests** in `connect-module.spec.ts`, using a `valid` draft fixture (account `123456789012`, region `eu-west-1`, label `Orders API`, function `orders-api`, alias `live`, role `arn:aws:iam::123456789012:role/orders-api-exec`, log group `/aws/lambda/orders-api`, tables `orders-results` and `orders-quarantine`, approver `ops@example.com`):

```ts
test('a valid draft has no invalid step', () => expect(firstInvalidStep(valid)).toBeNull());
test('each rule reports its message', () => {
  expect(validateStep('account', { ...valid, accountId: '1234' }).accountId).toBe('Enter the 12-digit AWS account ID.');
  expect(validateStep('application', { ...valid, aliasName: '42' }).aliasName).toMatch(/not only numbers/);
  expect(validateStep('application', { ...valid, roleArn: 'arn:aws:iam::999999999999:role/x' }).roleArn).toContain('123456789012');
  expect(validateStep('evidence', { ...valid, forbiddenTable: 'orders-results' }).forbiddenTable).toMatch(/different table/);
  expect(validateStep('approvers', { ...valid, approvers: ['nope'] }).approvers).toBe('Enter a valid email address.');
});
test('values are trimmed; inner spaces in the account ID are still rejected', () => {
  const d = normalise({ ...valid, functionName: ' orders-api ', accountId: ' 1234 5678 9012 ' });
  expect(d.functionName).toBe('orders-api');
  expect(validateStep('account', d).accountId).toBe('Enter the 12-digit AWS account ID.');
});
test('the app config has exactly the AppConfig keys and the role fingerprint', async () => {
  const cfg = await buildAppConfig(valid);
  expect(Object.keys(cfg)).toEqual(APP_CONFIG_KEYS);
  expect(cfg.app_id).toBe('orders-api');
  expect(cfg.processor_role_fingerprint).toBe(createHash('sha256').update(valid.roleArn).digest('hex'));
});
test('policies carry exactly the stack actions and no Bedrock', () => {
  const actions = (p: PolicyDocument) => p.Statement.flatMap((s) => s.Action).sort();
  expect(actions(buildInvestigatorPolicy(valid))).toEqual(['dynamodb:GetItem','lambda:GetAlias','lambda:GetFunctionConfiguration','lambda:ListVersionsByFunction','logs:DescribeLogStreams','logs:FilterLogEvents','logs:GetLogEvents']);
  expect(actions(buildExecutorPolicy(valid))).toEqual(['dynamodb:GetItem','lambda:GetAlias','lambda:InvokeFunction','lambda:UpdateAlias']);
  expect(buildExecutorPolicy(valid).Statement[0].Resource).toEqual(['arn:aws:lambda:eu-west-1:123456789012:function:orders-api:live']);
});
test('a corrupt, old or foreign draft loads as nothing', () => {
  // install a localStorage stub on globalThis for this test
  localStorage.setItem(CONNECT_DRAFT_PREFIX + 'acc_1', '{not json');
  expect(loadDraft('acc_1')).toBeNull();
  localStorage.setItem(CONNECT_DRAFT_PREFIX + 'acc_1', JSON.stringify({ ...valid, version: 0 }));
  expect(loadDraft('acc_1')).toBeNull();
  saveDraft('acc_2', valid);
  expect(loadDraft('acc_1')).toBeNull();
  expect(loadDraft('acc_2')).toEqual(valid);
});
```

- [ ] **Step 2: Run** `npx playwright test e2e/connect-module.spec.ts` → FAIL (modules missing).
- [ ] **Step 3: Implement** the five files to the interfaces above. `loadDraft` returns null unless the parsed value is an object with `version === 1` and every `ConnectDraft` key of the right type.
- [ ] **Step 4: Run** → PASS; `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add the connect module: validation, generated files and drafts"`

### Task 6: Connect wizard screen

**Files:**
- Create: `frontend/app/(workbench)/app/connect/page.tsx` (metadata title `Connect a product`), `screen.tsx` (renders `Connect`)
- Create: `frontend/src/views/Connect.tsx` (+ `frontend/src/views/connect/*.tsx` for step panels if it passes ~300 lines)
- Modify: `frontend/src/router.ts` (Route `{ name: 'connect' }`, `parseRoute('/app/connect')`, `isAppRoute`)
- Modify: `frontend/src/components/AppShell.tsx:200-210` (NAV item `{ label: 'Connect a product', href: paths.connect, route: 'connect', icon: PlugZap }` at the end of the Workspace group)
- Modify: `frontend/src/views/AuthPage.tsx` (after sign-in or sign-up, go to `?next=` when it starts with `/app/` and has no `//`; otherwise `/app`). Add test `sign-up with next=/app/connect lands on the wizard, and next=https://evil.example is ignored` to `connect.spec.ts`
- Test: `frontend/e2e/connect.spec.ts` (create)

**Interfaces:**
- Consumes: everything from Task 5; `useAuth().account.id` for the draft key; `Field`, `Button`, `PageHeader` from `src/components`.
- Produces: `Connect()` view; step list `<nav aria-label="Setup steps">` with one button per step named by its title (`Workspace`, `AWS account`, `Application`, `Evidence and data`, `Approvers`, `Review`); a `Preview` label on every step; buttons `Back`, `Continue`, `Clear draft`; on Review, per file a `Copy <file>` and `Download <file>` button.

- [ ] **Step 1: Write the failing tests** in `connect.spec.ts` (with `stubApi`, `createAccount`):

```ts
test('the wizard says what is supported and that it is a preview', async ({ page }) => {
  await createAccount(page); await page.goto('/app/connect');
  await expect(page.getByText(/AWS Lambda.*alias/i).first()).toBeVisible();
  await expect(page.getByText('Preview').first()).toBeVisible();
});
test('Continue shows field errors and stays on the step', async ({ page }) => {
  await createAccount(page); await page.goto('/app/connect');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Enter a company name.')).toBeVisible();
});
test('a complete run generates four files and a fingerprint from the role ARN', async ({ page }) => { /* fill all steps with the Task 5 fixture, reach Review, assert four Download buttons, the app.json text contains the sha256 of the role ARN, and the page says it cannot connect yet */ });
test('a reload restores the draft on the same step', async ({ page }) => { /* fill steps 1–2, reload, expect values and step 3 open */ });
test('jumping to Review with an invalid earlier step opens that step', async ({ page }) => { /* fill to step 4, go back, clear account ID, click Review in the step list, expect AWS account step and its error */ });
test('on a phone the step list works by keyboard without sideways scroll', async ({ page }) => { /* Tab to the step list, Enter on a step, expect no horizontal overflow */ });
test('Connect a product is in the sidebar', async ({ page }) => { /* sidebar link href /app/connect */ });
```

Each commented test is written out in full by the implementer with the assertions named in its comment.

- [ ] **Step 2: Run** `npx playwright test e2e/connect.spec.ts` → FAIL.
- [ ] **Step 3: Implement.** Normalise on every change, validate the current step on Continue, save the draft on every change (debounce not required), set `reachedReview` when Review opens, block Review via `firstInvalidStep`. The Review step's closing line, verbatim: `Preview. IncidentPilot can't connect to your AWS account from this page yet. Review these files with your team.` and the policy note, verbatim: `Model access is not part of this policy. It is set up when a real connection is made.` No button labelled Connect or Submit.
- [ ] **Step 4: Run** connect, account and design specs on both projects → PASS; typecheck → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add the Connect a product wizard (preview)"`

### Task 7: Overview handover board and first-product panel

**Files:**
- Create: `frontend/src/components/overview/HandoverBoard.tsx`, `frontend/src/components/overview/stageColumns.ts`
- Modify: `frontend/src/views/Overview.tsx` (board in the first `.ov-row`, wrapping `PendingApprovals`; panel above it)
- Modify: `frontend/src/styles/overview.css`
- Test: `frontend/e2e/account.spec.ts` (overview tests at :745, :776 stay green), `frontend/e2e/board.spec.ts` (create)

**Interfaces:**
- Consumes: `IncidentListItem[]` from `useWorkbench()`; `PendingApprovals` and `usePlan` from `src/components/pipeline/Approvals.tsx`; `loadDraft` (Task 5).
- Produces: `COLUMNS: { key: ColumnKey; title: string; states: IncidentState[] }[]` with keys and titles `investigating` "Investigating" [detected, investigating], `needs_information` "Needs information" [needs_information], `awaiting` "Awaiting approval" [awaiting_approval], `recovering` "Recovering" [applying, verifying, replaying], `recovered` "Recovered" [recovered, service_restored_pending_requests], `attention` "Needs attention" [needs_attention, rejected]; `columnOf(state: IncidentState): ColumnKey`; `HandoverBoard({ items, onReview, onChanged, loading })` rendering `<section aria-label="Incidents by stage" className="... approvals">`.

- [ ] **Step 1: Write the failing tests** in `board.spec.ts`

```ts
test('every incident state belongs to exactly one column', () => {
  const all = COLUMNS.flatMap((c) => c.states);
  expect(new Set(all).size).toBe(11); expect(all.length).toBe(11);
});
test('column counts add up to the incident count and empty columns show 0', async ({ page }) => {
  await createAccount(page);
  const board = page.getByRole('region', { name: 'Incidents by stage' });
  const counts = await board.locator('[data-column-count]').allTextContents();
  expect(counts).toHaveLength(6);
  expect(counts.every((c) => /^\d+$/.test(c.trim()))).toBe(true);
  expect(counts.reduce((a, c) => a + Number(c), 0)).toBe(INCIDENTS.length);
});
test('Awaiting approval is widened and shows cause, next step and expiry', async ({ page }) => { /* the awaiting column is wider than any other; its card shows the plan countdown and Review plan */ });
test('on a phone one stage shows with a switch and neighbouring counts', async ({ page, isMobile }) => { /* skip on desktop; switch buttons named by column title with count; no horizontal overflow */ });
test('the connect panel shows until review is reached, and can be dismissed', async ({ page }) => { /* panel "Connect your first product" links to /app/connect; Dismiss hides it after reload */ });
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Desktop: six columns, Awaiting approval at twice the width, holding `PendingApprovals` (keeps region "Waiting for your decision"). Phone: a switch of six buttons `"<title> <count>"`, the selected column below. Dismissal stored under `incidentpilot.connect-panel.dismissed.<accountId>`.
- [ ] **Step 4: Run** `npx playwright test e2e/board.spec.ts e2e/account.spec.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Overview opens on a handover board by stage"`

### Task 8: Console restyle pass

**Files:**
- Modify: `frontend/src/styles/app.css`, `overview.css`, `incidents.css`, `ui.css`; the views in `frontend/src/views/` (Agents, Analytics, Console, Inspector, Pipelines, Workbench) only where markup carries eyebrows, numbering, uppercase mono labels, badges above headings or card trios
- Test: `frontend/e2e/design.spec.ts`

- [ ] **Step 1: Write the failing test**

```ts
test('no console page uses uppercase mono labels or 01/02 numbering', async ({ page }) => {
  await createAccount(page);
  for (const path of ['/app','/app/incidents','/app/pipelines','/app/agents','/app/performance','/app/history','/app/playbooks','/app/integrations','/app/settings','/app/inspector','/app/connect']) {
    await page.goto(path);
    const n = await page.evaluate(() => [...document.querySelectorAll('.app main *')].filter((el) => {
      const s = getComputedStyle(el); return s.textTransform === 'uppercase' && /mono/i.test(s.fontFamily);
    }).length);
    expect(n, path).toBe(0);
  }
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the restyle: Instrument Sans weights from Global Constraints, sentence-case labels, pending / stale / unavailable / zero each visibly distinct (pending: spinner text "Loading"; stale: "Updated <time>, refreshing"; unavailable: "Not available" with reason; zero: `0`).
- [ ] **Step 4: Run** the full suite `npm run test:e2e` → all PASS.
- [ ] **Step 5: Commit** `git commit -m "Restyle the console pages for the new direction"`

### Task 9: Taste Skill check, screenshots and docs

**Files:**
- Modify: `frontend/README.md`, `frontend/src/README.md`, `frontend/src/views/README.md`, `frontend/src/components/overview/README.md`, `frontend/app/README.md` (new files and the `/app/connect` route), and add `frontend/src/connect/README.md` in the same template as the other folder READMEs

- [ ] **Step 1:** With `npm run dev` running, run from the repo root `node <scratchpad>/taste-skill/skills/taste-skill/scripts/look.mjs http://localhost:5173/ --kind software --full` and `... http://localhost:5173/app/connect --kind dashboard` (signed in through a stored session if the script supports it; otherwise run on `/` and `/signin` only and record that). Fix the weakest view it reports.
- [ ] **Step 2:** Capture before (`main`, separate worktree) and after screenshots at 1280×800 and Pixel 7 for `/`, `/signin`, `/app`, `/app/connect`, light and dark for the console, into the scratchpad `pr-assets/`.
- [ ] **Step 3:** Update the READMEs listed above; check every relative link resolves.
- [ ] **Step 4: Run** `npm run typecheck && npm run build && npm run test:e2e` → all PASS.
- [ ] **Step 5: Commit** `git commit -m "Document the redesign and the connect module"`. Push the branch or open a pull request only when the owner asks; never into `main` directly.
