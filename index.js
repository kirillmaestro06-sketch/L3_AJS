const https = require('node:https');

const BASE_URL = 'https://jsonplaceholder.typicode.com';
const TIMEOUT_MS = 15_000;

function sortPostsByTitleLength(posts) {
  return [...posts].sort((a, b) => b.title.length - a.title.length);
}

function sortCommentsByName(comments) {
  return [...comments].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

function selectUserFields(users) {
  return users.map(({ id, name, username, email, phone }) => ({
    id, name, username, email, phone,
  }));
}

function filterIncompleteTodos(todos) {
  return todos.filter(({ completed }) => !completed);
}

function getJsonWithCallback(path, callback) {
  const request = https.get(BASE_URL + path, (response) => {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      response.resume();
      request.destroy(new Error(`${path}: HTTP ${response.statusCode}`));
      return;
    }

    let body = '';
    response.setEncoding('utf8');
    response.on('data', (chunk) => {
      body += chunk;
    });
    response.once('error', (error) => request.destroy(error));
    response.once('end', () => {
      let data;
      try {
        data = JSON.parse(body);
      } catch (error) {
        callback(error);
        return;
      }
      callback(null, data);
    });
  });
  request.once('error', callback);
  request.setTimeout(TIMEOUT_MS, () => {
    request.destroy(new Error(`${path}: request timed out`));
  });
}

function getPostsWithCallback(callback) {
  getJsonWithCallback('/posts', (error, posts) => {
    if (error) return callback(error);
    callback(null, sortPostsByTitleLength(posts));
  });
}

function getCommentsWithCallback(callback) {
  getJsonWithCallback('/comments', (error, comments) => {
    if (error) return callback(error);
    callback(null, sortCommentsByName(comments));
  });
}

function readJson(response, path) {
  if (!response.ok) {
    throw new Error(`${path}: HTTP ${response.status}`);
  }
  return response.json();
}

function getJsonWithPromise(path) {
  return fetch(BASE_URL + path, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    .then((response) => readJson(response, path));
}

function getUsersWithPromise() {
  return getJsonWithPromise('/users').then(selectUserFields);
}

function getTodosWithPromise() {
  return getJsonWithPromise('/todos').then(filterIncompleteTodos);
}

async function getJsonWithAsyncAwait(path) {
  const response = await fetch(BASE_URL + path, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  return readJson(response, path);
}

async function getPostsWithAsyncAwait() {
  const posts = await getJsonWithAsyncAwait('/posts');
  return sortPostsByTitleLength(posts);
}

async function getCommentsWithAsyncAwait() {
  const comments = await getJsonWithAsyncAwait('/comments');
  return sortCommentsByName(comments);
}

async function getUsersWithAsyncAwait() {
  const users = await getJsonWithAsyncAwait('/users');
  return selectUserFields(users);
}

async function getTodosWithAsyncAwait() {
  const todos = await getJsonWithAsyncAwait('/todos');
  return filterIncompleteTodos(todos);
}

function showResult(label, error, items) {
  if (error) {
    console.error(`${label}: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`\n${label} (${items.length})`);
  console.table(items.slice(0, 3));
}

function runDemo() {
  getPostsWithCallback((error, items) => showResult('Callback /posts', error, items));
  getCommentsWithCallback((error, items) => showResult('Callback /comments', error, items));

  const requests = [
    ['Promise /users', getUsersWithPromise],
    ['Promise /todos', getTodosWithPromise],
    ['Async/await /posts', getPostsWithAsyncAwait],
    ['Async/await /comments', getCommentsWithAsyncAwait],
    ['Async/await /users', getUsersWithAsyncAwait],
    ['Async/await /todos', getTodosWithAsyncAwait],
  ];

  for (const [label, load] of requests) {
    load().then(
      (items) => showResult(label, null, items),
      (error) => showResult(label, error),
    );
  }
}

module.exports = {
  getPostsWithCallback,
  getCommentsWithCallback,
  getUsersWithPromise,
  getTodosWithPromise,
  getPostsWithAsyncAwait,
  getCommentsWithAsyncAwait,
  getUsersWithAsyncAwait,
  getTodosWithAsyncAwait,
};

if (require.main === module) {
  runDemo();
}
