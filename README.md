# Solo Barter (solosaas.co)

> The zero-cash marketplace for bootstrapped SaaS founders to trade 90-day Pro plan access.

## Live Production
- **Landing Page & App:** [https://solosaas.co](https://solosaas.co)
- **API Health:** [https://solosaas.co/api/health](https://solosaas.co/api/health)

## Architecture
- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons, Canvas Confetti.
- **Backend:** Node.js, Express, MongoDB Atlas, Scrypt password hashing, AES-256-GCM coupon code vault.
- **Autonomous Scraper:** TinyFish multi-key web scraper & Gemini profile extractor.
- **Hosting:** GCP Compute Engine VM (`solosaas-vm`), Nginx reverse proxy, PM2 process management (`solosaas-api` and `solosaas-worker`), Let's Encrypt SSL.
- **CI/CD:** GitHub Actions on push to `solobranch` with automated SSH deployment.
