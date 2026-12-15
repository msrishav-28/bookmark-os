import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { readFile } from 'node:fs/promises';

// Loaded only by the isolated browser-test process. There is no test switch in application code.
if (process.env.BOOKMARK_E2E !== '1' || !process.env.DATABASE_URL?.includes('@bookmark-e2e.invalid/')) {
  throw new Error('Refusing to start fixture services outside the isolated browser test.');
}

const database = new PGlite({ extensions: { vector } });
await database.exec(await readFile(new URL('../../schema.sql', import.meta.url), 'utf8'));

const originalFetch = globalThis.fetch;
const deadline = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
const posts = [
  { id: '10001', text: 'ROLE: Product engineering internship for 2027 graduates. Remote. Apply at https://example.com/apply', author_id: '501' },
  { id: '10002', text: 'HACKATHON: Build for Tomorrow. Online, teams up to 4. https://example.com/hack', author_id: '502' },
  { id: '10003', text: 'TOOL: Aster CLI. An open source tool for fast local development. https://example.com/tool', author_id: '503' },
  { id: '10004', text: 'RESOURCE: A practical guide to TypeScript, for intermediate developers. https://example.com/learn', author_id: '504' },
  { id: '10005', text: 'UNSORTED: An idea worth coming back to.', author_id: '505', referenced_tweets: [{ type: 'quoted', id: '90001' }] },
];

function classification(text) {
  const result = { category: 'unsorted', confidence: 0.95, roles: null, hackathons: null, tools: null, resources: null };
  if (text.startsWith('ROLE:')) {
    result.category = 'roles';
    result.roles = {
      company: 'Northstar', title: 'Product engineering internship', location: 'Remote', remote: true,
      stipend: null, eligibility: '2027 graduates', apply_link: 'https://example.com/apply', deadline, poster_handle: null,
    };
  }
  if (text.startsWith('HACKATHON:')) {
    result.category = 'hackathons';
    result.hackathons = { event_name: 'Build for Tomorrow', mode: 'online', reg_deadline: deadline, event_dates: null, prize: null, team_size: 4, link: 'https://example.com/hack' };
  }
  if (text.startsWith('TOOL:')) {
    result.category = 'tools';
    result.tools = { name: 'Aster CLI', pricing_model: 'open_source', url: 'https://example.com/tool', one_line_desc: 'A faster local development workflow.' };
  }
  if (text.startsWith('RESOURCE:')) {
    result.category = 'resources';
    result.resources = { topic_tags: ['typescript', 'development'], type: 'article', skill_level: 'intermediate' };
  }
  return result;
}

function rawValue(value, oid) {
  if (value === null || value === undefined) return null;
  if (oid === 16) return value ? 't' : 'f';
  if (oid === 114 || oid === 3802) return JSON.stringify(value);
  if (Array.isArray(value)) return `{${value.map(v => `"${String(v).replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`).join(',')}}`;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

async function execute(tx, statement) {
  const result = await tx.query(statement.query, statement.params.map(value => (value === 'true' ? true : value === 'false' ? false : value)));
  return {
    fields: result.fields,
    rows: result.rows.map(row => result.fields.map(field => rawValue(row[field.name], field.dataTypeID))),
    rowCount: result.affectedRows ?? result.rows.length,
    command: statement.query.trim().split(/\s/)[0],
  };
}

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === 'api.invalid' && url.pathname === '/sql') {
    const statement = JSON.parse(String(init?.body));
    try {
      const result = statement.queries
        ? { results: await database.transaction(async tx => { const results = []; for (const query of statement.queries) results.push(await execute(tx, query)); return results; }) }
        : await execute(database, statement);
      return Response.json(result);
    } catch (error) {
      console.error('Fixture SQL error:', error.message);
      return Response.json({ message: error.message, code: error.code }, { status: 400 });
    }
  }
  if (url.hostname === 'api.x.com') {
    if (url.pathname === '/2/oauth2/token') {
      return Response.json({ access_token: 'fixture-access', refresh_token: 'fixture-refresh', expires_in: 7200, token_type: 'bearer', scope: 'tweet.read users.read bookmark.read offline.access' });
    }
    if (url.pathname === '/2/users/me') return Response.json({ data: { id: '123', username: 'your_workspace' } });
    if (url.pathname === '/2/users/123/bookmarks') {
      if (url.searchParams.has('post.fields') || !url.searchParams.has('tweet.fields')) {
        return Response.json({ errors: [{ message: 'Invalid query parameter: tweet.fields is required instead of post.fields' }] }, { status: 400 });
      }
      return Response.json({
        data: posts.map(post => ({ ...post, created_at: '2026-01-01T12:00:00Z' })),
        meta: { result_count: posts.length },
        includes: {
          users: [
            { id: '501', username: 'northstar' },
            { id: '502', username: 'buildtogether' },
            { id: '503', username: 'aster' },
            { id: '504', username: 'learnbydoing' },
            { id: '505', username: 'a_good_find' },
            { id: '506', username: 'quoted_author' },
          ],
          tweets: [{ id: '90001', text: 'Quoted thread insight worth saving', author_id: '506' }],
        },
      });
    }
    throw new Error(`Unexpected X fixture endpoint: ${url.pathname}`);
  }
  if (url.hostname === 'api.openai.com') {
    const data = JSON.parse(String(init?.body));
    if (url.pathname === '/v1/chat/completions') {
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(classification(JSON.parse(data.messages[1].content).text)), refusal: null } }],
      });
    }
    if (url.pathname === '/v1/embeddings') {
      return Response.json({ data: [{ embedding: Array.from({ length: 1536 }, (_, index) => (index === 0 ? 1 : 0.001)) }] });
    }
    throw new Error(`Unexpected AI fixture endpoint: ${url.pathname}`);
  }
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
    throw new Error('External network access is disabled in browser tests.');
  }
  return originalFetch(input, init);
};
