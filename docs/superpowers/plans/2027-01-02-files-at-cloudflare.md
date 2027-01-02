# Files at Cloudflare Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** planned. Nothing is built.

**Goal:** the videos, pictures and sounds of a review load straight from a public R2 bucket, while all words stay behind the login.

**Architecture:** `publish` sends the files from the director's computer to R2, in a folder with a random name, each named by its hash. The review that lies in Netlify's store then names their public addresses, so the gate gives them only to whoever gets the review. Without the new setting `files`, all goes the way it goes today.

**Tech Stack:** TypeScript, zod, `aws4fetch` (MIT, no dependencies) to sign requests to R2, Vitest, Playwright for the local suite.

**Spec:** [files at Cloudflare, and a better player](../specs/2027-01-01-files-at-cloudflare-design.md), approved on 2027-01-02. This plan is for the first pull request. The player gets a plan of its own when this is merged, because both change the same pages.

## Decided here, because the spec leaves it open

- **The addresses are part of the review:** `Review.addresses`, by the id of the file. An edition that has none keeps its files in the store, as today. So nothing has to guess where a file is.
- **The gate answers 404 for `/file/...` of an edition with addresses.** It does not redirect.
- **The made-up videos that try a gate stay in the store.** So every check of a driver still tries what it tries today. `publish` checks the files at R2 besides.
- **The key is only read when files are sent or deleted.** So `invite`, `people` and `comments` work on a computer without it.
- **A file is sent with one request,** which R2 takes up to about 5 GB. `openAsBlob` of Node streams it from the disk with its length.
- **A random folder is forgotten when it is empty.** The next `publish` makes another one.

## Global Constraints

- Built on `feature/keep-pictures`, and merged after it.
- All paths below are in `modules/review` unless they begin with `docs/` or `modules/`.
- "Comments, decisions, rounds, all other text and the list of people stay behind the login." No text of a review goes to R2, also not in a name or a header.
- "There is no silent change from one to the other: if R2 is set up and does not work, `publish` stops and says why."
- The key to the bucket never goes into the project, to Netlify, or into anything that is printed.
- Names of files at R2: `<64 hex digits>/<sha256 in hex>.<ending>`. Sent with `Cache-Control: public, max-age=86400`.
- The gate runs without Node. `src/bundle.test.ts` checks it. So `online.ts`, `gate.ts`, `friends.ts`, `stored.ts` and `editions.ts` import nothing of Task 1 or 2.
- No `any`, no `as Type`, no `@ts-ignore`, no fallbacks. Files below 500 lines. Imports with `@/`.
- CI runs unit tests only. What needs a browser or the network is local.
- Examples use `files.example.com`. No name of a real account, bucket or domain of the owner goes into the repository.
- No attribution to an AI in commits or in the pull request. Commit and push after each task.
- Break what a new test names, and see it fail, before you trust it.

## Review Focus

- **A video that was published before `files` was set up:** the next `publish` sends its files to R2, and a page that is still open plays the version before to its end. Task 6.
- **`files` is taken out of the settings while files lie at R2:** `publish` refuses and says what to do. `withdraw` still closes the review, and then says that files are still public. Task 6.
- **The same file is in the review and behind a link for friends:** `unshare` leaves it there for the review, and `withdraw` deletes it. Task 4.
- **The line breaks during an upload:** nothing new is shown, and the next `publish` sends only what is missing. Tasks 1 and 6.
- **The bucket is set up, and its domain does not answer yet,** as in the first minutes: `publish` stops before anything new is shown, and names the address. Task 6.

## Files

| File | What it is for |
| --- | --- |
| `src/drivers/files.ts` (new) | What a place for public files has to bring |
| `src/drivers/r2/r2.ts` (new) | R2: signs, sends, lists, deletes |
| `src/drivers/checkFiles.ts` (new) | Checks files at their public addresses |
| `src/publicFiles.ts` (new) | Which files of a video lie there, and which can go |
| `src/publicFiles.fakes.ts` (new) | Such a place in memory |
| `src/put.ts`, `src/share.ts`, `src/links.ts`, `src/dropHidden.ts`, `src/scraps.ts`, `src/stored.ts`, `src/friends.ts` | Use and name the addresses |
| `src/answers.ts`, `src/online.ts`, `src/drivers/netlify/*` | Let the pages load from that one address |
| `src/publish.ts`, `src/onlineCommands.ts`, `src/friendsCommands.ts`, `src/drivers/check.ts`, `src/cli.ts` | The commands and the checks |
| `src/pages/parts.tsx`, `src/pages/talking.ts`, `src/door/watch.*` | The pages |

---

### Task 1: Files of a video at a public place

**Files:**
- Create: `src/drivers/files.ts`, `src/publicFiles.ts`, `src/publicFiles.fakes.ts`
- Modify: `src/store.ts` (`KEYS.folder = 'folder'`), `src/put.ts`, `src/view.ts`
- Test: `src/publicFiles.test.ts`

**Interfaces:**
- Consumes: `fingerprintOf(path)` of `@videocontrol/command`, `atOnce`, `readEntry`, `randomKey`, `FILE_TYPES`, `endingOf`.
- Produces:

```ts
// src/drivers/files.ts
export interface PublicFiles {
  /** Where everybody can open them, without a slash at the end. */
  readonly address: string
  /** Sends a file as a whole. */
  put(key: string, path: string, type: string): Promise<void>
  list(prefix: string): Promise<readonly string[]>
  delete(key: string): Promise<void>
  /** Asks for a public address, as anybody would. */
  ask(request: Request): Promise<Response>
}
export interface FilesDriver {
  readonly name: string
  /** Checks the settings. Reads the key in the folder `keys` only when it is needed. */
  connect(settings: unknown, keys: string): PublicFiles
}

// src/publicFiles.ts
export type Addresses = Readonly<Record<string, string>>
/** Sends what is not there yet. Returns the address of each file, by its id. */
export function putPublic(section: ReviewStore, files: PublicFiles, paths: ReadonlyMap<string, string>): Promise<Addresses>
/** Deletes what is in the folder of the video and not among these addresses. */
export function clearPublic(section: ReviewStore, files: PublicFiles, keep: readonly string[]): Promise<void>
/** Whether files of this video can be at a public place. */
export function hasPublic(section: ReviewStore): Promise<boolean>

// src/put.ts, taken out of setNew, which uses it
export function threeTimes(run: () => Promise<void>): Promise<void>

// src/view.ts, in Review
  /** Where its files are, by their ids. Undefined if the gate has them. */
  addresses?: Readonly<Record<string, string>>

// src/publicFiles.fakes.ts
export interface FakeFiles extends PublicFiles {
  readonly kept: Map<string, { bytes: Uint8Array; type: string }>
  /** The keys that were sent, in order. */
  readonly sent: string[]
  /** Called before each upload. Throws to break off there. */
  beforePut: (key: string) => void
  /** Whether it answers at all. */
  answers: boolean
}
export function fakeFiles(): FakeFiles // address 'https://files.test'
```

The fake `ask` answers with `sendNamed` of `src/answers.ts` for a key that is there, so that parts work, and with 404 for all else, also for `/`.

- [ ] **Step 0: Bring in the branch this is built on.** `git fetch && git merge origin/feature/keep-pictures` (or `origin/main` if it is merged by then). Then `pnpm install && pnpm test`. Expected: all pass before anything is changed.

- [ ] **Step 1: Write the failing tests** in `src/publicFiles.test.ts`, with `fakeStore()`, `fakeFiles()` and files in a temporary folder:

```ts
const NAME = /^https:\/\/files\.test\/[0-9a-f]{64}\/[0-9a-f]{64}\.mp4$/

it('names files by a random folder and what is in them', async () => {
  const { 'video.mp4': at } = await putPublic(section, files, new Map([['video.mp4', film]]))
  expect(at).toMatch(NAME)
  expect(at).toContain(await fingerprintOf(film))
  expect([...files.kept.values()][0]).toMatchObject({ type: 'video/mp4' })
})
it('says nothing of the video in a name', async () => {
  await putPublic(section, files, new Map([['scrap-secret-plan.mp4', film]]))
  expect([...files.kept.keys()].join()).not.toMatch(/scrap|secret|plan/)
})
it('sends the same file only once, also for two ids', async () => {
  const both = new Map([['a.mp4', film], ['b.mp4', film]])
  await putPublic(section, files, both)
  await putPublic(section, files, both)
  expect(files.sent).toHaveLength(1)
})
it('gives each video a folder of its own', async () => {
  const one = await putPublic(section, files, new Map([['a.mp4', film]]))
  const two = await putPublic(other, files, new Map([['a.mp4', film]]))
  expect(one['a.mp4']).not.toBe(two['a.mp4'])
})
it('goes on where it broke off', async () => {
  files.beforePut = (key) => { if (files.sent.length === 1) throw new Error('The line is dead') }
  const both = new Map([['a.mp4', film], ['b.mp4', newer]])
  await expect(putPublic(section, files, both)).rejects.toThrow('The line is dead')
  files.beforePut = () => undefined
  await putPublic(section, files, both)
  expect(files.sent).toHaveLength(2)
})
it('deletes all but what is named, and only of this video', async () => {
  const mine = await putPublic(section, files, new Map([['a.mp4', film], ['b.mp4', newer]]))
  await putPublic(other, files, new Map([['a.mp4', film]]))
  await clearPublic(section, files, [mine['a.mp4']])
  expect(files.kept.size).toBe(2)
  await clearPublic(section, files, [])
  expect(files.kept.size).toBe(1)
  expect(await hasPublic(section)).toBe(false)
  expect(await hasPublic(other)).toBe(true)
})
```

- [ ] **Step 2: Run them.** `pnpm --filter @videocontrol/review exec vitest run src/publicFiles.test.ts`. Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement** the interfaces above. The folder is `randomKey()`, kept at `KEYS.folder` as JSON, written with mark `null`; if that returns false, read the one that is there. Hash first, leave out doubles, then send with `atOnce` and `threeTimes`. `clearPublic` deletes the entry `KEYS.folder` once nothing is kept, after the files are gone.
- [ ] **Step 4: Run them again,** and `pnpm --filter @videocontrol/review test`. Expected: PASS.
- [ ] **Step 5: Commit** "Keep files of a video at a public place".

---

### Task 2: R2

**Files:**
- Create: `src/drivers/r2/r2.ts`
- Modify: `package.json` (dependency `aws4fetch` `^1.0.20`), root `pnpm-lock.yaml`
- Test: `src/drivers/r2/r2.test.ts`

**Interfaces:**
- Consumes: `PublicFiles`, `FilesDriver` of Task 1.
- Produces: `export const r2Driver = (outside: { ask(request: Request): Promise<Response> }): FilesDriver`, with the name `'r2'`.

Settings, strict: `{ at: 'r2', account: /^[0-9a-f]{32}$/, bucket: /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/, address: an https origin without path, and without a slash at the end }`.

The key lies in `<keys>/r2-<bucket>.json` as `{ "accessKeyId": "...", "secretAccessKey": "..." }`.

- [ ] **Step 1: Write the failing tests.** `ask` records each request and answers from a list. The key file is written with mode `0o600`.

```ts
it('sends a file to the bucket, signed, with its length and type', async () => {
  await connect().put('f/a.mp4', film, 'video/mp4')
  const [{ method, url, headers, body }] = asked
  expect([method, url]).toEqual(['PUT', `https://${ACCOUNT}.r2.cloudflarestorage.com/my-videos/f/a.mp4`])
  expect(headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 /)
  expect(headers.get('content-type')).toBe('video/mp4')
  expect(headers.get('cache-control')).toBe('public, max-age=86400')
  expect(body).toEqual(readFileSync(film))
})
it('lists all, also if R2 gives them in several answers', async () => {
  answers = [page(['f/a.mp4'], 'next one'), page(['f/b.mp4'])]
  expect(await connect().list('f/')).toEqual(['f/a.mp4', 'f/b.mp4'])
  expect(new URL(asked[1].url).searchParams.get('continuation-token')).toBe('next one')
})
it('reads the key only when it is needed', () => {
  expect(() => connect({}, '/nowhere')).not.toThrow()
})
it('says which file with the key is missing, and how to make one', async () => {
  await expect(connect({}, '/nowhere').list('')).rejects.toThrow(
    /\/nowhere\/r2-my-videos\.json.*Object Read & Write/s
  )
})
it('refuses a key that others can read', async () => {
  chmodSync(keyFile, 0o644)
  await expect(connect().list('')).rejects.toThrow('chmod 600')
})
it('never tells the key when R2 refuses', async () => {
  answers = [new Response('<Error>SECRET</Error>', { status: 403 })]
  const problem = await connect().list('').catch(String)
  expect(problem).toMatch(/403/)
  expect(problem).not.toMatch(/SECRET|ID-1/)
})
it.each([{ address: 'http://files.example.com' }, { address: 'https://files.example.com/x' }, { account: 'x' }, { more: 1 }])(
  'refuses settings like %j', (changed) => expect(() => connect(changed)).toThrow()
)
```

- [ ] **Step 2: Run them.** Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement.** `AwsClient` of `aws4fetch` with `service: 's3'`, `region: 'auto'`, and its `sign`, so that `ask` sends the request. The body is `await openAsBlob(path)` of `node:fs`. List with `list-type=2`, and read `<Key>` and `<NextContinuationToken>` with expressions, because our keys need no escaping. The token does, so decode `&amp;`, `&lt;`, `&gt;`, `&quot;`. An answer that is not ok throws the method, the status and the bucket, without the body of the answer.
- [ ] **Step 4: Run them again.** Expected: PASS. Also `pnpm check:isolation`.
- [ ] **Step 5: Commit** "Send files to Cloudflare R2".

---

### Task 3: A review that names its addresses

**Files:**
- Modify: `src/put.ts`, `src/stored.ts`, `src/scraps.ts`, `src/dropHidden.ts`, `src/pages/talking.ts`, `src/pages/parts.tsx`
- Test: `src/put.test.ts`, `src/stored.test.ts`, `src/scraps.test.ts`, `src/online.test.ts`

**Interfaces:**
- Consumes: `putPublic`, `Review.addresses`.
- Produces: `putReview(store, { review, files }, at?: PublicFiles): Promise<string>`. With `at`, the edition has `review.addresses`, the sizes in `files`, and no `pieces`.

- [ ] **Step 1: Write the failing tests.**

```ts
// put.test.ts
it('puts nothing but the review into the store if files have another place', async () => {
  const edition = await putReview(store, { review: EMPTY, files: new Map([['video.mp4', first]]) }, fakeFiles())
  const found = await readEdition(store, edition)
  expect(found?.review.addresses?.['video.mp4']).toMatch(/^https:\/\/files\.test\//)
  expect(found?.files).toEqual({ 'video.mp4': 2 * PIECE + 5 })
  expect(await store.list('contents/')).toEqual([])
})
// stored.test.ts: such an edition
it('has no file that lies elsewhere', async () =>
  expect(await place.file('video.mp4', edition)).toBeUndefined())
// scraps.test.ts
it('gives others no address of what is kept from them', () => {
  const addresses = Object.fromEntries([...SHOWN, ...HIDDEN, 'video.mp4'].map((id) => [id, `https://files.test/${id}`]))
  expect(Object.keys(reviewFor(SAM, { ...WITH_SCRAPS, addresses }).addresses ?? {})).toEqual([...SHOWN, 'video.mp4'])
})
// online.test.ts: published with fakeFiles()
it('tells addresses only to somebody who is in', async () => {
  const mine = await ask('/boat/review.json', { headers: { cookie } })
  expect(await mine.text()).toContain('https://files.test/')
  for (const path of ['/boat/', '/boat/review.json', video()]) {
    const answer = await ask(path)
    expect(answer.status).toBe(401)
    expect(await answer.text()).not.toContain('files.test')
  }
})
```

Also extend the test "takes a scrap away at once that guests do not see any more" in `publish.test.ts` in Task 6, not here.

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** `forOthers` filters `addresses` with `goesWith` of the scrapbook that it returns. `dropHidden` takes the dropped ids out of `review.addresses` as well. `storedPlace.file` returns undefined if the review of the edition has `addresses`. `useFileUrl` gives `addresses[id]` if the review has `addresses`, and throws `No address for <id>` if that id is not in them; otherwise it gives what it gives today. `Talking` picks `addresses` from `Shown`.
- [ ] **Step 4: Run** `pnpm --filter @videocontrol/review test` and `pnpm --filter @videocontrol/review typecheck`. Expected: PASS, with `bundle.test.ts`.
- [ ] **Step 5: Commit** "Name the addresses of files in a review".

---

### Task 4: The link for friends

**Files:**
- Modify: `src/links.ts`, `src/share.ts`, `src/friends.ts`, `src/door/watch.html`, `src/door/watch.tsx`, `src/online.fakes.ts` (add `{{film}}` to the made-up page)
- Test: `src/friends.test.ts`

**Interfaces:**
- Produces:
  - `Link.at?: { film: string; picture?: string }`, with `z.url()` for both.
  - `shareFilm(store, { path, picture, title, version }, at?: PublicFiles): Promise<string>`.
  - `clearShown(section: ReviewStore, files: PublicFiles): Promise<void>` in `src/share.ts`. It calls `clearPublic` and keeps the addresses in the editions `now.edition` and `now.before` and in all links.

- [ ] **Step 1: Write the failing tests.**

```ts
it('names the address of the video and the picture', async () => {
  const { text } = await textOf(await share('Paper Boat', still, files))
  expect(text.match(/https:\/\/files\.test\/[0-9a-f/]+\.(mp4|jpg)/g)).toHaveLength(2)
})
it('has no video itself then', async () => {
  const page = await share('Paper Boat', still, files)
  for (const name of ['video.mp4', 'picture.jpg'])
    expect((await site.ask(`${page}/${name}`)).status).toBe(404)
})
it('leaves a file that the review still shows, and deletes it in the end', async () => {
  await site.show(await put(film, files), 1)
  await share('Paper Boat', undefined, files)
  expect(files.kept.size).toBe(1)
  await endLinks(site.video)
  await clearShown(site.video, files)
  expect(files.kept.size).toBe(1)
  await withdraw(site.video)
  await clearShown(site.video, files)
  expect(files.kept.size).toBe(0)
})
it('keeps the video of a link when the review shows another one', async () => {
  await share('Paper Boat', undefined, files)
  await clearShown(site.video, files)
  expect(files.kept.size).toBe(1)
})
```

The existing tests of links without `files` stay as they are, apart from the made-up page.

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** The files get the ids `FILM` and `FILM_PICTURE` for `putPublic`. `size` stays the size of the video. `watch.html` gets `data-film="{{film}}"`, which is empty if the gate has the video. `watch.tsx` takes `film` and `picture` as whole addresses if `data-film` is not empty.
- [ ] **Step 4: Run** the tests of the package. Expected: PASS. `bundle.test.ts` still finds no word of a review in the files for friends.
- [ ] **Step 5: Commit** "Give friends the address of their video".

---

### Task 5: What a page may load

**Files:**
- Modify: `src/answers.ts`, `src/online.ts`, `src/drivers/driver.ts`, `src/drivers/netlify/edge.ts`, `src/drivers/netlify/netlify.ts`
- Test: `src/online.test.ts`, `src/drivers/netlify/netlify.test.ts`, `e2e/online.test.ts`

**Interfaces:**
- Produces:
  - `OnlineSite.files?: string`, the address of `PublicFiles`.
  - `ReviewDriver.connect(settings, keyOf, files?: string): Promise<OnlinePlace>`.
  - `loadingFrom(response: Response, files: string): Response` in `src/answers.ts`.

- [ ] **Step 1: Write the failing tests.**

```ts
// online.test.ts
const policy = async (site: FakeSite, path: string) =>
  (await site.ask(path)).headers.get('content-security-policy')
it('lets pages load pictures, films and sounds from one more address', async () => {
  const site = fakeSite(undefined, undefined, 'https://files.test')
  expect(await policy(site, '/boat/')).toBe(
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; img-src 'self' https://files.test; media-src 'self' https://files.test"
  )
})
it('lets them load nothing from elsewhere without one', async () => {
  expect(await policy(fakeSite(), '/boat/')).not.toContain('img-src')
})
// netlify.test.ts
it('tells the gate where files are, and is another gate then', async () => {
  const place = await connect({}, program, 'https://files.test')
  await place.install()
  expect(deployed['netlify/edge-functions/review.js']).toContain('"files":"https://files.test"')
  expect(place.gate).not.toBe((await connect()).gate)
})
```

`fakeSite` gets a third parameter `files?: string`.

- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** `loadingFrom` sets the header on each answer of `createOnlineGate`, in the one function that it returns. `files` is one of the `parts` in `netlify.ts`, and `z.string().optional()` in `edge.ts`.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Add a case to `e2e/online.test.ts`:** the gate with `files` at a second local server on another port, which sends the keys of `fakeFiles()`. After a login the video reaches `readyState >= 2`, `currentTime` can be set to the middle, a picture has `naturalWidth > 0`, and no request for `/file/` reaches the gate. Run `pnpm build && pnpm test:integration`. Expected: PASS.
- [ ] **Step 6: Commit** "Let pages load files from their public address".

---

### Task 6: The commands

**Files:**
- Create: `src/drivers/checkFiles.ts`
- Modify: `src/publish.ts`, `src/onlineCommands.ts`, `src/friendsCommands.ts`, `src/drivers/check.ts`, `src/cli.ts`, `src/commands.fakes.ts`
- Test: `src/drivers/checkFiles.test.ts`, `src/publish.test.ts`, `src/onlineCommands.test.ts`

**Interfaces:**
- Consumes: all above.
- Produces:
  - `Online.filesDrivers: readonly FilesDriver[]`, and `Connected.files?: PublicFiles`.
  - `checkFiles(files: PublicFiles, addresses: Addresses, built: ReadonlyMap<string, StoredFile>): Promise<void>`. Throws if something is wrong.
  - `takeAway(section: ReviewStore, files?: PublicFiles): Promise<void>`.
  - `CheckedPlace.addresses?: Addresses`.

- [ ] **Step 1: Write the failing tests for `checkFiles`.** It passes with `fakeFiles()` after `putPublic`, and throws if an address answers 404, if it answers 200 to a request for a part, if the bytes in the middle are other ones, and if `/` or `/?list-type=2` answers with a text that has the folder in it. Each error names the address that was asked.
- [ ] **Step 2: Write the failing tests for the commands.**

```ts
// publish.test.ts, where put() can take `files`
it('sends files to their place, and the review to the store')       // kept.size 1, no key in contents/, the address in now's edition
it('shows nothing new if a file cannot be opened at its address')   // files.ask answers 503: rejects, and now() is the edition of before
it('shows nothing new if an upload breaks off')                     // beforePut throws: rejects, and now() is the edition of before
it('changes nothing at the place if the bucket does not answer')    // files.answers = false on the first publish: place.installed is []
it('moves a video that was published without a place for files')    // first put() without, then with: `before` still has its pieces, the new one addresses
it('deletes files that no edition and no link names any more')      // three times with other films: kept.size 2
it('takes a scrap away at once that guests do not see any more')    // extend: with files, its two files are gone from kept, its ids from the edition before
it('refuses to go on without the place where files are')            // with, then without: rejects /"files"/, and now() is unchanged
// onlineCommands.test.ts, online.json with files: { at: 'made-up-files' }
it('gives the driver of the place only its own settings')           // connected equals [MADE_UP], without "files"
it('names the drivers for files if there is none with this name')
it('deletes the files when the review is withdrawn')                // kept.size 0
it('withdraws all the same if files cannot be deleted, and says so')// files.answers = false: status 1, err has "still be opened", and the edition is null
it('withdraws without "files" as well, and says what is left')      // the same, with "files" taken out of online.json
it('ends the link for friends, and deletes only what was its own')
```

Each has the assertions named beside it.

- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Implement.**
  - `connect` in `onlineCommands.ts` takes `files` out of the settings of the place, finds its driver by `files.at`, and gives `files.address` to the driver of the place as the third argument.
  - `publishNow` begins with `await files?.list('try/')`, so that a missing key or a bucket that does not answer stops it before anything changes. After `siteAt` it throws if `hasPublic(section)` and there is no `files`: `Files of this video are at a public place, and <place> does not name it any more. Put "files" back, or withdraw the video first`.
  - `putReview` gets `files`. Between it and `change`, `publishNow` runs `checkFiles` with the same few files as `someOf`.
  - `clearOld` calls `clearShown` at its end.
  - `takeAway` closes the review first. If files cannot be deleted after that, or `hasPublic` and there is no `files`, it throws: `The review is withdrawn, but its files can still be opened by whoever has their addresses: <reason>. Run "withdraw" again when that is solved`. In this message no address is named.
  - `endShare` calls `clearShown` after `endLinks`. What `unshare` prints gets this sentence if `files` is there: `The address of the video itself can work for up to a day, and longer if the review shows the same file`.
  - In `check.ts`, "An invited person gets what was built" asks for `addresses[id]` through `checkFiles` if the place has `addresses`. All other checks stay as they are.
  - `cli.ts` gives `r2Driver` the same patient `ask` as Netlify, with 30 minutes instead of two, because a file goes in one request.
- [ ] **Step 5: Run** `pnpm test`, `pnpm typecheck`, `pnpm lint`. Expected: PASS, and `check:duplicates` finds nothing.
- [ ] **Step 6: Commit** "Publish files of a review to Cloudflare".

---

### Task 7: The guide, and a real place

**Files:**
- Modify: `README.md`, root `CLAUDE.md` (the paragraph about `modules/review`), `docs/superpowers/specs/2026-12-29-review-website-design.md`, `docs/superpowers/specs/2027-01-01-files-at-cloudflare-design.md`

- [ ] **Step 1: Write a section "Faster videos with Cloudflare" in the guide,** after the setup of Netlify. In this order: what becomes public, as the spec lists it; that it needs a domain that Cloudflare manages; make a bucket; connect the domain under "Custom Domains"; make an API token with "Object Read & Write" for this one bucket; put it into `~/.config/videocontrol/keys/r2-<bucket>.json` with `chmod 600`; add `files` to the place, as in the spec; publish again. Say that `withdraw` and `unshare` delete files, and that copies can last up to a day. Correct each sentence of the guide that says that something ends "at once" where that holds only without `files`. Look up the prices again, and give the month.
- [ ] **Step 2: Run** `pnpm test` and `pnpm check:consumer`. Expected: PASS.
- [ ] **Step 3: Commit** "Describe files at Cloudflare".
- [ ] **Step 4: Ask the owner** to make the token for the bucket and to put it into the file. It is never pasted into a conversation.
- [ ] **Step 5: Try it with a site that nobody needs,** and ask the owner which one. Publish a made-up video of about 100 MB without `files`, and measure in a browser: the time until it plays, the time after a jump to the middle, and the number of requests. Publish it again with `files`, and measure the same. Repeat in Safari on an iPhone, with the owner.
- [ ] **Step 6: Look at what is public.** `https://<address>/` and `https://<address>/?list-type=2` list nothing. After `withdraw`, the bucket is empty.
- [ ] **Step 7: Write the numbers into the spec,** also if they are disappointing, and set its status to built. Commit "Say how fast files from Cloudflare are".
- [ ] **Step 8: Review the whole branch,** also for logic that was written twice. Then open the pull request, after `feature/keep-pictures` is merged.
