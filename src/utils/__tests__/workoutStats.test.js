import {
    getExerciseHistoryStats,
    computeWeeklySectionAverages,
    computePrevStatsBySectionAndExercise,
    getPRSetIds,
    getExerciseVolumeTrend,
    computeSectionGaps,
    getLastSessionStats,
    computeMilestonesAndPRs,
} from '../workoutStats'

describe('getExerciseHistoryStats', () => {
    test('returns empty stats fields when workouts is empty or exerciseId is missing', () => {
        const emptyResult = {
            last: null,
            max: null,
            delta: null,
            bestWeight: 0,
            bestE1RM: 0,
        }
        expect(getExerciseHistoryStats([], 'ex-1')).toEqual(emptyResult)
        expect(getExerciseHistoryStats(null, 'ex-1')).toEqual(emptyResult)
        expect(getExerciseHistoryStats([{ exercise_id: 'ex-1' }], null)).toEqual(
            emptyResult,
        )
    })

    test('finds most recent set (last), max load set (max), and delta vs previous set', () => {
        const workouts = [
            {
                id: 1,
                exercise_id: 'bench-press',
                weight: 80,
                reps: 10, // load 800
                created_at: '2026-10-10T10:00:00Z',
            },
            {
                id: 2,
                exercise_id: 'bench-press',
                weight: 100,
                reps: 10, // load 1000 -> max!
                created_at: '2026-10-15T10:00:00Z',
            },
            {
                id: 3,
                exercise_id: 'bench-press',
                weight: 90,
                reps: 10, // load 900 -> last!
                created_at: '2026-10-20T10:00:00Z',
            },
            {
                id: 4,
                exercise_id: 'squat', // different exercise
                weight: 140,
                reps: 5,
                created_at: '2026-10-21T10:00:00Z',
            },
        ]

        const stats = getExerciseHistoryStats(workouts, 'bench-press')

        expect(stats.last.id).toBe(3) // 2026-10-20
        expect(stats.max.id).toBe(2) // 1000 load
        // delta: last load (900) - second to last load (1000) = -100
        expect(stats.delta).toBe(-100)
    })

    test('delta is null when there is only one entry for the exercise', () => {
        const workouts = [
            {
                id: 1,
                exercise_id: 'deadlift',
                weight: 150,
                reps: 5,
                created_at: '2026-10-20T10:00:00Z',
            },
        ]
        const stats = getExerciseHistoryStats(workouts, 'deadlift')
        expect(stats.last.id).toBe(1)
        expect(stats.max.id).toBe(1)
        expect(stats.delta).toBeNull()
    })
})

describe('computeWeeklySectionAverages', () => {
    test('returns empty structures when allWorkouts is empty', () => {
        expect(computeWeeklySectionAverages([])).toEqual({
            overall: {},
            sections: {},
        })
        expect(computeWeeklySectionAverages(null)).toEqual({
            overall: {},
            sections: {},
        })
    })
})

describe('computePrevStatsBySectionAndExercise', () => {
    test('returns empty structures for empty input', () => {
        expect(computePrevStatsBySectionAndExercise([])).toEqual({
            sections: {},
            exercises: {},
            weeklyAverages: {},
            overall: {},
        })
    })
})

describe('getPRSetIds (badge bug prevention)', () => {
    const todaySets = [
        { id: 1, reps: 11, weight: 20 },
        { id: 2, reps: 15, weight: 20 }, // best set
        { id: 3, reps: 11, weight: 20 },
        { id: 4, reps: 14, weight: 20 },
    ]

    test('no sets receive PR badge if previous max weight was already 20 kg', () => {
        const priorWorkouts = [{ id: 99, weight: 20, reps: 10 }]
        const { weightPRSetIds, e1RMPRSetIds } = getPRSetIds(todaySets, priorWorkouts)

        expect(weightPRSetIds.size).toBe(0)
        // Set 2 e1RM is 20 * (1 + 15/30) = 30; prior e1RM is 20 * (1 + 10/30) = 26.6
        // Set 2 gets e1RM PR because reps beat prior, but none get weight PR
        expect(weightPRSetIds.has(1)).toBe(false)
        expect(weightPRSetIds.has(2)).toBe(false)
        expect(weightPRSetIds.has(3)).toBe(false)
        expect(weightPRSetIds.has(4)).toBe(false)
    })

    test('only the single best set receives Weight PR when exceeding previous max', () => {
        const priorWorkouts = [{ id: 99, weight: 15, reps: 10 }]
        const { weightPRSetIds } = getPRSetIds(todaySets, priorWorkouts)

        // Only Set 2 (15 reps @ 20 kg) gets Weight PR! Sets 1, 3, 4 must NOT have it
        expect(weightPRSetIds.size).toBe(1)
        expect(weightPRSetIds.has(2)).toBe(true)
        expect(weightPRSetIds.has(1)).toBe(false)
        expect(weightPRSetIds.has(3)).toBe(false)
        expect(weightPRSetIds.has(4)).toBe(false)
    })

    test('no sets receive PR badge on the first workout for an exercise (initial baseline)', () => {
        const { weightPRSetIds, e1RMPRSetIds } = getPRSetIds(todaySets, [])
        expect(weightPRSetIds.size).toBe(0)
        expect(e1RMPRSetIds.size).toBe(0)
    })
})

describe('getExerciseVolumeTrend', () => {
    test('returns empty array when workouts is empty or invalid', () => {
        expect(getExerciseVolumeTrend([], 'ex-1')).toEqual([])
        expect(getExerciseVolumeTrend(null, 'ex-1')).toEqual([])
        expect(getExerciseVolumeTrend([{ exercise_id: 'ex-1' }], null)).toEqual([])
    })

    test('aggregates volume per day and returns last N sessions', () => {
        const workouts = [
            { exercise_id: 'ex-1', ymd: '2026-11-01', weight: 50, reps: 10 },
            { exercise_id: 'ex-1', ymd: '2026-11-01', weight: 50, reps: 10 }, // 1000 total on 11-01
            { exercise_id: 'ex-1', ymd: '2026-11-03', weight: 60, reps: 10 }, // 600 total on 11-03
            { exercise_id: 'ex-2', ymd: '2026-11-04', weight: 100, reps: 5 }, // diff exercise
            { exercise_id: 'ex-1', ymd: '2026-11-05', weight: 70, reps: 10 }, // 700 total on 11-05
        ]

        const trend = getExerciseVolumeTrend(workouts, 'ex-1', 2)
        expect(trend).toEqual([600, 700])

        const fullTrend = getExerciseVolumeTrend(workouts, 'ex-1', 7)
        expect(fullTrend).toEqual([1000, 600, 700])
    })
})

describe('computeSectionGaps', () => {
    test('returns empty array when workouts is empty', () => {
        expect(computeSectionGaps([])).toEqual([])
        expect(computeSectionGaps(null)).toEqual([])
    })

    test('computes gaps comparing current week to rolling 4-week history', () => {
        const now = new Date()
        const dayOfWeek = now.getDay()
        const diffToMonday = (dayOfWeek + 6) % 7
        const monday = new Date(now)
        monday.setDate(now.getDate() - diffToMonday)
        monday.setHours(12, 0, 0, 0)

        const twoWeeksAgo = new Date(monday)
        twoWeeksAgo.setDate(monday.getDate() - 14)

        const workouts = [
            // Historical week
            {
                created_at: twoWeeksAgo.toISOString(),
                exercises: { type: 'Back' },
                weight: 100,
                reps: 40, // 4000 volume -> average over 4 weeks = 1000
            },
            // Current week (lagging)
            {
                created_at: monday.toISOString(),
                exercises: { type: 'Back' },
                weight: 100,
                reps: 2, // 200 volume
            },
        ]

        const gaps = computeSectionGaps(workouts)
        expect(gaps.length).toBeGreaterThan(0)
        const backGap = gaps.find((g) => g.section === 'Back')
        expect(backGap).toBeDefined()
        expect(backGap.avgLoad).toBe(1000)
        expect(backGap.currentLoad).toBe(200)
        expect(backGap.gap).toBe(800)
        expect(backGap.percentOfAvg).toBe(20)
    })

    test('sorts sections by percentage of execution ascending (lowest completion first)', () => {
        const now = new Date()
        const dayOfWeek = now.getDay()
        const diffToMonday = (dayOfWeek + 6) % 7
        const monday = new Date(now)
        monday.setDate(now.getDate() - diffToMonday)
        monday.setHours(12, 0, 0, 0)

        const twoWeeksAgo = new Date(monday)
        twoWeeksAgo.setDate(monday.getDate() - 14)

        const workouts = [
            // History: Chest avg = 1000, Legs avg = 1000
            {
                created_at: twoWeeksAgo.toISOString(),
                exercises: { type: 'Chest' },
                weight: 100,
                reps: 40,
            },
            {
                created_at: twoWeeksAgo.toISOString(),
                exercises: { type: 'Legs' },
                weight: 100,
                reps: 40,
            },
            // Current week: Chest at 50% (500kg), Legs at 10% (100kg)
            {
                created_at: monday.toISOString(),
                exercises: { type: 'Chest' },
                weight: 100,
                reps: 5,
            },
            {
                created_at: monday.toISOString(),
                exercises: { type: 'Legs' },
                weight: 100,
                reps: 1,
            },
        ]

        const gaps = computeSectionGaps(workouts)
        expect(gaps[0].section).toBe('Legs') // 10% comes first
        expect(gaps[1].section).toBe('Chest') // 50% comes second
    })
})

describe('getLastSessionStats and computeMilestonesAndPRs', () => {
    test('getLastSessionStats returns most recent prior session volume', () => {
        const workouts = [
            { exercise_id: 'ex-1', ymd: '2026-10-10', weight: 80, reps: 10 },
            { exercise_id: 'ex-1', ymd: '2026-10-15', weight: 90, reps: 10 }, // 900
            { exercise_id: 'ex-1', ymd: '2026-10-15', weight: 90, reps: 5 },  // +450 = 1350
            { exercise_id: 'ex-1', ymd: '2026-10-20', weight: 100, reps: 5 }, // today
        ]

        const lastSession = getLastSessionStats(workouts, 'ex-1', '2026-10-20')
        expect(lastSession).toEqual({
            date: '2026-10-15',
            totalVolume: 1350,
            setsCount: 2,
        })
    })

    test('computeMilestonesAndPRs calculates lifetime tonnage, recent PRs, and 30-day gains', () => {
        const now = new Date()
        const oldDate = new Date(now)
        oldDate.setDate(now.getDate() - 40)
        const recentDate = new Date(now)
        recentDate.setDate(now.getDate() - 2)

        const workouts = [
            {
                id: 1,
                exercise_id: 'ex-1',
                created_at: oldDate.toISOString(),
                exercises: { name: 'Bench Press' },
                weight: 80,
                reps: 10, // e1RM 107
            },
            {
                id: 2,
                exercise_id: 'ex-1',
                created_at: recentDate.toISOString(),
                exercises: { name: 'Bench Press' },
                weight: 90,
                reps: 10, // e1RM 120 (+10 weight PR, +13 e1RM)
            },
        ]

        const result = computeMilestonesAndPRs(workouts, 30)
        expect(result.totalVolume).toBe(1700)
        expect(result.totalSets).toBe(2)
        expect(result.nextMilestone).toBe(10000)
        expect(result.recentPRs).toHaveLength(1)
        expect(result.recentPRs[0].exerciseName).toBe('Bench Press')
        expect(result.recentPRs[0].type).toBe('Weight PR')
        expect(result.top30DayGains[0].gain).toBe(13)
    })
})



