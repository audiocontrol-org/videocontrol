# Files of a review at Cloudflare R2

Date: 2027-01-01. Waits for the approval of the owner.

## Why

The owner says that downloads from Netlify are very slow, and wants Cloudflare because its prices suit large files better. Downloads from R2 [cost nothing](https://developers.cloudflare.com/r2/pricing/), and neither do the first 10 GB that are kept there.

One likely reason for the slowness is our own: files lie in Netlify Blobs in pieces of 1 MB, and each answer to a player ends with its piece. So each megabyte is a request of its own through the login. This was not measured yet.

## What the owner decided

- The files go to Cloudflare R2.
- It starts with the one resolution that is published today. Several resolutions, and a player that chooses between them, come in a later release.
- It does not matter if the video is technically public. What has to stay private is what people say about it.

## Goals

- The video, its pictures and what is in the scrapbook load from Cloudflare, without passing through Netlify.
- Comments, decisions, rounds, all other text and the list of people stay behind the login, as today.
- Who publishes with Netlify alone notices no change.

## Not in this release

- Several resolutions, HLS and hls.js. With one resolution, such a player has nothing to choose from, and the browser already buffers.
- The login, the comments or the pages at Cloudflare.
- Moving what was published before. The next `publish` of a video sends its files to R2.

It has failed if any words of a review can be read without the login, or if something that the director keeps to themselves leaves the computer.

## Approaches

| Approach | For | Against |
| --- | --- | --- |
| **A. Signed links to a private bucket** | No domain needed. Links end by themselves | Keys to R2 at Netlify, and nothing comes from Cloudflare's cache |
| **B. A Worker in front of the bucket** | Files are cached, and access can end soon | A second program to install, update and try |
| **C. A public bucket, with addresses that nobody can guess** | The least code, no keys at Netlify, and files are cached | Whoever has the address of a file can open it. Needs a domain at Cloudflare |
| **Cloudflare Stream** | Makes the resolutions itself | Costs by the minute, and Cloudflare chooses the quality of the picture |

**C**, because the files need no protection. That follows from what the owner said about the video. That it also holds for pictures and sounds is our proposal.

## How it works

```
browser -> Netlify:    log in, and get the page, the text and the comments
browser -> Netlify:    /paper-boat/file/<edition>/video.mp4
                       -> "it is at files.example.com/<random>/<hash>.mp4"
browser -> Cloudflare: the file itself, in the parts that the player wants
```

- **The gate decides as before, and then points to the file.** Its answer to somebody who may have a file is a redirect (302) instead of the bytes. A stranger gets the same refusal as today. So the pages keep their addresses, and the player does not change. The page for friends works in the same way.
- **Addresses:** each video has a folder with a random name of 256 bits, which only its section of the store knows. In it, a file is named by the hash of what is in it. So a file that is there already is not sent again, and no name says anything about the video.
- **An edition says where its files are.** Editions without this are read from Netlify Blobs, as today. There is no silent change from one to the other: if R2 is set up and does not work, `publish` stops and says why.
- **Uploading** goes from the computer of the director straight to R2, through its S3 interface, and never through Netlify. Files are sent as a whole, with their type and how long they may be cached.
- **Deleting:** after `publish`, `unshare` and `withdraw`, files that neither a readable edition nor a link for friends names are deleted from R2. Copies in Cloudflare's cache can last up to a day, because that is how long we allow them to. Clearing the cache would need a further key, so this release does not do it.
- **The page may load pictures, films and sounds from this one address** and nothing else from elsewhere. The gate gets the address with its settings, so setting it up installs a new login once.

## Setting it up

In the file that describes the place:

```json
{
  "driver": "netlify",
  "site": "my-videos",
  "ways": ["google", "github"],
  "files": {
    "at": "r2",
    "account": "<id of the Cloudflare account>",
    "bucket": "my-videos",
    "address": "https://files.example.com"
  }
}
```

- **Without `files`** everything stays at Netlify.
- **The key to the bucket** lies beside the other keys in `~/.config/videocontrol/keys`, readable only by its owner. It is made at Cloudflare for this one bucket, and never goes into the project or to Netlify. If it is missing, the command says which file it expects and how to make the key.
- **`address`** is a domain of the user's own that Cloudflare manages and that is connected to the bucket. Cloudflare's `r2.dev` addresses are limited in speed and meant for tests, so the guide does not recommend them.

## What becomes public

The guide has to say this plainly, before the setup:

- Whoever has the address of a video, picture or sound can open it without logging in, also after they were removed.
- This includes pictures of the storyboard and everything in the scrapbook that is published, with words that are part of a picture.
- `remove` shuts somebody out of the review at once, but not out of files whose addresses they kept. Nor does `unshare` for a file that the review still uses.
- What the director keeps to themselves is not sent, as today. If it was public before, it is deleted like other files.

## Parts

- `src/drivers/r2`: sends, lists and deletes files, and knows nothing of reviews.
- An interface for such a place, so that another service can take the place of R2. The gate knows only addresses.
- `put.ts`, `share.ts`, `clear.ts` and `dropHidden.ts` use it where it is set up. The commands keep their words, except that what they promise about ending at once has to be true.
- `gate.ts` and `friends.ts` point to a file instead of sending it.

## How it is tried

- Unit tests with a made-up bucket: what is sent, what is not sent twice, what is deleted, and that a failed upload shows nothing new.
- `check.ts` also makes sure that strangers are not told where a file is, and that the public address does not list the bucket.
- `publish` opens one new file at its public address, with a part of it as a player would ask, before the review is shown.
- By hand, before merging: the time until a video plays and after a jump, at Netlify and at R2, on a computer and on a phone with Safari. If the redirect makes jumping slow, the review names the addresses itself.

## Order

`feature/keep-pictures`, which is not merged yet, changes how files are put, kept and deleted. This is built on top of it, and merged after it. That branch also changes the player page, which this does not touch.

## Left to the builder

The library or code that signs requests to R2, how large files are sent, and the exact names in the code.
