# Deploying Solo Barter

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
export VERTEX_LOCATION="us-central1"
export SMTP_HOST="smtp.gmail.com"
export SMTP_PORT="465"
export SMTP_USER="hi@solosaas.co"
export SMTP_PASS="..."         # Google Workspace app password; empty = mails are only logged
export MAIL_FROM="Solo Barter <hi@solosaas.co>"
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

## GitHub secret

`DEPLOY_SSH_KEY`: private key whose public half is in `~bhask/.ssh/authorized_keys` on the VM.
