import {
    toLocalYMD,
    parseLocalDate,
    getWorkoutYMD,
    getMondayOfWeek,
    diffLocalDays,
} from '../dateUtils'

describe('dateUtils', () => {
    test('toLocalYMD preserves plain YYYY-MM-DD strings without UTC shifting', () => {
        expect(toLocalYMD('2026-10-23')).toBe('2026-10-23')
        expect(toLocalYMD(' 2026-01-05 ')).toBe('2026-01-05')
        expect(toLocalYMD('')).toBe('')
        expect(toLocalYMD(null)).toBe('')
        expect(toLocalYMD('invalid-date')).toBe('')
    })

    test('toLocalYMD formats local Date objects accurately', () => {
        const localDate = new Date(2026, 11, 15, 23, 55, 0) // Dec 15, 2026 23:55 local
        expect(toLocalYMD(localDate)).toBe('2026-12-15')
    })

    test('parseLocalDate returns local midnight Date', () => {
        const parsed = parseLocalDate('2026-12-15')
        expect(parsed.getFullYear()).toBe(2026)
        expect(parsed.getMonth()).toBe(11)
        expect(parsed.getDate()).toBe(15)
        expect(parsed.getHours()).toBe(0)
        expect(parseLocalDate('')).toBeNull()
    })

    test('getWorkoutYMD prefers explicit ymd and falls back to local created_at', () => {
        expect(getWorkoutYMD({ ymd: '2026-10-20', created_at: '2026-10-21T01:00:00Z' })).toBe('2026-10-20')
        const localEvening = new Date(2026, 9, 20, 23, 30, 0).toISOString()
        expect(getWorkoutYMD({ created_at: localEvening })).toBe('2026-10-20')
        expect(getWorkoutYMD(null)).toBe('')
    })

    test('getMondayOfWeek finds Monday at local midnight', () => {
        const wednesday = new Date(2026, 11, 16, 15, 30, 0) // Wed Dec 16, 2026
        const monday = getMondayOfWeek(wednesday)
        expect(toLocalYMD(monday)).toBe('2026-12-14')
        expect(monday.getDay()).toBe(1)
        expect(monday.getHours()).toBe(0)

        const sunday = new Date(2026, 11, 20, 10, 0, 0) // Sun Dec 20, 2026
        expect(toLocalYMD(getMondayOfWeek(sunday))).toBe('2026-12-14')
    })

    test('diffLocalDays computes calendar day difference in local time', () => {
        const today = new Date(2026, 11, 15, 20, 0, 0)
        expect(diffLocalDays('2026-12-15', today)).toBe(0)
        expect(diffLocalDays('2026-12-14', today)).toBe(1)
        expect(diffLocalDays('2026-12-01', today)).toBe(14)
        expect(diffLocalDays(null, today)).toBe(Infinity)
    })
})
