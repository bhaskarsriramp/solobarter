# Release only a commit already pushed to GitHub. Build on the VM.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $branch = 'discovery-production'
  $repo = 'https://github.com/bhaskarsriramp/solobarter.git'
  if ((git branch --show-current) -ne $branch -or (git remote get-url origin) -ne $repo) { throw 'Wrong branch or repository' }
  $sha = git rev-parse HEAD
  $remote = git ls-remote --exit-code origin "refs/heads/$branch"
  if ($LASTEXITCODE -or $sha -notmatch '^[a-f0-9]{40}$' -or ($remote -split '\s+')[0] -ne $sha) { throw 'Push the reviewed commit first' }
  $command = @"
set -eu
exec 9>solo-release.lock
flock -n 9
if [ ! -d solo-source ]; then
  git clone --single-branch --branch $branch $repo solo-source
fi
cd solo-source
test "`$(git remote get-url origin)" = "$repo"
test "`$(git branch --show-current)" = "$branch"
test -z "`$(git status --porcelain)"
git pull --ff-only origin $branch
test "`$(git rev-parse HEAD)" = "$sha"
bash deploy/discovery-install.sh $sha
"@
  $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($command.Replace([string][char]13,'')))
  gcloud.cmd --project=project-8f1196fc-02da-4cd7-bf2 --quiet compute ssh bhask@solosaas-discovery --zone=us-central1-a --tunnel-through-iap --command="echo $encoded | base64 -d | bash"
  if ($LASTEXITCODE) { throw 'VM release failed' }
  if (!(Invoke-RestMethod https://solosaas.co/api/health).ready) { throw 'Health check failed' }
  Write-Output "Discovery is running $sha"
} finally { Pop-Location }
