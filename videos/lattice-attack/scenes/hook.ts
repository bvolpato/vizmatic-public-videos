import { circle, group, type SceneFunction } from 'vizmatic/stage'
import { C, beat, during, gleam, lerp, math, note, rise, samples, say, shot, threads, when } from '../kit'
import { current, iris } from '../iris'

export const hook: SceneFunction = (_s, c) => {
    const discovery = beat(c, 1), surprise = beat(c, 2), shortcut = when(c, 'quantum shortcut')
    const pair = when(c, 'Two standards'), kem = when(c, 'Two devices')
    const shared = when(c, 'shared'), dsa = when(c, 'With'), check = when(c, 'check')
    const answer = when(c, 'No', 4)

    shot(c, t => {
        const dolly = rise(t, -0.71, 2.27)
        const pan = rise(t, discovery - 0.28, 1.65)
        const push = during(t, surprise, shortcut, 1.3)
        const split = rise(t, pair, 1.32)
        const x = lerp(lerp(428 * dolly, -427, pan) * (1 - push), -482, split)
        const r = lerp(937 - 476 * dolly + 307 * push, 250, split)
        const center = iris(t, r, 0.51 + 0.31 * Math.cos(t * 0.6), -0.52 + 0.15 * t, 1, C.violet)
        const pulses = [0, 1, 2].map(i => {
            const u = rise(t, 1.25 + i * 0.77, 3.85)
            return circle(290 + 368 * u, { stroke: C.noise, width: 2.8 })
                .at(x, -50).opacity(0.41 * Math.sin(Math.PI * u) ** 2)
        })
        return [...pulses, ...(push > 0.02 ? [group(current(t, -1, C.ice), current(t, 1, C.quantum)).opacity(push)] : []),
            center.at(x, -50)]
    }, -3, pair + 1.32)
    const rumor = [note('Unverified rumor', 37, C.noise).at(-530, -177), say('RSA-2048?', 112).at(-530, -46)]
    const sunday = note('On X  ·  Nov 29, 2026', 31).at(-530, 94)
    c.show('cracked', rumor, { lead: 0 })
    c.show('November', sunday, { beat: 0 })
    c.hide(1, [...rumor, sunday], { lead: 0.65 })
    const monday = note('Anthropic  ·  Nov 30, 2026', 33, C.ice).at(487, -179)
    const papers = say('Four lattice papers', 73).at(487, -56)
    const rsa = math('No RSA break shown', 47, C.ice).at(487, 79)
    c.show('Anthropic', monday, { lead: 0 })
    c.show('four papers', papers)
    c.show('None', rsa)
    c.hide(2, [monday, papers, rsa])
    const finding = [say('A quantum shortcut', 74, C.quantum).at(484, -89),
        math('in structured lattices', 50).at(484, 38)]
    c.show('quantum shortcut', finding, { lead: 0 })
    c.hide('Two standards', finding, { lead: 0.53 })

    shot(c, t => {
        const split = rise(t, pair, 1.32)
        const confirm = rise(t, check, 0.8)
        const sig = rise(t, dsa, 1.15)
        const closing = rise(t, beat(c, 4), 0.84)
        const x = 482, y = -50
        const left = iris(t, 250, 0.51 + 0.31 * Math.cos(t * 0.6), -0.52 + 0.15 * t, 1, C.violet)
        const right = iris(t, 250 + 16 * sig * (1 - closing), 0.64 - 0.46 * sig + 0.11 * Math.sin(t), -0.1 * t,
            rise(t, shared, 0.37) * (1 - sig))
        const link = during(t, kem, dsa, 0.5)
        const cursor = rise(t, kem, shared - kem)
        const path = (u: number, strand: number): [number, number] =>
            [-230 + 460 * u, y + Math.sin(Math.PI * u) * Math.sin(u * 7 + t * 3 + strand) * 19]
        return [
            ...(t > pair + 1.32 ? [left.at(-x, y).opacity(1 - 0.72 * sig * (1 - closing))] : []),
            right.at(x, y).opacity(split),
            ...(link > 0.02 ? [group(threads([0, 1, 3, 4].map(i => samples(55, u => path(u, i))), C.cyan),
                gleam(13, C.ice).at(path(cursor, 0))).opacity(link)] : []),
            ...(confirm > 0.02 ? [threads([[[-41, -1], [-13, 25], [46, -36]]], C.ice, 10)
                .at(x, y).glow(12, C.cyan).set('trimTo', confirm)] : []),
            ...[-1, 1].map(side => {
                const u = rise(t, answer, 1.96)
                return circle(212 + 88 * u, { stroke: C.ice, width: 4 })
                    .at(side * x, y).opacity(0.63 * Math.sin(Math.PI * u))
            }),
        ]
    }, pair)
    const kemName = say('ML-KEM', 74).at(-482, 277)
    const secret = note('Shared secret', 32, C.gold).at(-482, 358)
    const dsaName = say('ML-DSA', 74).at(482, 277)
    const signed = note('Signature verified', 32, C.ice).at(482, 359)
    c.show('Two devices', kemName)
    c.show('shared', secret)
    c.show('With', dsaName)
    c.show('signature', signed, { beat: 3 })
    c.show('No', say('No practical break.', 65, C.ice).at(0, -416), { beat: 4, lead: 0 })
}
