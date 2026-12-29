# Fruit Terminal
Terminal app in Blood (blood-lang.org, pre-alpha; `export PATH=$HOME/.blood/bin:$PATH`), a credited fork of Blood's MIT terminal.
- Check: `blood check`. Tests: `blood test src/*_tests.blood` (run chrome/main/transport apart from the rest). Release: `blood build --release fruit.main -o build/fruit-release`.
- Mac app: `scripts/package-mac.sh`. Icons from `assets/icon.svg`: `scripts/make-icons.sh`.
- `site/`: static site (`node site/serve.mjs`), deploy from `site/` with `npx wrangler@4 deploy` to the Fruit Labs Cloudflare account (check `whoami`). `assets/term.js` draws the app window, `assets/grapes.js` the grape dots; the film should use both. Page pictures: `ENGINE=<chrome-headless-shell> node site/tools/shotpage.mjs`.
- Never claim what was not measured or tested.
