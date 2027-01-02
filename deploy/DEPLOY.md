# Deploying SoloSaaS Discovery

Use the `discovery-production` branch of `bhaskarsriramp/solobarter`. Keep secrets in the existing VM environment. Stage only reviewed source and tests. After testing and committing, run from the repository root

```powershell
git push origin HEAD:refs/heads/discovery-production
.\deploy\discovery-release.ps1
```

Pushing alone leaves production unchanged. The release command uses gcloud IAP to tell the Discovery VM to pull the matching commit from GitHub. Uncommitted files are excluded. The VM builds in a fresh directory under `~/solo-releases`, checks the API and publishes the new web entry point. The active backend directory is shown by `systemctl show solo -p WorkingDirectory --value`. Its parent contains the deployed commit in `REVISION`. To revert a release, revert the change in Git, test and run the same release sequence.

### Discovery secrets

The `solo` systemd service sources the VM user's mode-600 `~/.bashrc` before starting Node. Place exports before the non-interactive shell return. Keep `NODE_ENV=production` and set `MONGO_URI`, `JWT_SECRET` and `CODE_VAULT_KEY` there. Production skips dotenv. Never put real credentials in Git, Vite settings, build files or command history.

For Razorpay, edit the commented block on the VM. Set `RZP_KEY_ID`, `RZP_KEY_SECRET` and `RZP_WEBHOOK_SECRET` together. Start with `ADS_MODE=test`. The `ADS_ENABLED` and `ADS_PAYMENTS_ENABLED` flags are separate and default to off. Enable only when ready. After edits, run `bash -n ~/.bashrc`, restart `solo` and check `/api/health`. Avoid printing the environment.

## Legacy Solo Barter only

Push to `solobranch`. GitHub Actions SSHes into **solosaas-vm** and runs `~/deploy.sh`, which pulls the branch and runs `deploy/vm-deploy.sh` from it: build the web app, copy the backend, restart pm2, check `/api/health`, reload nginx.

## Where settings live

No secret is ever committed. On the VM every setting is an `export` line in `/home/bhask/.bashrc`, like the Clipo VM. `vm-deploy.sh` loads them and restarts pm2 with `--update-env`.

```bash
# --- Solo Barter ---
export NODE_ENV="production"
export PORT="5000"
export APP_URL="https://solosaas.co"
export MONGO_URI="mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/DBNAME?retryWrites=true&w=majority"
export JWT_SECRET="..."        # openssl rand -hex 32
export CODE_VAULT_KEY="..."    # openssl rand -hex 32 (changing it makes stored coupon codes unreadable)
export VERTEX_PROJECT="project-d5fae3d0-518f-4e2f-b26"
export VERTEX_LOCATION="global"
export GEMINI_MODEL="gemini-3.8-flash"
export SMTP_HOST="smtp.zoho.in"
export SMTP_PORT="465"
export SMTP_USER="verify@solosaas.co"
export SMTP_PASS="..."         # Zoho password for verify@solosaas.co; empty = mails are only logged
export MAIL_FROM="SoloSaaS <verify@solosaas.co>"
export PROPOSALS_MAIL_USER="proposals@solosaas.co"
export PROPOSALS_MAIL_PASS="..."
export PROPOSALS_MAIL_FROM="SoloSaaS <proposals@solosaas.co>"
```

To change a setting: edit `~/.bashrc`, then redeploy (push, re-run the workflow, or run `~/deploy.sh` on the VM).

The API refuses to start if `MONGO_URI`, `JWT_SECRET` or `CODE_VAULT_KEY` is missing.

## Local development

```bash
cp backend/.env.example backend/.env   # fill in your own values; .env is gitignored
cd backend && npm install && npm run dev
cd web && npm install && npm run dev
```

## After a VM restart

pm2 is registered with systemd (`pm2 startup`), so the API and worker come back on boot. If they don't: `pm2 resurrect`, or run `~/deploy.sh`.

## Keys (the repo is private)

Two separate keys, one per direction:

| Direction | Where the private key lives | Where the public key goes |
| --- | --- | --- |
| GitHub Actions → VM (run the deploy) | GitHub repo secret `DEPLOY_SSH_KEY` | `~bhask/.ssh/authorized_keys` on the VM |
| VM → GitHub (read the code) | `~bhask/.ssh/github_solobarter` on the VM | Repo Settings → Deploy keys, **read-only** |

The VM reaches GitHub through the alias `github-solobarter` in `~/.ssh/config`, so the repo remote is `git@github-solobarter:bhaskarsriramp/solobarter.git`.

## Comment and review emails

Makers are emailed about new comments and reviews from a dedicated Zoho mailbox. They stay off until it is set.
Run `bash ~/solo-source/deploy/set-community-mail.sh` on the VM: it asks for the app password without showing it,
checks the login with Zoho, saves both values in `~/.bashrc` and restarts the service.

## Redis

`redis-server` runs on the VM, on localhost only, with `/etc/redis/solo.conf` (160 MB cap, append-only file).
It caches product profiles (10 minutes) and logos (7 days), and queues visitor events for about a second before
they are saved to MongoDB, which stays the permanent record. The site keeps working if Redis is stopped.
Set `REDIS_URL` to use another address. nginx gives `/api/discovery/logo` its own higher rate limit.

## SoloSaaS Pro (monthly plan)

Pro stays "coming soon" until all of these are set in the server's `~/.bashrc` and `solo` is restarted. Use live keys from the Razorpay account that holds the plans.

- `RZP_KEY_ID`, `RZP_KEY_SECRET`, `RZP_WEBHOOK_SECRET`: type these in yourself. Never commit them.
- `ADS_MODE=live`, `ADS_ENABLED=on`, `ADS_PAYMENTS_ENABLED=on`: Pro includes click credit, so promotion must be on.
- `RZP_PRO_PLAN_INR=plan_UJJDLOP4EwY0al` (₹1,975 a month, visitors in India)
- `RZP_PRO_PLAN_USD=plan_UJJBb1SNNW1cg9` ($24 a month, everyone else)
- `PRO_ENABLED=on`

In Razorpay, add the webhook `https://solosaas.co/api/discovery/ads/webhook` with the same webhook secret, for `payment.captured` and every `subscription.*` event. Events from other products on the account are ignored.

If a plan's price differs from `PRICE` in `backend/services/pro.js`, Pro stays closed for that country and the log says so.
