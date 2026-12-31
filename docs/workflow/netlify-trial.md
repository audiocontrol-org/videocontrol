# Trial: a review on Netlify

**Status:** under way since 2026-12-30. A real answer from a model is still missing. The site is thrown away once the owner has tried it.

A made-up video of 100 MB, on a site of its own, behind a small gate written for this trial. The questions are those of [task 1 of the plan](../superpowers/plans/2026-12-30-review-online.md).

## Measured so far

| Question                                                | Answer                                                                                                                                                                                                                  |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Online without Git and without a build at Netlify?      | Yes: `netlify deploy --prod --no-build`. The gate has to be one bundled file. The tool failed to bundle our sources itself. `@netlify/blobs` imports `process`, which must be written as `node:process`                 |
| Is a secret there for the gate, and nowhere to be read? | Yes with `--secret-env`. It is not in the record of the deployment, nor in the list of the site's variables. It belongs to one deployment, so each deployment has to bring it again                                     |
| Does the gate stand before every address?               | Yes, also before the address of an earlier deployment and before plain files. Netlify's own `/.netlify/internal/` answers 404 without the gate. The deployment contains `netlify.toml`, so nothing private may be in it |
| Does an old gate refuse?                                | Yes, as soon as the store names another one. Between the new deployment and that change, the new gate refuses and the old address still answers                                                                         |
| Do changed entries read as changed?                     | Yes with `strong`: 20 changes and 20 deletions, none read wrong. About 100 ms for each step                                                                                                                             |
| Ten writers at the same moment?                         | Exactly one wins, with `onlyIfNew` and with `onlyIfMatch`                                                                                                                                                               |
| Somebody is removed during a download?                  | The next request is refused at once. A running answer ends within a few MB: 6 MB had arrived with pieces of 1 MB, 17 MB with pieces of 8 MB                                                                             |
| Computing time?                                         | The limit of 50 ms did not show: one second of computing went through. That is no promise, so the gate should still do little                                                                                           |
| Is a made-up login proof refused?                       | Yes, but the login service was not switched on yet, so this has to be repeated                                                                                                                                          |
| Can the gate ask a model?                               | It reaches the service in 100 ms and was refused for lack of a key. A service that does not answer is given up after the time we set, and the comment stays held                                                        |

## The video

Measured with Safari's engine on a computer, over a line of about 1.5 MB/s. In milliseconds, one run, so only large differences mean something. "Whole" answers an open request in one go, "piece" ends each answer with the piece.

| Way              | First picture | Three jumps           |
| ---------------- | ------------- | --------------------- |
| Without the gate | 1513          | 4514, 2749, 1484      |
| 1 MB, piece      | 1735          | 6979, 2031, 1884      |
| 4 MB, piece      | 1611          | 4339, 3999, 3765      |
| 8 MB, piece      | 2238          | over 8000, 7776, 3399 |
| 1 MB, whole      | 2459          | 2774, 2750, 1133      |
| 4 MB, whole      | 1205          | over 8000, 6437, 4564 |

The gate adds 0.1 to 0.4 seconds to a request, if it looks up everything at the same time. One after the other it was about a second in all. On this line, pieces of 1 MB sent in one go looked best.

On the owner's computer, with Chrome and a faster line, the picture is another one:

| Way              | First picture | Three jumps      |
| ---------------- | ------------- | ---------------- |
| Without the gate | 681           | 699, 691, 533    |
| 1 MB, piece      | 675           | 949, 590, 451    |
| 4 MB, piece      | 572           | 702, 658, 600    |
| 8 MB, piece      | 701           | 907, 749, 700    |
| 1 MB, whole      | 589           | 1086, 982, 1424  |
| 4 MB, whole      | 1695          | 1895, 1650, 1808 |

Here "piece" is clearly better than "whole", and as quick as without the gate. What the slow line seemed to show does not hold.

On the owner's iPhone, with Safari:

| Way              | First picture | Three jumps                |
| ---------------- | ------------- | -------------------------- |
| Without the gate | 1109          | 3596, 4449, 2087           |
| 1 MB, piece      | 1486          | 3039, 2392, 1545           |
| 4 MB, piece      | 1336          | over 8000, over 8000, 1744 |
| 8 MB, piece      | 895           | over 8000, over 8000, 4021 |
| 1 MB, whole      | 1473          | 5585, 3782, 1545           |
| 4 MB, whole      | 1340          | 7264, 5900, 3011           |

**What follows:** pieces of 1 MB, and an answer never goes beyond the piece in which it begins. That was the best way on the phone and as good as any on the computer. A jump on the phone still takes 1.5 to 3 seconds, but without the gate it was no faster, so the gate is not what holds it up.

## Logging in

- The login has to be switched on on Netlify's website, and Google and GitHub added there. A new site then let in only people invited through Netlify (`disable_signup` in `/.netlify/identity/settings`, which anybody can read).
- **`app_metadata.provider` says how an account came to be, not how somebody logged in.** An account that Netlify invited first says `email`, also after a login with Google. The gate refused it, because it takes only `google` and `github`.
- With open registration, a first login with Google arrives as `google`, with a verified address (`confirmed_at`), and the gate let it in.
- A made-up password account says `email`. It cannot make itself look like Google: `app_metadata` sent along when signing up was ignored. **`user_metadata`, with the name, was taken as sent,** so nothing may be decided by it. Before the address is confirmed, Netlify gives out no proof of login.
- **One person with two logins is one account.** After a login with Google, a login with GitHub under the same address came in as the same account, still labelled `google`. For a list of invited addresses that is right. It also shows again that the label names the first way in, not the present one.
- **A password account made in advance.** Somebody can sign up with a password and the address of another person. When that person then logged in with Google, Netlify confirmed the account and the password stopped working. So nobody takes over an account that way. But the label stayed `email`, and a gate that goes by the label locks the real person out.
- **Password accounts can be closed off.** The gate stands before Netlify's login addresses, too. It now lets through only `authorize`, `callback` and `user`, and only for reading. Signing up, logging in with a password, recovery and confirmation answered 403 on the live site, also written as `//signup`, `%73ignup` and `SIGNUP`. An earlier deployment without this rule still lets people sign up, so the first gate that ever goes online must have it.

- With that gate, the person who had been locked out got in with Google, although the label still says `email`.

**What follows:** the gate closes the addresses for passwords, and goes by the confirmed address, not by the label. Then registration at Netlify can be open, and our own list decides.

## Open

- A real answer from a model
- Whether a command can switch on the login. The documentation names only the website
- Credits: the owner's team has an older plan without credits, so they cannot be measured there
