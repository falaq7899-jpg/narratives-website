# narratives.ae

Website for Narratives Space Technical Services LLC.

## Editing the website

Go to **https://narratives.ae/admin**, sign in, change text or photos, and click **Save**.
Vercel publishes the change automatically within about a minute.

## How it's put together

- `content/` — all the words, projects, services and testimonials (edited through /admin)
- `static/` — photos (`static/images`), the stylesheet and the /admin dashboard
- `build.js` — turns the content into the web pages; Vercel runs it on every change
- `vercel.json` — tells Vercel to run `node build.js` and publish the `dist/` folder

To preview locally: `node build.js`, then open `dist/index.html` through any local web server.
