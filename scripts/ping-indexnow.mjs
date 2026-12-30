const SITE_URL = (process.env.VITE_SITE_URL || 'https://context-panic.pages.dev').replace(/\/+$/, '');
const HOST = new URL(SITE_URL).host;
const KEY = '7c4f2a91e8b34d60a5c1f9e2b7048d3a';

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: `${SITE_URL}/${KEY}.txt`,
  urlList: [
    `${SITE_URL}/`,
    `${SITE_URL}/llms.txt`,
  ],
};

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

const text = await res.text();
console.log(`IndexNow status: ${res.status} ${res.statusText}`);
if (text) console.log(text);
if (!res.ok) process.exit(1);
