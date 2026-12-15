/**
 * Local date formatting and parsing helpers.
 * Avoids UTC off-by-one day bugs caused by `.toISOString().slice(0, 10)`.
 */

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/

/**
 * Formats a Date, ISO timestamp, or YYYY-MM-DD string into a local YYYY-MM-DD string.
 * Plain YYYY-MM-DD strings are returned as-is without UTC shifting.
 */
export function toLocalYMD(input = new Date()) {
    if (!input) return ''
    if (typeof input === 'string') {
        const trimmed = input.trim()
        if (YMD_REGEX.test(trimmed)) return trimmed
    }

    const d = input instanceof Date ? input : new Date(input)
    if (Number.isNaN(d.getTime())) return ''

    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

/**
 * Parses a YYYY-MM-DD string (or Date/timestamp) into a Date at local midnight.
 */
export function parseLocalDate(input) {
    if (!input) return null
    if (typeof input === 'string' && YMD_REGEX.test(input.trim())) {
        const [y, m, d] = input.trim().split('-').map(Number)
        return new Date(y, m - 1, d, 0, 0, 0, 0)
    }
    const d = input instanceof Date ? new Date(input) : new Date(input)
    if (Number.isNaN(d.getTime())) return null
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)
}

/**
 * Returns the local YYYY-MM-DD date string for a workout entry.
 */
export function getWorkoutYMD(workout) {
    if (!workout) return ''
    return workout.ymd || toLocalYMD(workout.created_at)
}

/**
 * Returns a Date set to local midnight of Monday for the given date's week.
 */
export function getMondayOfWeek(date = new Date()) {
    const d = parseLocalDate(date) || new Date()
    const dayOfWeek = d.getDay()
    const diffToMonday = (dayOfWeek + 6) % 7
    const monday = new Date(d)
    monday.setDate(d.getDate() - diffToMonday)
    monday.setHours(0, 0, 0, 0)
    return monday
}

/**
 * Returns whole calendar days elapsed from `fromDate` to `toDate` in local time.
 */
export function diffLocalDays(fromDate, toDate = new Date()) {
    const from = parseLocalDate(fromDate)
    const to = parseLocalDate(toDate)
    if (!from || !to) return Infinity
    return Math.max(0, Math.round((to - from) / (1000 * 60 * 60 * 24)))
}
