#!/usr/bin/env bash
# Saves the mailbox for comment and review emails in the VM user's private ~/.bashrc.
# Asks for the password without showing it, and checks it with Zoho before saving anything.
set -euo pipefail
read -rp "Mailbox email: " mail_user
read -rsp "Zoho app password (hidden): " mail_pass; echo
[[ "$mail_user" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ && -n "$mail_pass" ]] || { echo "Enter an email address and password."; exit 1; }
cd "$(systemctl show solo -p WorkingDirectory --value)"
host=$(bash -c 'source ~/.bashrc; printf %s "${SMTP_HOST:-smtp.zoho.in}"')
port=$(bash -c 'source ~/.bashrc; printf %s "${SMTP_PORT:-465}"')
CHECK_USER="$mail_user" CHECK_PASS="$mail_pass" CHECK_HOST="$host" CHECK_PORT="$port" node --input-type=module -e '
import nodemailer from "nodemailer";
const {CHECK_USER:user,CHECK_PASS:pass,CHECK_HOST:host,CHECK_PORT}=process.env,port=Number(CHECK_PORT);
try{await nodemailer.createTransport({host,port,secure:port===465,requireTLS:true,auth:{user,pass},connectionTimeout:12000}).verify();console.log("Zoho accepted the login.")}
catch(e){console.error("Zoho refused the login:",e.code||e.name,"- nothing was saved.");process.exit(1)}'
umask 077
next=$(mktemp "$HOME/.bashrc.XXXXXX")
trap 'rm -f "$next"' EXIT
{
  printf 'export COMMUNITY_MAIL_USER=%q\n' "$mail_user"
  printf 'export COMMUNITY_MAIL_PASS=%q\n' "$mail_pass"
  grep -v '^export COMMUNITY_MAIL_\(USER\|PASS\)=' "$HOME/.bashrc" || true
} > "$next"
bash -n "$next"
mv "$next" "$HOME/.bashrc"
sudo systemctl restart solo
curl --retry 12 --retry-delay 2 --retry-connrefused -fsS http://127.0.0.1:5017/api/health; echo
echo "Saved. Comment and review emails are on."
