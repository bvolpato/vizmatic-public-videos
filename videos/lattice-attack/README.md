# The Shape of a Secret

*The quantum lattice result*

By November 29, 2026, [a rumor was circulating on X][rumor] that an AI lab had cracked RSA-2048. On November 30, [Anthropic published four papers on lattices][release]. None showed a break of RSA. The papers raise a different question. How can a quantum method be faster in theory yet vastly slower on the keys we use today?

![The Shape of a Secret](poster.png)

## What changes in practice?

For someone using these standards, this finding calls for no immediate action. That is our reading of the [Cryptography Incident Review Group (CIRG) assessment][cirg]. The method offers no practical way to recover an ML-KEM shared secret or forge an ML-DSA signature on a software update.

For engineers, [CIRG recommends][cirg] continuing the transition to post-quantum cryptography. Use the highest security level the application can support. Consider a hybrid that combines different mathematical assumptions, and make it possible to replace either scheme. Delaying the transition prolongs reliance on older schemes that a quantum computer could break with far less work.

[Anthropic reports][statement] less long-term confidence in structured lattices. The same structure that makes the standards efficient gives the new quantum method a shortcut. Whether anyone can reduce its cost enough to threaten the current standards remains open.

## Scenes

1. **The RSA rumor and the lattice result.** The [November 29 discussion][rumor] documents a rumor. [Scott Aaronson][reply] pointed to lattice research that day and [linked the release on November 30][update]. These sources do not establish how the rumor started or whether there was a leak. [CIRG][cirg] says several reviewers received the results privately on November 16. [Anthropic][release] credits its research model with the findings. Two standards rely on structured lattices. [ML-KEM][kem] lets devices establish a shared secret. [ML-DSA][dsa] lets a publisher sign an update and a recipient verify its signature.
2. **Which light did we move?** Whole steps in two independent directions trace a lattice. A displaced light introduces the idea of a small error. A clock dial shows one noisy sum. In [Learning with Errors][kem], the challenge is to recover a secret from many such sums with known weights.
3. **The number that changes sign.** In both standards, multiplying a polynomial by $X$ shifts its coefficients. The one that wraps around changes sign because $X^{256}=-1$ in the polynomial ring. A four-place example shows how one row determines an entire block. See [FIPS 203, §4.3][kem] and [FIPS 204, §2][dsa].
4. **Bigger rings or more rings?** For certain module-lattice problems over power-of-two cyclotomic rings, [Paper 1][p1] reports a quantum cost bound of $n^{O(\log n)}$ as the degree $n$ grows at fixed rank. This omits polynomial factors in the input length. The result includes some forms of Ring-LWE and Module-LWE. See [CIRG, footnotes 1 and 3][cirg] and Paper 1, §12.5, for the scope. In [ML-KEM, Table 2][kem], one vector contains two, three or four polynomials, each with 256 coefficient positions. [ML-DSA, Table 1][dsa] also keeps $n=256$ while its polynomial matrix grows from 4×4 to 6×5 to 8×7.
5. **A clock for every atom.** [CIRG, footnote 2][cirg] estimates that even $2^{1000}$ quantum operations would fall far short for this method on ML-KEM-512 and ML-DSA-44. The reviewers used AI to help estimate the cost under assumptions favorable to the attacker. Earlier methods cost far less and remain beyond practical reach. The estimate gives no lower bound on the cost of future attacks.
6. **Where confidence changed.** According to [CIRG][cirg], the team found no improvement in classical attacks on mainstream lattice systems or in quantum attacks on mainstream unstructured systems. [Paper 2, Theorem C][p2] links certain noisy sums to a worst-case lattice problem. An efficient solver for those sums would let a quantum computer find a nonzero vector within a specified factor of the shortest possible length. CIRG sees this result, [Paper 3][p3] and [Paper 4][p4] as evidence in favor of unstructured designs.
7. **What should you do?** Two intertwined strands illustrate how a hybrid can protect a shared secret if one component fails. [RFC 9794, §5][hybrid] explains why this protection depends on the components, how they are combined and what an adversary can do. [CIRG][cirg] calls for standards based on a wider range of designs.

## How to read the pictures

The [model](model.ts) uses invented coordinates, weights and errors. The nearest-light puzzle introduces the idea of a small displacement. On the dial, $4×2+3×1=11$. Adding 2 moves the hand to 1 on a 12-place clock. At the end, the weights and the result are public. The two secret numbers and the error are hidden.

In the four-place example, the row `[3, 1, 4, 2]` shifts to `[−2, 3, 1, 4]`. The square shows the transpose of the multiplication matrix for one polynomial. Successive rows are the coefficients after successive multiplications by $X$. The pillars later show coefficient magnitudes in two illustrative blocks, one with this rule and one without it. Both kinds of lattices have geometric repetition.

The shapes, colors and timing are artistic choices. The growing rings illustrate which parameter changes. They show no measured cost curve or crossover. The lights, loops and hybrid strands do not simulate a quantum algorithm or implement a cryptographic protocol.

Imagine a clock for each of the [roughly $10^{80}$ atoms][atoms] in the observable universe. Each clock ticks a trillion times a second for [13.8 billion years][age]. At 31,557,600 seconds per year, the total is about $4.35×10^{109}$ ticks, a 110-digit number. $2^{1000}$ has 302 digits. The comparison illustrates scale without assuming a speed for a quantum computer.

We did not independently verify the full proofs or run the Lean checks.

## Build locally

The review cut uses Kokoro Heart (`af_heart`) at 1.06× speed. It renders at 1920 × 1080 and 60 frames per second. Run this command from the repository root to render and check `videos/lattice-attack/dist/The-Shape-of-a-Secret.mp4`.

```sh
VIZMATIC_VOICE_PROVIDER=kokoro uv run factory/build.py lattice-attack --motion --verify
```

The scenes and score follow spoken words. If the narrator changes, rebuild the timing, sound and picture together. The film uses native word timestamps for ElevenLabs takes.

[rumor]: https://scottaaronson.blog/?p=10387#comment-2045222
[reply]: https://scottaaronson.blog/?p=10387#comment-2045245
[update]: https://scottaaronson.blog/?p=10405
[release]: https://github.com/anthropics/formal-math/blob/44431b0b294e191241f480adc840c811fda1f44e/lattices/README.md
[statement]: https://x.com/AnthropicAI/status/2127538548119339339
[cirg]: https://cirg.org/statements/1/
[kem]: https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf
[dsa]: https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf
[p1]: https://github.com/anthropics/formal-math/blob/487d55985d80f85f6b749248c513ec43eae38336/lattices/papers/01-quasi-polynomial-quantum-algorithms.pdf
[p2]: https://github.com/anthropics/formal-math/blob/487d55985d80f85f6b749248c513ec43eae38336/lattices/papers/02-search-svp-to-sis-and-lwe.pdf
[p3]: https://github.com/anthropics/formal-math/blob/487d55985d80f85f6b749248c513ec43eae38336/lattices/papers/03-converse-of-the-dual-attack.pdf
[p4]: https://github.com/anthropics/formal-math/blob/487d55985d80f85f6b749248c513ec43eae38336/lattices/papers/04-pke-from-gapsvp-classical.pdf
[hybrid]: https://www.rfc-editor.org/rfc/rfc9794.html#section-5
[atoms]: https://math.ucr.edu/home/baez/games/games_14.html
[age]: https://science.nasa.gov/exoplanets/what-is-the-universe/
