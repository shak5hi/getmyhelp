# Legal pages for getmyhelp.in

Three public pages the Google Play listing needs. The content is final; they only need hosting.

## The pages

| Page | URL to publish at | File to upload | Used for |
|---|---|---|---|
| Privacy Policy | `https://getmyhelp.in/privacy.html` | `legal/site/privacy.html` | Play Console → App content → **Privacy policy**; also the store listing's privacy link |
| Delete your account | `https://getmyhelp.in/delete-account.html` | `legal/site/delete-account.html` | Play Console → App content → Data safety → **Delete account URL** |
| Terms and Conditions | `https://getmyhelp.in/terms.html` | `legal/site/terms.html` | Linked from the other two pages and from the website footer |

Each file is a complete, self-contained HTML page: no scripts, images, fonts or external CSS. It works on phones, follows light and dark mode, and is styled to match the app. Upload the three files side by side in the site root. They link to each other by file name (`privacy.html` and so on), so keep the names exactly as they are.

## Requirements (Google Play checks these)

- **Public:** no login, no cookie wall, no pop-up blocking the text, and not limited by country.
- **HTTPS**, and each URL returns **200** directly. No redirect to the home page, and no "page not found" page served with a 200.
- **An HTML web page.** Not a PDF, Google Doc or download.
- **Permanent.** Play re-checks these links. If a page goes down, the app can be pulled from the store.
- **The text must match what's in the app.** Don't edit wording on the website, because the app shows the same text from `legal/content.json`. If you put the text into the site's own template instead of uploading the files, copy it word for word and keep the "Last updated" date.

## Nice to have

- Footer links on every page of getmyhelp.in: **Terms**, **Privacy**, **Delete account**.
- The support address used in these pages, **support@getmyhelp.in**, must receive mail and be read. The pages promise to acknowledge complaints within 24 hours and resolve them within 15 days.

## When the text changes

1. Edit `legal/content.json` (and the `updated` date).
2. Run `npm run legal` to regenerate `legal/site/*.html`.
3. Upload the new files to the website **and** release an app update, so the two stay the same.

## Check after uploading

```sh
for p in privacy terms delete-account; do curl -s -o /dev/null -w "%{http_code}  https://getmyhelp.in/$p.html\n" https://getmyhelp.in/$p.html; done
```

All three should print `200`. Then open each one on a phone to check it reads properly.
