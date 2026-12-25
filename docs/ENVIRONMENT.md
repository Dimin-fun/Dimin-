# DIMIN environment settings · Phase 12

Pehle environment choose karo, phir sirf uske variables set karo. [Blank template](../.env.example) mein 20 application keys hain. Kisi secret ki actual value README, Git, screenshots, tickets ya browser code mein mat daalo.

## Kaun sa value kahan set hoga

| Variable                  | Class                      | Kahan aur kyun                                                                                                                                                                                                |
| ------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_ORIGIN`              | Required · Production      | Exact public HTTPS origin, jaise `https://dimin.example` ko apne real domain se replace karo. Path, trailing slash, query ya credentials mat lagao. Local custom port par optional. Preview mein blank rakho. |
| `DATABASE_URL`            | Required · Production      | Restricted pooled `dimin_runtime` login, database `dimin_prod`. Local development mein optional, sirf `dimin_dev`. Preview mein kabhi nahi. Build aur fallback bina iske chal sakte hain.                     |
| `PREVIEW_DATABASE_URL`    | Optional · Preview only    | Dedicated test branch ka restricted pooled `dimin_runtime` login, database `dimin_preview`. Integration QA ke liye chahiye. Production aur Development mein omit karo.                                        |
| `RATE_LIMIT_SECRET`       | Required · Production      | Unique random 32–512 character secret. Trusted Vercel ingress par shared rate counters ke liye HMAC key. Absent ho to free routes par process limits aur paid calls disabled.                                 |
| `AI_MODE`                 | Optional                   | Explicit `catalog` recommended. `ollama` local development mein, `claude` sirf approved Production mein. Blank par configured providers detect ho sakte hain.                                                 |
| `OLLAMA_BASE_URL`         | Development only           | Owner-controlled loopback origin, e.g. `http://127.0.0.1:11434`. Hosted Vercel par omit karo.                                                                                                                 |
| `OLLAMA_MODEL`            | Development only           | Installed local model ka exact tag. Cloud model tags allowed nahi hain.                                                                                                                                       |
| `ANTHROPIC_API_KEY`       | Production only · Optional | Claude opt-in ke liye server key. Preview, local demos aur browser mein mat rakho.                                                                                                                            |
| `ANTHROPIC_MODEL`         | Production only · Optional | Approved adapter values `claude-haiku-4-5-20251001` ya `claude-sonnet-4-6`. Account access aur current rates operator verify kare.                                                                            |
| `AI_DAILY_BUDGET_CENTS`   | Production only · Optional | Claude ke liye positive integer cents, max 2147483647. App har allowed call pe 20 cents reserve karti hai. Provider ka independent hard limit bhi verify karo.                                                |
| `REGISTRY_ENABLED`        | Optional                   | Default off. Sirf verified deployment aur trusted publisher ke saath `true`. Hosted Preview par off rakho.                                                                                                    |
| `RPC_URL`                 | Optional                   | Read-only HTTPS RPC endpoint, token ho sakta hai. Local development/test ke liye loopback Anvil HTTP sirf chain 31337 par.                                                                                    |
| `EXPECTED_CHAIN_ID`       | Optional                   | Registry ka positive decimal network ID.                                                                                                                                                                      |
| `REGISTRY_ADDRESS`        | Optional                   | Deployed DIMIN contract ka verified nonzero 20-byte address, 0x prefix ke saath.                                                                                                                              |
| `REGISTRY_PUBLISHER`      | Optional                   | Trusted publisher ka alag nonzero 20-byte address. Private key nahi chahiye.                                                                                                                                  |
| `REGISTRY_PUBLISHER_NAME` | Optional                   | Published model publisher identifier se exact match.                                                                                                                                                          |
| `REGISTRY_CODE_HASH`      | Optional                   | Reviewed deployed runtime bytecode ka 0x-prefixed 32-byte Keccak hash, [generated contract](../src/shared/registry/contract.ts) se match zaroori hai.                                                         |
| `REGISTRY_CONFIRMATIONS`  | Optional                   | 2–1024 blocks. Blank par 3.                                                                                                                                                                                   |
| `DATABASE_URL_UNPOOLED`   | Migration only             | Direct Neon endpoint par `dimin_migrator` role. Sirf protected operator process mein. Vercel aur app ke dotenv files se bahar rakho.                                                                          |
| `IMPORT_DATABASE_URL`     | Development only           | Trusted offline metadata job ke liye pooled `dimin_importer` login. Existing CLI sirf `dimin_dev` allow karti hai.                                                                                            |

Registry off ho to RPC aur saari registry identity values blank rakho. On karne ke liye confirmations ke alawa saari registry fields chahiye. Claude ko complete configuration, allowed origin, verified ingress, healthy DB counters, available budget aur user consent chahiye. [Provider policy](WORKSPACE.md) aur [registry rules](REGISTRY.md) dekho.

## Windows par local setup

```powershell
Set-Location C:\Dimin
if (-not (Test-Path -LiteralPath .env.local) -and -not (Test-Path -LiteralPath .env)) {
  Copy-Item -LiteralPath .env.example -Destination .env.local
}
git check-ignore -- .env .env.local .env.production
```

Existing dotenv file ko overwrite mat karo. Editor mein minimum values rakho. Next app ke liye local runtime variables hi chahiye. Agar purane .env mein privileged URLs hain to unhe protected credential manager mein transfer karke app ki copy se hatao. Developer CLI aur Next ke dotenv load order alag ho sakte hain. Ek hi key ko multiple files mein duplicate mat karo. Shell variables bhi check karo, lekin secret values print mat karo.

Neon ke liye `postgresql://ROLE:PASSWORD@HOST/DATABASE?sslmode=require` format hai. Password URL-encoded ho. Pooled endpoint ka pehla label `-pooler` pe end hota hai. Direct endpoint pe ye suffix nahi hota. TLS `require` ya `verify-full`, optional `channel_binding=require`, default port 5432. Extra query options reject hote hain. Role aur database ka naam environment se match karo.

## Vercel variables

Project Settings → Environment Variables mein har value ka scope alag select karo. Secret ke liye Sensitive option use karo. Shared **All Environments** selection avoid karo. Preview par production secrets hatao, phir naya build banao. Development ke personal values Vercel se sync karna zaroori nahi hai.

- **Platform-managed** `VERCEL`, `VERCEL_ENV`, `VERCEL_TARGET_ENV`, `VERCEL_URL` aur `VERCEL_BRANCH_URL` Vercel se milte hain. System environment variables enabled rakho. Preview chat exact deployment ya branch ke HTTPS `*.vercel.app` origins accept karti hai. Custom preview domain is policy mein included nahi hai.
- **Runtime-managed** `NODE_ENV` Next set karta hai. `PLAYWRIGHT_CHANNEL` optional local browser test override hai. Inko application secrets mein add mat karo.
- DIMIN mein custom `NEXT_PUBLIC_*` settings allowed nahi hain. [Vercel framework variables](https://vercel.com/docs/environment-variables/framework-environment-variables) ke known exact platform mirrors build ke start par remove hote hain. Unknown ya mismatched values build rok deti hain. Sensitive text commit messages mein bhi mat likho.
- Production secrets ko preview se share mat karo. Local setup, protected migration process aur CI ko alag rakho. [Release steps](DEPLOY.md) follow karo.
