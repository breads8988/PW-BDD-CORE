// Demo server: static pages, a login (form + API) that sets a session cookie, and a small claims API.
//
//   GET  /                  public/standard.html
//   GET  /<file>            public/<file> (standard.html, legacy.html)
//   GET  /shadcn/...        ../shadcn-app/dist (build it first: pnpm --filter shadcn-app build)
//   GET  /login             login form (Username, Password, "Sign in")
//   POST /login             form login: sets the session cookie, redirects to /account
//   POST /api/login         JSON login { username, password }: sets the session cookie
//   GET  /account           "Signed in as <role>" or "Not signed in"
//   GET  /api/me            { username, role } or 401
//   GET  /api/claims        list, filtered by ?status= if given (session required)
//   POST /api/claims        create { requester } -> 201 claim, Location header set (session required)
//   GET  /api/claims/:id    claim or 404 (session required)
//   DEL  /api/claims/:id    204 or 404 (session required)
//   GET  /api/flaky/:key    503 for the first 2 calls of each key, then 200 { attempts }
//   POST /api/contact       application/x-www-form-urlencoded { name, email } -> 200 { received }
//   POST /api/upload        multipart/form-data, one file field -> 201 { filename, size }
//
// Fake users for the demo only; their credentials are in .env.demo.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, join, normalize } from 'node:path';

const port = Number(process.env.PORT ?? 4173);
const publicDir = join(import.meta.dirname, 'public');
const shadcnDistDir = join(import.meta.dirname, '..', 'shadcn-app', 'dist');
const shadcnPrefix = '/shadcn/';

const users = {
  admin: { password: 'admin-password', role: 'admin' },
  staff: { password: 'staff-password', role: 'staff' },
};

const claims = new Map();
const flakyAttempts = new Map();

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const loginPage = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Sign in</title></head>
<body>
  <h1>Sign in</h1>
  <form method="post" action="/login">
    <div><label for="username">Username</label> <input id="username" name="username"></div>
    <div><label for="password">Password</label> <input id="password" name="password" type="password"></div>
    <button type="submit">Sign in</button>
  </form>
</body>
</html>`;

function accountPage(user) {
  const status = user ? `Signed in as ${user.role}` : 'Not signed in';
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Account</title></head>
<body>
  <h1>Account</h1>
  <p data-testid="session-status">${status}</p>
</body>
</html>`;
}

function readCookie(request, name) {
  const cookieHeader = request.headers.cookie ?? '';
  for (const part of cookieHeader.split(';')) {
    const [cookieName, ...valueParts] = part.trim().split('=');
    if (cookieName === name) {
      return decodeURIComponent(valueParts.join('='));
    }
  }
  return undefined;
}

function currentUser(request) {
  const username = readCookie(request, 'session');
  if (username === undefined || !(username in users)) {
    return undefined;
  }
  return { username, role: users[username].role };
}

function authenticate(username, password) {
  const user = users[username];
  return user !== undefined && user.password === password;
}

function sessionCookie(username) {
  return `session=${encodeURIComponent(username)}; Path=/; HttpOnly; SameSite=Lax`;
}

async function readRawBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readBody(request) {
  return (await readRawBody(request)).toString('utf8');
}

// Minimal multipart/form-data parser: enough for the demo's own upload test, not a general-purpose one.
function parseMultipart(buffer, boundary) {
  const boundaryBytes = Buffer.from(`--${boundary}`);
  const fields = {};
  const files = [];

  let partStart = buffer.indexOf(boundaryBytes);
  while (partStart !== -1) {
    const partEnd = buffer.indexOf(boundaryBytes, partStart + boundaryBytes.length);
    if (partEnd === -1) break;

    const part = buffer.subarray(partStart + boundaryBytes.length, partEnd);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd !== -1) {
      const header = part.subarray(0, headerEnd).toString('utf8');
      let content = part.subarray(headerEnd + 4);
      if (content.subarray(-2).toString('utf8') === '\r\n') {
        content = content.subarray(0, -2);
      }

      const name = /name="([^"]+)"/.exec(header)?.[1];
      const filename = /filename="([^"]+)"/.exec(header)?.[1];
      if (name !== undefined) {
        if (filename !== undefined) {
          files.push({ field: name, filename, size: content.length });
        } else {
          fields[name] = content.toString('utf8');
        }
      }
    }
    partStart = partEnd;
  }

  return { fields, files };
}

function sendJson(response, status, body, extraHeaders = {}) {
  response.writeHead(status, { 'content-type': 'application/json', ...extraHeaders }).end(JSON.stringify(body));
}

function sendHtml(response, html) {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
}

async function handleApi(request, response, requestUrl) {
  const urlPath = requestUrl.pathname;

  if (request.method === 'POST' && urlPath === '/api/login') {
    const { username, password } = JSON.parse((await readBody(request)) || '{}');
    if (!authenticate(username, password)) {
      sendJson(response, 401, { error: 'Invalid username or password' });
      return;
    }
    sendJson(response, 200, { username, role: users[username].role }, { 'set-cookie': sessionCookie(username) });
    return;
  }

  const flakyMatch = urlPath.match(/^\/api\/flaky\/([\w-]+)$/);
  if (request.method === 'GET' && flakyMatch) {
    const key = flakyMatch[1];
    const attempts = (flakyAttempts.get(key) ?? 0) + 1;
    flakyAttempts.set(key, attempts);
    if (attempts <= 2) {
      sendJson(response, 503, { error: 'Temporarily unavailable', attempts });
      return;
    }
    sendJson(response, 200, { attempts });
    return;
  }

  if (request.method === 'POST' && urlPath === '/api/contact') {
    const form = new URLSearchParams(await readBody(request));
    const received = { name: form.get('name') ?? '', email: form.get('email') ?? '' };
    if (received.name === '' || received.email === '') {
      sendJson(response, 400, { error: 'name and email are required' });
      return;
    }
    sendJson(response, 200, { received });
    return;
  }

  if (request.method === 'POST' && urlPath === '/api/upload') {
    const contentType = request.headers['content-type'] ?? '';
    const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
    if (boundary === null) {
      sendJson(response, 400, { error: 'Expected multipart/form-data with a boundary' });
      return;
    }
    const { files } = parseMultipart(await readRawBody(request), boundary[1] ?? boundary[2]);
    const file = files[0];
    if (file === undefined) {
      sendJson(response, 400, { error: 'No file field found' });
      return;
    }
    sendJson(response, 201, { filename: file.filename, size: file.size });
    return;
  }

  const user = currentUser(request);
  if (user === undefined) {
    sendJson(response, 401, { error: 'Not signed in' });
    return;
  }

  if (request.method === 'GET' && urlPath === '/api/me') {
    sendJson(response, 200, user);
    return;
  }

  if (urlPath === '/api/claims') {
    if (request.method === 'GET') {
      const status = requestUrl.searchParams.get('status');
      const list = status === null ? [...claims.values()] : [...claims.values()].filter((claim) => claim.status === status);
      sendJson(response, 200, list);
      return;
    }
    if (request.method === 'POST') {
      const { requester } = JSON.parse((await readBody(request)) || '{}');
      if (typeof requester !== 'string' || requester === '') {
        sendJson(response, 400, { error: 'requester is required' });
        return;
      }
      const claim = { id: randomUUID(), requester, status: 'open', createdBy: user.username };
      claims.set(claim.id, claim);
      sendJson(response, 201, claim, { location: `/api/claims/${claim.id}` });
      return;
    }
  }

  const claimMatch = urlPath.match(/^\/api\/claims\/([\w-]+)$/);
  if (claimMatch) {
    const claim = claims.get(claimMatch[1]);
    if (claim === undefined) {
      sendJson(response, 404, { error: 'Claim not found' });
      return;
    }
    if (request.method === 'GET') {
      sendJson(response, 200, claim);
      return;
    }
    if (request.method === 'DELETE') {
      claims.delete(claim.id);
      response.writeHead(204).end();
      return;
    }
  }

  sendJson(response, 404, { error: 'Not found' });
}

function resolveStaticFile(urlPath) {
  if (urlPath === '/shadcn' || urlPath === shadcnPrefix) {
    return { baseDir: shadcnDistDir, filePath: join(shadcnDistDir, 'index.html') };
  }
  if (urlPath.startsWith(shadcnPrefix)) {
    const relativePath = urlPath.slice(shadcnPrefix.length);
    return { baseDir: shadcnDistDir, filePath: normalize(join(shadcnDistDir, relativePath)) };
  }
  const fileName = urlPath === '/' ? 'standard.html' : urlPath;
  return { baseDir: publicDir, filePath: normalize(join(publicDir, fileName)) };
}

async function serveStatic(response, urlPath) {
  const { baseDir, filePath } = resolveStaticFile(urlPath);
  if (!filePath.startsWith(baseDir)) {
    response.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const body = await readFile(filePath);
    const contentType = contentTypes[extname(filePath)] ?? 'application/octet-stream';
    response.writeHead(200, { 'content-type': contentType }).end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? '/', 'http://localhost');
  const urlPath = requestUrl.pathname;

  try {
    if (urlPath.startsWith('/api/')) {
      await handleApi(request, response, requestUrl);
      return;
    }

    if (urlPath === '/login') {
      if (request.method === 'POST') {
        const form = new URLSearchParams(await readBody(request));
        const username = form.get('username') ?? '';
        if (!authenticate(username, form.get('password') ?? '')) {
          sendHtml(response, loginPage);
          return;
        }
        response.writeHead(302, { location: '/account', 'set-cookie': sessionCookie(username) }).end();
        return;
      }
      sendHtml(response, loginPage);
      return;
    }

    if (urlPath === '/account') {
      sendHtml(response, accountPage(currentUser(request)));
      return;
    }

    await serveStatic(response, urlPath);
  } catch (error) {
    console.error(error);
    sendJson(response, 500, { error: 'Internal server error' });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Demo server: http://127.0.0.1:${port}`);
});
