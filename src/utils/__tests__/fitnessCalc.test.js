import {
    calculate1RM,
    calculateWilks,
    getMinRepsFor1RM,
    getStrengthTier,
} from '../fitnessCalc'

describe('calculateWilks', () => {
    test('returns 0 for non-positive bodyweight or lifted weight', () => {
        expect(calculateWilks(0, 100)).toBe(0)
        expect(calculateWilks(80, 0)).toBe(0)
        expect(calculateWilks(-80, 100)).toBe(0)
        expect(calculateWilks(80, -100)).toBe(0)
        expect(calculateWilks(null, undefined)).toBe(0)
    })

    test('computes Wilks2 score for male lifter', () => {
        expect(calculateWilks(80, 150, true)).toBe(102.4)
    })

    test('computes Wilks2 score for female lifter', () => {
        expect(calculateWilks(60, 100, false)).toBe(111.5)
    })

    test('handles numeric strings', () => {
        expect(calculateWilks('80', '150')).toBe(102.4)
    })
})

describe('calculate1RM', () => {
    test('returns 0 for non-positive weight or reps', () => {
        expect(calculate1RM(0, 10)).toBe(0)
        expect(calculate1RM(100, 0)).toBe(0)
        expect(calculate1RM(-50, 5)).toBe(0)
        expect(calculate1RM(100, -2)).toBe(0)
        expect(calculate1RM(null, undefined)).toBe(0)
    })

    test('returns exact weight for 1 rep', () => {
        expect(calculate1RM(100, 1)).toBe(100)
        expect(calculate1RM(75.5, 1)).toBe(75.5)
    })

    test('computes estimated 1RM using Brzycki formula: weight * (1 + reps/30)', () => {
        // 100 * (1 + 10/30) = 133.33... -> Math.round -> 133
        expect(calculate1RM(100, 10)).toBe(133)
        // 60 * (1 + 5/30) = 60 * 1.1666... = 70
        expect(calculate1RM(60, 5)).toBe(70)
    })

    test('handles numeric strings gracefully', () => {
        expect(calculate1RM('100', '10')).toBe(133)
        expect(calculate1RM('80', '1')).toBe(80)
    })
})

describe('getMinRepsFor1RM', () => {
    test('returns minimum reps needed to beat target 1RM', () => {
        expect(getMinRepsFor1RM(100, 120)).toBe(7) // 100*(1+7/30)=123 > 120
        expect(getMinRepsFor1RM(130, 120)).toBe(1)
        expect(getMinRepsFor1RM(0, 120)).toBeNull()
    })
})

describe('getStrengthTier', () => {
    test('computes rank, next rank, and kg needed', () => {
        expect(getStrengthTier(0, 100)).toBeNull()

        const tier = getStrengthTier(80, 80) // 1.0x BW -> Intermediate (0.85..1.25)
        expect(tier.rank).toBe('Intermediate')
        expect(tier.ratio).toBe(1)
        expect(tier.nextRank).toBe('Advanced')
        expect(tier.kgToNext).toBe(20) // 1.25*80 = 100 -> +20 kg

        const elite = getStrengthTier(80, 160) // 2.0x BW -> Elite
        expect(elite.rank).toBe('Elite')
        expect(elite.nextRank).toBeNull()
        expect(elite.progressPct).toBe(100)
    })
})

