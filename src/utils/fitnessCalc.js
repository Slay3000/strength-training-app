// Pure fitness calculation utilities

/**
 * Calculates the Wilks2 (2020 revised) score for relative strength comparison.
 * @param {number} bodyweightKg - lifter's bodyweight in kg
 * @param {number} liftedKg - weight lifted in kg (best single-set weight)
 * @param {boolean} isMale - true for male coefficients, false for female
 * @returns {number} Wilks score rounded to 1 decimal, or 0 if inputs are invalid
 */
export function calculateWilks(bodyweightKg, liftedKg, isMale = true) {
    const bw = Number(bodyweightKg) || 0
    const lifted = Number(liftedKg) || 0
    if (bw <= 0 || lifted <= 0) return 0

    const coeff = isMale
        ? { a: -216.0475144, b: 16.2606339, c: -0.002388645, d: -0.00113732, e: 7.01863e-6, f: -1.291e-8 }
        : { a: 594.31747775582, b: -27.23842536447, c: 0.82112226871, d: -0.00930733913, e: 4.731582e-5, f: -9.054e-8 }

    const { a, b, c, d, e, f } = coeff
    const denom = a + b * bw + c * bw ** 2 + d * bw ** 3 + e * bw ** 4 + f * bw ** 5
    if (!denom || denom <= 0) return 0

    return Math.round((lifted / denom) * 500 * 10) / 10
}

/**
 * Estimates 1-Rep Max using the Brzycki formula.
 * @param {number} weight - weight lifted in kg
 * @param {number} reps - number of reps performed
 * @returns {number} estimated 1RM in kg
 */
export function calculate1RM(weight, reps) {
    const w = Number(weight) || 0
    const r = Number(reps) || 0
    if (w <= 0 || r <= 0) return 0
    if (r === 1) return w
    return Math.round(w * (1 + r / 30))
}

/**
 * Returns the minimum reps (1..30) at `weight` needed to strictly beat `target1RM`.
 * Returns null if inputs are invalid or >30 reps would be required.
 */
export function getMinRepsFor1RM(weight, target1RM) {
    const w = Number(weight) || 0
    const target = Number(target1RM) || 0
    if (w <= 0 || target <= 0) return null
    if (w > target) return 1

    for (let r = 2; r <= 30; r++) {
        if (calculate1RM(w, r) > target) return r
    }
    return null
}

const STRENGTH_TIERS = [
    { rank: 'Beginner', minRatio: 0 },
    { rank: 'Novice', minRatio: 0.5 },
    { rank: 'Intermediate', minRatio: 0.85 },
    { rank: 'Advanced', minRatio: 1.25 },
    { rank: 'Elite', minRatio: 1.75 },
]

/**
 * Computes relative strength tier from lifted weight and bodyweight.
 */
export function getStrengthTier(bodyweightKg, liftedKg) {
    const bw = Number(bodyweightKg) || 0
    const lifted = Number(liftedKg) || 0
    if (bw <= 0 || lifted <= 0) return null

    const ratio = Math.round((lifted / bw) * 100) / 100

    let currentIdx = 0
    for (let i = STRENGTH_TIERS.length - 1; i >= 0; i--) {
        if (ratio >= STRENGTH_TIERS[i].minRatio) {
            currentIdx = i
            break
        }
    }

    const current = STRENGTH_TIERS[currentIdx]
    const next = STRENGTH_TIERS[currentIdx + 1] || null

    if (!next) {
        return {
            rank: current.rank,
            ratio,
            nextRank: null,
            nextRatio: null,
            kgToNext: 0,
            progressPct: 100,
        }
    }

    const nextTargetKg = next.minRatio * bw
    const kgToNext = Math.max(0.5, Math.ceil((nextTargetKg - lifted) * 2) / 2)
    const span = next.minRatio - current.minRatio
    const progressPct =
        span > 0
            ? Math.min(
                  100,
                  Math.max(0, Math.round(((ratio - current.minRatio) / span) * 100)),
              )
            : 0

    return {
        rank: current.rank,
        ratio,
        nextRank: next.rank,
        nextRatio: next.minRatio,
        kgToNext,
        progressPct,
    }
}

