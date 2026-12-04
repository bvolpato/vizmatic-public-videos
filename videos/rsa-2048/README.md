# RSA-2048: What Breaks, What Survives, and What to Do Now

![RSA-2048: What Breaks, What Survives, and What to Do Now](poster.png)

**Goal:** In November 2026, a rumor said that a frontier AI lab had cracked 2048-bit RSA. This film compares the rumor with the public record of November 30, 2026. It shows how the lock works, what a real break would hit first, what a factoring break would not touch, and what to do now.

- **Watch online:** https://bvolpato.github.io/vizmatic-public-videos/rsa-2048/
- **Category:** Cryptography
- **Format:** 1920x1080 @ 60 fps (3:44)

## Scenes

1. **The Rumor: Has RSA-2048 Been Cracked?** (`scenes/hook.ts`): a flight along the 617 real digits of RSA-2048, the rumor, its lattice side, and the proof that nobody has shown
2. **How the Lock Works: One Way In, One Secret Out** (`scenes/lock.ts`): 1,219 dots that the cube scrambles and the power 763 brings back
3. **How It Could Break: Squares, GPUs, or Qubits** (`scenes/factor.ts`): a congruence of squares, the factors of RSA-896, and the cost of 2,048 bits
4. **What Would Break: Identity First** (`scenes/breaks.ts`): the 113 root keys of the web, forged signatures, and old recorded secrets
5. **What Survives: Banking, Bitcoin, and AES** (`scenes/survives.ts`): the algorithms that do not rest on factoring, a bank, and an elliptic curve
6. **What to Do Now** (`scenes/act.ts`): steps for most people, steps for operators, and a lock with a core that changes
7. **Two Numbers** (`scenes/finale.ts`)

## Build & Check

```sh
uv run factory/build.py rsa-2048 --check-only
uv run factory/build.py rsa-2048
```

## What the film computes

`math.ts` has the numbers, and `film.ts` stops the build when one of them is wrong.

- RSA-2048 has 617 digits, 2,048 bits, and the digit sum 2738 of the original list.
- The two published primes multiply to RSA-896.
- The small lock is textbook RSA with `n = 23 x 53 = 1219`, `e = 3` and `d = 763`. Each dot is one message. The film moves the dot of message `m` to the place of `m^3 mod 1219`, and the power 763 brings each dot back.
- `35^2 - 1219 = 6`, `37^2 - 1219 = 150`, `6 x 150 = 30^2`, and `gcd(35 x 37 - 30, 1219) = 23`.
- The height of the mountain is the base-10 logarithm of `L_N[1/3, (64/9)^(1/3)]`, the cost of the general number field sieve without its `o(1)` term. From 30 GPU-years for RSA-896, it gives about `1.05 x 10^12` GPU-years for 2,048 bits. The RSA-260 report gives `1.23 x 10^12` by its own extrapolation. Both numbers are estimates.
- The curve is `y^2 = x^3 + 7` over the real numbers, with the chord rule. Bitcoin uses the same equation over a finite field.

## Sources

The state of each source is the state on November 30, 2026.

| Fact | Source |
| --- | --- |
| The rumor that a frontier AI lab cracked 2048-bit RSA. It names no method. | [Franz Bruckhoff on X](https://x.com/franzbruckhoff/status/2126472666718613584) and the [survey of the public evidence](https://dev.to/jamilxt/did-an-ai-lab-crack-rsa-2048-what-the-public-evidence-shows-and-which-advice-still-holds-2g89) |
| "There are rumors that AI has found one. I can't find any real evidence for this, though. If the AI companies wanted to demonstrate that they had a fast factoring algorithm without giving away any details about it, they could do it pretty easily." | Peter Shor on X, November 29, 2026 |
| No public factors, paper or code | [Survey of the public evidence](https://dev.to/jamilxt/did-an-ai-lab-crack-rsa-2048-what-the-public-evidence-shows-and-which-advice-still-holds-2g89), [RSA numbers](https://en.wikipedia.org/wiki/RSA_numbers), and the [Cryptography Incident Review Group](https://cirg.org/), whose statement was not published yet |
| A coming result that "will not lead to imminent danger for any currently deployed cryptosystems", and worse rumors about which he has no "specific, actionable information" | [Scott Aaronson, November 27, 2026](https://scottaaronson.blog/?p=10387) |
| The lattice side of the rumor. A reader listed "Subexponential + galactic time algorithm for lattice problems" first. The answer was "Your #1 is closest to the information that I have", with "not an immediate danger to deployed systems". | [Scott Aaronson, comment 95, November 29, 2026](https://scottaaronson.blog/?p=10387) |
| RSA-896: factors, 10 days, up to 2,048 GPUs, about 30 GPU-years, and no effect on RSA-2048 | [Stephen A. Weis](https://saweis.net/posts/rsa-896.html) |
| Extrapolation of the same method to RSA-2048 | [Cognition, Factoring RSA-260](https://cognition.com/blog/factoring-rsa-260) |
| A quantum computer with less than a million noisy qubits could factor RSA-2048 in less than a week | [Craig Gidney, 2025](https://arxiv.org/abs/2505.15917) |
| 113 trusted roots: 54 RSA-4096, 20 RSA-2048, 39 elliptic curve | Counted from the Mozilla list in [certifi 2026.11.20](https://pypi.org/project/certifi/2026.11.20/) |
| TLS 1.3 has no RSA key transport | [RFC 8446](https://www.rfc-editor.org/rfc/rfc8446) |
| RSA-2048 in Secure Boot | [Microsoft guidance](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/windows-secure-boot-key-creation-and-management-guidance) |
| EMV chips: symmetric keys for online approvals, RSA for offline checks | [EMVCo on quantum computing](https://www.emvco.com/knowledge-hub/quantum-computing-and-emv-chip-whats-the-threat/) and [EMVCo on elliptic curves](https://www.emvco.com/knowledge-hub/emv-chip-specifications-to-support-elliptic-curve-cryptography/) |
| Bitcoin signatures on secp256k1 | [BIP-340](https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki) |
| Over 34% of all bitcoin have revealed a public key on-chain, March 1, 2026 | [BIP-361 (draft)](https://github.com/bitcoin/bips/blob/master/bip-0361.mediawiki) |
| RSA and elliptic curves: deprecated after 2030, disallowed after 2035. Federal high value assets and high impact systems: December 31, 2030 for key establishment, and December 31, 2031 for signatures | [NIST IR 8547, October 2026](https://csrc.nist.gov/pubs/ir/8547/final) |
| Hybrid key exchange in OpenSSH | [OpenSSH release notes](https://www.openssh.com/releasenotes.html) |

## Limits and inventions

- `space.ts` is the camera of the film: digits, lamps, crates and rings are points in space. The vault, the coins, the phone and the padlock are `solid3d` meshes with a light and materials.
- The short gold arrow in the lattice is a drawing of a short vector. The lattice has no data of ML-KEM.
- The far side of the mountain, past 2,048 bits, is a drawing. The rough sides of the mountain are a drawing too. Only the height of the crest has data.
- The camera, the hall and its racks are drawings. The hall has 2,048 lamps, one for each GPU of the report.
- The film is about a break of factoring. A large quantum computer, or a break of elliptic curves or lattices, would change what survives. The film says so on screen.
- Password managers are not in the list of what survives. [1Password](https://agilebits.github.io/security-design/1Password_Security_Design.pdf) and [Bitwarden](https://bitwarden.com/help/bitwarden-security-white-paper/) wrap some vault, sharing or recovery keys with RSA.
- A break of factoring is not the only way to fail. Badly generated keys, such as the [ROCA](https://en.wikipedia.org/wiki/ROCA_vulnerability) keys, were weak without a new algorithm. A forgery of one signature is not known to need a factorization.
- A method that breaks RSA-2048 may also reach the 54 roots with RSA-4096. That depends on how the method scales.
- "Almost any website" leaves room for name constraints, distrust dates and Certificate Transparency. Most browsers accept a certificate only when it is in public logs, so a forgery would be visible there.
- A bank also uses RSA in places that the film does not draw, such as offline chip checks and links between companies.
- `bank.example`, the ledger, the envelopes, the packages and the message on the phone are drawings. They do not show real data.
- The voice says "nobody has published". It does not say that no break exists.
