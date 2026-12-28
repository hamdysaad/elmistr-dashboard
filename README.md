# Elmistr dashboard

Admin panel for `elmistrBackend`, in English and Arabic.

    npx npm@11 install   # npm 10 cannot resolve these dependencies
    npm start            # http://localhost:4200, needs the backend on http://localhost:8080
    npm test
    npm run build        # output in dist/

In development, `proxy.conf.json` forwards `/api` to the backend. In production, serve `dist/` and `/api` from the
same domain, and send unknown paths to `index.html`.

Texts are in `src/app/core/i18n.ts`. A missing Arabic translation is a build error.
