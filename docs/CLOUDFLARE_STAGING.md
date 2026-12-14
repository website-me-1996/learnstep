# Isolated Cloudflare staging (do not use production DNS)

GitHub Actions asset inventory found the raw ONNX Runtime JSEP and asyncify WASM binaries exceed Workers' 25 MiB per-file static asset limit. Staging packaging splits only those known hashed binaries, verifies roundtrip SHA-256, and serves the original byte stream through a narrow Worker route. Ordinary builds and the current wrangler.json production target are unchanged.

- Repository: website-me-1996/learnstep
- Branch: fix/six-validator-parity-20261214
- Worker name: learnstep-staging (separate from Worker 1 and fikrawar-api)
- Build command: npm run build:cloudflare:angular
- Deploy command: npx wrangler deploy --config wrangler.staging.json
- For a non-deploying preflight: npx wrangler deploy --config wrangler.staging.json --dry-run
- Node: 24.15.0; ONNXRUNTIME_NODE_INSTALL_CUDA=skip
- Use workers.dev only; no custom domain, no production database binding. This is a separate Durable Object namespace. OAuth remains unconfigured until staging credentials are explicitly set.
- If Workers Builds expects the default config filename, use CLI with the explicit staging config, or a separate staging-only branch with a matching default config. Do not rename or delete an existing production Worker.
- D1 learnstep-courses-v1 is course content, not the Durable Object account data. Do not re-import, migrate, or bind the production D1 to this staging project without an approved migration plan.

CI tests the packer and streaming helper without a Cloudflare account. Passing the checks does not prove Cloudflare deployment or live account OAuth.
