// Builds the public legal pages from legal/content.json (the same text the app
// shows), for hosting on the website and linking from the Play Store listing:
//
//   legal/site/terms.html           -> Terms and Conditions
//   legal/site/privacy.html         -> Privacy Policy      (Play: "Privacy policy" URL)
//   legal/site/delete-account.html  -> Account deletion    (Play: "Delete account" URL)
//
// Run: node scripts/build-legal.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const legal = JSON.parse(readFileSync(join(root, "legal", "content.json"), "utf8"));
const out = join(root, "legal", "site");
mkdirSync(out, { recursive: true });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linkEmail = (s) => esc(s).split(legal.email).join(`<a href="mailto:${legal.email}">${legal.email}</a>`);

const page = (title, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(legal.app)}</title>
<style>
  :root { color-scheme: light dark; --bg:#F7F4EE; --text:#1B1525; --muted:#5E566B; --accent:#5A2CA0; --line:#E6E0D6; }
  @media (prefers-color-scheme: dark) { :root { --bg:#17151C; --text:#ECE8E1; --muted:#B3ACBD; --accent:#B9A6E0; --line:#2E2A36; } }
  body { margin:0; background:var(--bg); color:var(--text); font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
  main { max-width:720px; margin:0 auto; padding:40px 20px 64px; }
  h1 { font-size:30px; line-height:1.2; margin:0 0 6px; letter-spacing:-0.02em; }
  h2 { font-size:18px; margin:32px 0 8px; }
  p, li { color:var(--muted); }
  .meta { font-size:13px; color:var(--muted); margin:0 0 24px; }
  .intro { color:var(--text); }
  a { color:var(--accent); }
  nav { display:flex; gap:16px; font-size:14px; margin-bottom:32px; border-bottom:1px solid var(--line); padding-bottom:16px; }
  nav strong { color:var(--text); margin-right:auto; }
</style>
</head>
<body>
<main>
<nav><strong>${esc(legal.app)}</strong><a href="terms.html">Terms</a><a href="privacy.html">Privacy</a><a href="delete-account.html">Delete account</a></nav>
${body}
</main>
</body>
</html>
`;

const doc = (d) =>
  page(
    d.title,
    `<h1>${esc(d.title)}</h1>
<p class="meta">${esc(legal.app)} · ${esc(legal.operator)} · Last updated ${esc(legal.updated)}</p>
<p class="intro">${linkEmail(d.intro)}</p>
${d.sections.map((s) => `<h2>${esc(s.h)}</h2>\n${s.p.map((p) => `<p>${linkEmail(p)}</p>`).join("\n")}`).join("\n")}`
  );

writeFileSync(join(out, "terms.html"), doc(legal.terms));
writeFileSync(join(out, "privacy.html"), doc(legal.privacy));
writeFileSync(
  join(out, "delete-account.html"),
  page(
    "Delete your account",
    `<h1>Delete your ${esc(legal.app)} account</h1>
<p class="meta">${esc(legal.app)} · ${esc(legal.operator)}</p>
<h2>In the app</h2>
<ol>
  <li>Open ${esc(legal.app)} and sign in.</li>
  <li>If you have an active plan, cancel it first: on Home tap <strong>Manage plan</strong>, then <strong>Cancel plan</strong>. An account with a live plan can't be deleted.</li>
  <li>Tap the <strong>Account</strong> tab, scroll to the bottom and tap <strong>Delete my account</strong>.</li>
  <li>Type DELETE to confirm. Your account is deleted straight away and you are signed out.</li>
</ol>
<h2>Without the app</h2>
<p>Email <a href="mailto:${legal.email}?subject=Delete%20my%20account">${legal.email}</a> with the subject “Delete my account” and the mobile number you sign in with. We will confirm the request with that number and delete the account within 15 days.</p>
<h2>What is deleted</h2>
<p>Your name, mobile number, email and flat details; your link to your society; your profile photo; your notifications and notification settings; and your help's attendance records. Your assignments to service providers end, and the account can no longer be signed in to.</p>
<h2>What is kept, without your name or number</h2>
<p>Community posts and replies (they stay in the discussion, shown without your name); support tickets with their comments and attachments; ratings and feedback you gave a provider; bookings and plan requests; invoices and payment records, which tax law requires us to keep; and visitor entry logs, which stay with your society as its security records. See the <a href="privacy.html">Privacy Policy</a> for details.</p>`
  )
);
console.log("Wrote", ["terms.html", "privacy.html", "delete-account.html"].map((f) => join("legal", "site", f)).join(", "));
