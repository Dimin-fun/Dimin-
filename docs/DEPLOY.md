# DIMIN release guide · Windows PowerShell

**Local preparation only.** GitHub push, Vercel import, deployment, DNS changes, database writes aur production switch ke liye pehle owner approval lo. Is guide mein placeholders ko apne verified values se replace karo. Kisi chat, screenshot ya Git command mein password paste mat karo.

## 1. Local check

PowerShell 7, Git, Node.js 26 LTS, pnpm 11.25.0, Python 3.11+ aur Chrome install hone chahiye. Database admin ke liye psql chahiye. Foundry local contract tests ke liye hai. Vercel build ko Python ya Foundry ki zaroorat nahi hai.

```powershell
Set-Location C:\Dimin
node --version
pnpm --version
git branch --show-current
git status --short --untracked-files=all
git remote
git check-ignore -- .env .env.local .env.production secrets/example.key contracts/out/sample.json screenshots/check.png
git diff --check
pnpm install --frozen-lockfile
pnpm check
pnpm release:check
pnpm audit
```

pnpm missing ho to Node 26 ke saath `npm.cmd install --global pnpm@11.25.0` use karo. Chrome missing ho to `pnpm exec playwright install chromium`. Har failed command par ruk kar reason check karo. `pnpm check` formatting, lint, type check, unit, Python, production build aur browser tests chalata hai. `pnpm release:check` build ke baad 3126 aur 3127 par temporary local servers chalata hai. Ye hosted release ka proof nahi hai. Vercel variables ko apne normal terminal mein set mat karo.

```powershell
Push-Location contracts
forge fmt --check
forge build
forge test
Pop-Location
pnpm test:registry
```

Generated ABI, both dependency patches, `src/config/snapshots.json`, package manifest aur lockfile ek saath version karo. Registry test sirf local Anvil use karta hai. Build command mein migration, deploy hook ya importer mat jodo.

## 2. Private GitHub repository

Is folder mein Git aur main branch pehle se hain. Naya nested project mat banao. GitHub par approval milne ke baad empty **Private** repo banao. Naya README, license ya .gitignore auto-create mat karo. [GitHub existing project guide](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github?platform=windows) dekho.

```powershell
git status --short --untracked-files=all
git ls-files -- ".env*" "*.pem" "*.key" "*.p12" "*.log" "node_modules/*" ".next/*"
git diff --stat
git add --dry-run -A
```

Tracked env list mein sirf `.env.example` expected hai. Har new file aur deletion review karo. Purana tracked secret ignore file se history mein se nahi hat-ta. Leak mile to push rok kar key revoke/rotate karo aur history cleanup separately approve karao. Neeche wale commands sirf approved, reviewed worktree par chalao.

```powershell
git add -A
git diff --cached --name-status
git diff --cached --check
git diff --cached
```

Staged content ko private terminal mein review karo. Unexpected file ho to `git restore --staged -- PATH` se unstage karo. Approved snapshot par hi commit aur push karo.

```powershell
git commit -m "Prepare DIMIN production release"
git remote
# Sirf agar origin missing hai
git remote add origin https://github.com/OWNER/REPOSITORY.git
git push -u origin main
```

Existing origin ko bina verify kiye replace mat karo. Browser-based Git sign-in use karo. GitHub Actions mein web, Python aur Foundry jobs green hone chahiye. Main branch par required checks aur review lagao. Vercel connect hone ke baad pushes aur pull requests automatic deploy trigger kar sakte hain. Release approval pehle arrange karo.

## 3. Neon ko isolate karo

| Scope             | Database        | Vercel variable                | Runtime role    |
| ----------------- | --------------- | ------------------------------ | --------------- |
| Local development | `dimin_dev`     | Local `DATABASE_URL`           | `dimin_runtime` |
| Trusted preview   | `dimin_preview` | Preview `PREVIEW_DATABASE_URL` | `dimin_runtime` |
| Production        | `dimin_prod`    | Production `DATABASE_URL`      | `dimin_runtime` |

1. Neon console mein teen independent targets banao. Production ke liye separate project preferred hai. Preview ko clean branch aur sanitized test data do. Production data, inherited roles ya passwords preview mein clone mat karo. Har target ka project, branch, region, database, direct hostname aur pooled hostname alag se verify karo. Name checks branch ownership prove nahi karte.
2. Fresh isolated database ke admin se [roles.sql](../db/roles.sql) review karao. File development guard ke saath aati hai. Preview ya production ke liye local reviewed copy mein har `dimin_dev` ko sirf selected database name se replace karo, guard ko rakho. Existing database pe bootstrap dobara mat chalao. Admin session mein `SELECT current_database(), current_user` se confirm karo. Example sirf fresh approved preview ke liye hai.

```powershell
$direct = Read-Host 'Preview direct Neon hostname'
$admin = Read-Host 'Neon admin login'
$roleSql = (Get-Content -Raw db/roles.sql).Replace('dimin_dev', 'dimin_preview')
$roleSql
# Review aur approval ke baad hi SQL execute karo
$roleSql | psql -X -W -v ON_ERROR_STOP=1 "host=$direct dbname=dimin_preview user=$admin sslmode=require"
psql -X -W "host=$direct dbname=dimin_preview user=$admin sslmode=require"
```

psql ke andar `\conninfo`, `\password dimin_runtime`, `\password dimin_migrator`, phir `\q`. Har role aur environment ke liye unique random password secure manager mein rakho. Import role ka password sirf approved offline development job ko chahiye. Existing roles par timeouts aur grants [Neon notes](NEON.md) ke saath compare karo. Production provisioning ke liye approved operator isi process ko production ke verified direct endpoint aur `dimin_prod` ke saath repeat kare.

3. Neon **Connect** mein correct role aur database select karo. [Pooled URL](https://neon.com/docs/connect/connection-pooling) sirf runtime ke liye hai. **Pooling off** karke direct migration URL lo. [Environment table](ENVIRONMENT.md) se exact scope check karo. Vercel ko migrator, owner ya importer credentials mat do. Auto-injected Neon URLs ko review karke remove karo.
4. Change se pehle schema compatibility, backup, restore window aur recovery drill confirm karo. Migration SQL 0000–0003 aur [checksums](../db/runner.ts) review karo. Unexpected destructive SQL ya ledger mismatch aaye to stop karo. Purane app version ke saath backward compatibility confirm karo.

### Manual migration · sirf approved operator

Fresh PowerShell 7 session mein project root kholo. Existing runtime/import variables inherit mat karo. `db:release` dotenv files load nahi karta. Command ke liye direct host aur full direct URL ko independently verify karo. Password shell history mein avoid karne ke liye masked prompt hai.

```powershell
Set-Location C:\Dimin
$stage = 'preview'
$hostName = Read-Host 'Exact reviewed direct Neon hostname'
$env:DATABASE_URL_UNPOOLED = Read-Host 'Direct dimin_migrator URL' -MaskInput
try {
  pnpm db:release $stage $hostName --apply
  if ($LASTEXITCODE -ne 0) { throw 'Migration stopped. Check the target and ledger.' }
} finally {
  Remove-Item Env:DATABASE_URL_UNPOOLED -ErrorAction SilentlyContinue
}
```

Production approval ke baad separate session mein `$stage = 'production'` aur verified production host/URL use karo. Script direct host, role, database name, lock, ledger aur checksum verify karti hai. Already applied migration repeat nahi hoti. Automatic downgrade nahi hai. Development ke liye alag `pnpm db:migrate DIRECT_DEV_HOST` aur `pnpm db:check` use karo. Development CLI mein production credentials mat daalo.

After migration protected runtime se `/api/status/database` par `available: true` chahiye. Index verify karne ke liye `/api/models?source=index&limit=1` check karo. Approved source se model, revision aur artifact counts compare karo. Publisher snapshots ko import success mat samjho. Existing importer development tak restricted hai. Hosted data seeding ke liye alag approved process chahiye.

## 4. Vercel import aur preview

**Important** Git import ka pehla Deploy production URL bana sakta hai. Approval ke bina Deploy ya Import complete mat karo. Agar abhi sirf preview approve hai to protected staging project use karo, production project, domain aur credentials alag rakho. [Vercel project behavior](https://vercel.com/docs/projects) pehle check karo.

1. Vercel → Add New → Project → GitHub par sirf approved private repo ka access do. Framework **Next.js**, Root Directory repository root `.`, Output Directory framework default rakho. `src`, `src/app` ya `out` root nahi hain.
2. [Node 26.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) select karo. [vercel.json](../vercel.json) install aur build mein pnpm 11.25.0 pin karta hai. Install `npx --yes pnpm@11.25.0 install --frozen-lockfile`, build `npx --yes pnpm@11.25.0 build`. Dashboard mein conflicting overrides hatao. [Package managers](https://vercel.com/docs/package-managers) aur [deployment exclusions](https://vercel.com/docs/deployments/vercel-ignore) dekho.
3. [System variables](https://vercel.com/docs/environment-variables/system-environment-variables) enabled rakho. Preview aur Production scopes individually configure karo. Preview ko `AI_MODE=catalog`, `REGISTRY_ENABLED=false`, optional test `PREVIEW_DATABASE_URL` do. Preview mein `APP_ORIGIN` blank rakho. Production DB, Claude aur RPC secrets preview se door rakho. Preview access protection enable karo. Untrusted fork code ko credentials mat do.
4. Main ko Production Branch set karo. Approved non-main branch ka preview build kholo. Actual deployment URL ya Vercel branch URL use karo. Production settings ke liye fresh production build karo. Preview build ko sirf alias badal kar production mein mat bhejo.

### Preview checklist

- [ ] Build logs mein correct Node, frozen install, Next detection aur koi migration command nahi.
- [ ] `/robots.txt` sab crawlers ko disallow kare, sitemap mein public links na hon. Home metadata noindex ho.
- [ ] `/api/health` web scope ok, DB probe expected state, catalog source aur stale label truthful ho.
- [ ] Mobile menu, keyboard, reduced motion, WebGL fallback, workspace catalog answer, local-only consent aur worker SHA-256 test karo. DevTools mein file upload nahi hona chahiye.
- [ ] Registry disabled state, 404, invalid API query, console, network aur CSP verify karo. Private deployment protection ka login required ho sakta hai.

## 5. Domain aur production

1. Project Settings → Domains → Add Existing mein approved domain add karo. DNS provider par [Vercel ke project-specific records](https://vercel.com/docs/domains/working-with-domains/add-a-domain) lagao. Apex aur www ke liye jo records dashboard dikhaye wahi use karo. Verification TXT agar maanga jaye tab add karo. MX aur unrelated TXT records preserve karo. DNS aur TLS certificate ready hone ka wait karo.
2. Ek primary HTTPS host choose karo. Baaki aliases ko usi host pe redirect karo. Production `APP_ORIGIN` mein wahi origin bina trailing slash set karo. Pooled `DATABASE_URL`, unique `RATE_LIMIT_SECRET`, `AI_MODE=catalog` aur `REGISTRY_ENABLED=false` se shuru karo. Optional engines baad mein separately approve karo. Environment badalne par fresh deployment zaroori hai.
3. Approved commit, last healthy deployment ID, rollback operator aur Neon recovery point record karo. Production deployment owner approval ke baad hi trigger karo.

### Production checklist

- [ ] Verified Git SHA, green checks, protected credentials, backup aur approved migration ledger confirm karo.
- [ ] HTTPS, redirects, canonical URLs, favicon, social image, security headers, branded 404 aur browser console check karo.
- [ ] Primary domain se workspace POST chale. Unknown origin reject ho. Provider status, counters, import counts aur source timestamps confirm karo.
- [ ] Desktop aur mobile par preview journeys repeat karo. Monitoring mein latency, errors, DB availability aur provider cost dekho. Field metrics ke liye real traffic chahiye.

```powershell
$site = (Read-Host 'Verified production HTTPS origin').TrimEnd('/')
Invoke-RestMethod "$site/api/health"
Invoke-RestMethod "$site/api/status/database"
(Invoke-WebRequest "$site/robots.txt").Content
(Invoke-WebRequest "$site/sitemap.xml").Content
(Invoke-WebRequest "$site/brand/favicon.png" -Method Head).StatusCode
(Invoke-WebRequest "$site/brand/square.png" -Method Head).StatusCode
```

## 6. Rollback aur recovery

- App regression par rollout pause karo. Last healthy version ki schema compatibility confirm karke Vercel Deployments se [eligible production deployment rollback](https://vercel.com/docs/instant-rollback) choose karo. Domain, secrets aur health dobara verify karo. Git mein fix review karke next approved build banao.
- App rollback DB changes reverse nahi karta. Credentials leak par involved keys revoke aur rotate karo. Paid AI disable rakho. Affected import jobs pause karo, evidence aur timestamps preserve karo.
- Data incident par [Neon history window](https://neon.com/docs/introduction/branching) verify karo. Incident se pehle ka point ek isolated recovery branch par restore karo. Ledger checksums, privileges, row counts, new writes aur manifest samples compare karo. Stale rate counters aur budget totals reconcile kiye bina Claude re-enable mat karo. Original branch preserve karo. Reviewed forward fix ya approved cutover ke baad runtime URL update karke redeploy aur smoke test karo. Retention se bahar approved independent backup chahiye.
