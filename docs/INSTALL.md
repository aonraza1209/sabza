# Installing Sabza, and opening it without a connection

- `public/index.html` is the app's page, `public/manifest.webmanifest` describes the app to phones.
- **Icons** are drawn by `node scripts/make-icons.mjs` from the placeholder logo. Commit the result.
- **Who sees what** (`src/lib/install`): browsers that can ask themselves (Chrome, Edge, Samsung Internet) get a button. iPhones, iPads and other Android browsers get steps. An installed app shows neither.
- **iPhone:** the installed app has its own storage, apart from Safari, so people log in once more. Links in emails open in the browser, not the app.

## The service worker

`npm run build:web` ends by writing `dist/sw.js` from `scripts/sw.template.js`, with the list of files in that build. A build without that step still works, but needs a connection to open.

- It keeps only the app's own public files. Plants, photos and the login are never in it (`docs/DATA.md` covers those).
- With a connection, the newest version always opens. Without one, with a server fault, or after 4 seconds of waiting, the kept version opens.
- A new version is kept all or nothing, and takes over once Sabza has been closed. Files that didn't change aren't fetched again.
- It is off in development, and in the browser tests except `e2e/install.spec.ts`.
- **To remove it,** publish a `sw.js` that deletes the `sabza-app-` caches and calls `registration.unregister()`. Only deleting the file leaves it running on people's phones.
