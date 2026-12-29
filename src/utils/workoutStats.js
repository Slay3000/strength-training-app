// Workout stats computation utilities
import { WorkoutDay, WorkoutWeek, WorkoutMonth } from '../models/workoutModels'
import { calculate1RM } from './fitnessCalc'
import {
    toLocalYMD,
    getWorkoutYMD,
    parseLocalDate,
    getMondayOfWeek,
} from './dateUtils'

/**
 * Computes per-section volume gaps between current week and 4-week rolling average.
 *
 * @param {Array} allWorkouts - full workouts array
 * @returns {Array} [{ section, currentLoad, avgLoad, gap, percentOfAvg }] sorted by gap desc
 */
export function computeSectionGaps(allWorkouts = []) {
    if (!Array.isArray(allWorkouts) || allWorkouts.length === 0) return []

    const totalWeight = (sets) =>
        sets.reduce((sum, s) => sum + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0)

    const currentWeekStart = getMondayOfWeek(new Date())

    // Build 4 prior weekly buckets (Mon–Sun), excluding the current week
    const weeks = []
    for (let i = 1; i <= 4; i++) {
        const start = new Date(currentWeekStart)
        start.setDate(currentWeekStart.getDate() - i * 7)
        const end = new Date(start)
        end.setDate(start.getDate() + 7)
        weeks.push({ start, end })
    }

    // Current week volume per section
    const currentBySect = {}
    allWorkouts
        .filter((w) => {
            const d = parseLocalDate(getWorkoutYMD(w))
            return d && d >= currentWeekStart
        })
        .forEach((w) => {
            const section = w.exercises?.type ?? 'Unknown'
            currentBySect[section] = currentBySect[section] || []
            currentBySect[section].push(w)
        })

    const currentLoad = {}
    Object.entries(currentBySect).forEach(([s, sets]) => {
        currentLoad[s] = totalWeight(sets)
    })

    // Rolling 4-week averages per section
    const historicBySectByWeek = {} // section -> array of weekly totals (one per week)
    weeks.forEach(({ start, end }) => {
        const weekWorkouts = allWorkouts.filter((w) => {
            const d = parseLocalDate(getWorkoutYMD(w))
            return d && d >= start && d < end
        })
        const sectTotals = {}
        weekWorkouts.forEach((w) => {
            const section = w.exercises?.type ?? 'Unknown'
            sectTotals[section] = (sectTotals[section] || 0) +
                (Number(w.weight) || 0) * (Number(w.reps) || 0)
        })
        Object.entries(sectTotals).forEach(([s, vol]) => {
            historicBySectByWeek[s] = historicBySectByWeek[s] || []
            historicBySectByWeek[s].push(vol)
        })
    })

    // Check if there is any historical data at all
    const totalHistoricWeeks = Object.values(historicBySectByWeek)
    if (totalHistoricWeeks.every((arr) => arr.length === 0)) return []

    const allSections = new Set([
        ...Object.keys(currentLoad),
        ...Object.keys(historicBySectByWeek),
    ])

    const results = []
    allSections.forEach((section) => {
        const histWeeks = historicBySectByWeek[section] || []
        if (histWeeks.length === 0) return // No historical data for this section — skip
        const avgLoad = histWeeks.reduce((s, v) => s + v, 0) / 4 // average over 4 weeks (0 for absent weeks)
        const curr = currentLoad[section] || 0
        const gap = Math.max(0, avgLoad - curr)
        const percentOfAvg = avgLoad > 0 ? Math.round((curr / avgLoad) * 100) : 100
        results.push({ section, currentLoad: Math.round(curr), avgLoad: Math.round(avgLoad), gap: Math.round(gap), percentOfAvg })
    })

    // Sort by percentage of execution ascending (lowest completion first), then by gap descending
    return results.sort((a, b) => {
        if (a.percentOfAvg !== b.percentOfAvg) {
            return a.percentOfAvg - b.percentOfAvg
        }
        return b.gap - a.gap
    })
}

/**
 * Returns the last N sessions' total volumes (weight × reps) for a given exercise,
 * in ascending date order. Each "session" is a unique training day.
 *
 * @param {Array} workouts - full workouts array
 * @param {string|number} exerciseId - the exercise to filter by
 * @param {number} n - number of sessions to return (default 7)
 * @returns {number[]} array of volume numbers, oldest first
 */
export function getExerciseVolumeTrend(workouts, exerciseId, n = 7) {
    if (!workouts || !exerciseId) return []

    const exWorkouts = workouts.filter((w) => w.exercise_id === exerciseId)
    if (!exWorkouts.length) return []

    // Aggregate volume per training day
    const dailyVolume = {}
    exWorkouts.forEach((w) => {
        const ymd = getWorkoutYMD(w) || 'today'
        dailyVolume[ymd] = (dailyVolume[ymd] || 0) + (w.weight || 0) * (w.reps || 0)
    })

    // Sort days ascending, take last N
    const sortedDays = Object.keys(dailyVolume).sort()
    const lastN = sortedDays.slice(-n)
    return lastN.map((d) => dailyVolume[d])
}



export function computePrevStatsBySectionAndExercise(allWorkouts = []) {
    if (!Array.isArray(allWorkouts) || allWorkouts.length === 0) {
        return { sections: {}, exercises: {}, weeklyAverages: {}, overall: {} }
    }

    const todayStr = toLocalYMD(new Date())

    const byDate = allWorkouts.reduce((acc, w) => {
        const date = getWorkoutYMD(w)
        if (!date) return acc
        acc[date] = acc[date] || []
        acc[date].push(w)
        return acc
    }, {})

    const sortedDates = Object.keys(byDate).sort()
    const prevDates = sortedDates.filter((d) => d < todayStr)
    const currWorkouts = byDate[todayStr] || []
    const prevWorkouts = prevDates.flatMap((d) => byDate[d] || [])

    const currDay = new WorkoutDay(todayStr, currWorkouts)
    const prevDay = new WorkoutDay(prevDates.at(-1) || todayStr, prevWorkouts)
    const dailyComparison = prevDay.compareTo(currDay)

    const today = new Date()
    const monday = getMondayOfWeek(today)

    const oneWeekAgo = new Date(monday)
    oneWeekAgo.setDate(monday.getDate() - 7)

    const thisWeekWorkouts = allWorkouts.filter((w) => {
        const d = parseLocalDate(getWorkoutYMD(w))
        return d && d >= monday
    })
    const lastWeekWorkouts = allWorkouts.filter((w) => {
        const d = parseLocalDate(getWorkoutYMD(w))
        return d && d >= oneWeekAgo && d < monday
    })

    const thisWeek = new WorkoutWeek(monday, thisWeekWorkouts)
    const lastWeek = new WorkoutWeek(oneWeekAgo, lastWeekWorkouts)
    const weekComparison = thisWeek.compareTo(lastWeek)

    const thisMonth = new WorkoutMonth(
        new Date(today.getFullYear(), today.getMonth(), 1),
        allWorkouts,
    )
    const lastMonth = new WorkoutMonth(
        new Date(today.getFullYear(), today.getMonth() - 1, 1),
        allWorkouts,
    )
    const monthComparison = thisMonth.compareTo(lastMonth)

    const prevStats = {
        sections: {},
        exercises: {},
        weeklyAverages: weekComparison,
        monthlyAverages: monthComparison,
        overall: {
            prevTotalWeight: dailyComparison.overall.prevTotalWeight,
            currentTotalWeight: dailyComparison.overall.currentTotalWeight,
            loadToGo: dailyComparison.overall.loadToGo,
        },
    }

    for (const [section, data] of Object.entries(dailyComparison.sections)) {
        prevStats.sections[section] = {
            prevTotalWeight: 0,
            currentTotalWeight: 0,
            loadToGo: data.loadToGo,
            exercises: {},
        }

        for (const [name, ex] of Object.entries(data.exercises)) {
            prevStats.sections[section].exercises[name] = {
                prevTotalWeight: ex.prevTotalWeight,
                currentTotalWeight: ex.currentTotalWeight,
                loadToGo: ex.loadToGo,
            }
            prevStats.exercises[name] = ex

            prevStats.sections[section].prevTotalWeight += ex.prevTotalWeight
            prevStats.sections[section].currentTotalWeight +=
                ex.currentTotalWeight
        }
    }

    return prevStats
}

export function computeWeeklySectionAverages(allWorkouts = []) {
    if (!Array.isArray(allWorkouts) || allWorkouts.length === 0) {
        return { overall: {}, sections: {} }
    }

    const totalWeight = (sets) =>
        sets.reduce(
            (sum, s) => sum + (Number(s.weight) || 0) * (Number(s.reps) || 0),
            0,
        )

    const currentWeekStart = getMondayOfWeek(new Date())

    const previousWeekStart = new Date(currentWeekStart)
    previousWeekStart.setDate(currentWeekStart.getDate() - 7)
    const previousWeekEnd = new Date(currentWeekStart)
    previousWeekEnd.setMilliseconds(-1)

    const workoutsByDate = allWorkouts.reduce((acc, w) => {
        const date = getWorkoutYMD(w)
        if (!date) return acc
        acc[date] = acc[date] || []
        acc[date].push(w)
        return acc
    }, {})

    const currentWeekDates = Object.keys(workoutsByDate).filter((d) => {
        const parsed = parseLocalDate(d)
        return parsed && parsed >= currentWeekStart
    })
    const previousWeekDates = Object.keys(workoutsByDate).filter((d) => {
        const parsed = parseLocalDate(d)
        return parsed && parsed >= previousWeekStart && parsed <= previousWeekEnd
    })

    const sectionTotals = {}
    const sectionDays = {}

    currentWeekDates.forEach((date) => {
        const byType = {}
        workoutsByDate[date].forEach((w) => {
            const type = w.exercises?.type ?? 'Unknown'
            byType[type] = byType[type] || []
            byType[type].push(w)
        })

        Object.entries(byType).forEach(([type, sets]) => {
            const dayTotal = totalWeight(sets)
            sectionTotals[type] = (sectionTotals[type] || 0) + dayTotal
            sectionDays[type] = (sectionDays[type] || 0) + 1
        })
    })

    const prevSectionTotals = {}
    const prevSectionDays = {}

    previousWeekDates.forEach((date) => {
        const byType = {}
        workoutsByDate[date].forEach((w) => {
            const type = w.exercises?.type ?? 'Unknown'
            byType[type] = byType[type] || []
            byType[type].push(w)
        })

        Object.entries(byType).forEach(([type, sets]) => {
            const dayTotal = totalWeight(sets)
            prevSectionTotals[type] = (prevSectionTotals[type] || 0) + dayTotal
            prevSectionDays[type] = (prevSectionDays[type] || 0) + 1
        })
    })

    const allSections = new Set([
        ...Object.keys(sectionTotals),
        ...Object.keys(prevSectionTotals),
    ])

    const sections = {}
    let currWeekSum = 0
    let prevWeekSum = 0

    allSections.forEach((type) => {
        const currAvg =
            sectionDays[type] && sectionTotals[type]
                ? sectionTotals[type] / sectionDays[type]
                : 0
        const prevAvg =
            prevSectionDays[type] && prevSectionTotals[type]
                ? prevSectionTotals[type] / prevSectionDays[type]
                : 0

        sections[type] = {
            currentWeekAvg: Math.round(currAvg),
            previousWeekAvg: Math.round(prevAvg),
            loadToGo: Math.round(prevAvg - currAvg),
        }

        currWeekSum += currAvg
        prevWeekSum += prevAvg
    })

    return {
        overall: {
            currentWeekAvg: Math.round(currWeekSum),
            previousWeekAvg: Math.round(prevWeekSum),
            loadToGo: Math.round(prevWeekSum - currWeekSum),
        },
        sections,
    }
}

/**
 * Computes historical stats (last set, max set, load delta vs previous) for an exercise.
 */
export function getExerciseHistoryStats(workouts, exerciseId) {
    if (!workouts || !exerciseId) {
        return { last: null, max: null, delta: null, bestWeight: 0, bestE1RM: 0 }
    }

    const exWorkouts = workouts.filter((w) => w.exercise_id === exerciseId)
    if (!exWorkouts.length) {
        return { last: null, max: null, delta: null, bestWeight: 0, bestE1RM: 0 }
    }

    const sorted = [...exWorkouts].sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
    )

    const last = sorted[0]
    const max = exWorkouts.reduce((m, w) => {
        const load = (w.weight || 0) * (w.reps || 0)
        const currentMax = (m.weight || 0) * (m.reps || 0)
        return load > currentMax ? w : m
    }, sorted[0])

    const delta =
        sorted.length > 1
            ? (last.weight || 0) * (last.reps || 0) -
              (sorted[1].weight || 0) * (sorted[1].reps || 0)
            : null

    let bestWeight = 0
    let bestE1RM = 0
    exWorkouts.forEach((w) => {
        const weight = Number(w.weight) || 0
        const reps = Number(w.reps) || 0
        if (weight > bestWeight) bestWeight = weight
        const e1rm = calculate1RM(weight, reps)
        if (e1rm > bestE1RM) bestE1RM = e1rm
    })

    return { last, max, delta, bestWeight, bestE1RM }
}

/**
 * Returns total volume & set count for the most recent session of `exerciseId`
 * strictly before `currentDateStr` (YYYY-MM-DD).
 */
export function getLastSessionStats(workouts = [], exerciseId, currentDateStr) {
    if (!workouts?.length || !exerciseId || !currentDateStr) return null

    const priorByDate = {}
    workouts.forEach((w) => {
        if (w.exercise_id !== exerciseId) return
        const ymd = getWorkoutYMD(w)
        if (!ymd || ymd >= currentDateStr) return
        if (!priorByDate[ymd]) priorByDate[ymd] = { totalVolume: 0, setsCount: 0 }
        priorByDate[ymd].totalVolume +=
            (Number(w.weight) || 0) * (Number(w.reps) || 0)
        priorByDate[ymd].setsCount += 1
    })

    const dates = Object.keys(priorByDate).sort()
    if (!dates.length) return null
    const latestDate = dates[dates.length - 1]
    return {
        date: latestDate,
        totalVolume: Math.round(priorByDate[latestDate].totalVolume),
        setsCount: priorByDate[latestDate].setsCount,
    }
}

const TONNAGE_MILESTONES = [
    10000, 25000, 50000, 100000, 150000, 200000, 300000, 500000, 1000000,
]

/**
 * Computes lifetime tonnage milestones, recent PRs, and 30-day 1RM gains.
 */
export function computeMilestonesAndPRs(workouts = [], daysWindow = 30) {
    if (!Array.isArray(workouts) || workouts.length === 0) {
        return {
            totalVolume: 0,
            totalSets: 0,
            nextMilestone: TONNAGE_MILESTONES[0],
            kgToNextMilestone: TONNAGE_MILESTONES[0],
            milestoneProgressPct: 0,
            recentPRs: [],
            top30DayGains: [],
        }
    }

    let totalVolume = 0
    workouts.forEach((w) => {
        totalVolume += (Number(w.weight) || 0) * (Number(w.reps) || 0)
    })
    totalVolume = Math.round(totalVolume)

    let nextMilestone = TONNAGE_MILESTONES.find((m) => m > totalVolume)
    if (!nextMilestone) {
        nextMilestone = Math.ceil((totalVolume + 1) / 500000) * 500000
    }
    const prevMilestoneIdx =
        TONNAGE_MILESTONES.findIndex((m) => m === nextMilestone) - 1
    const prevMilestone =
        prevMilestoneIdx >= 0 ? TONNAGE_MILESTONES[prevMilestoneIdx] : 0
    const span = nextMilestone - prevMilestone
    const milestoneProgressPct =
        span > 0
            ? Math.min(
                  100,
                  Math.max(0, Math.round(((totalVolume - prevMilestone) / span) * 100)),
              )
            : 100

    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysWindow)
    const cutoffYMD = toLocalYMD(cutoffDate)

    const chronological = [...workouts].sort(
        (a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0),
    )

    const runningMax = {} // exerciseId -> { weight, e1rm, seenCount, preWindowE1RM, windowE1RM, name }
    const recentPRs = []

    chronological.forEach((w) => {
        const id = w.exercise_id
        if (!id) return
        const name = w.exercises?.name || 'Exercise'
        const weight = Number(w.weight) || 0
        const reps = Number(w.reps) || 0
        const e1rm = calculate1RM(weight, reps)
        const ymd = getWorkoutYMD(w)
        const inWindow = ymd && ymd >= cutoffYMD

        if (!runningMax[id]) {
            runningMax[id] = {
                name,
                weight,
                e1rm,
                seenCount: 1,
                preWindowE1RM: inWindow ? 0 : e1rm,
                windowE1RM: inWindow ? e1rm : 0,
            }
            return
        }

        const tracker = runningMax[id]
        tracker.seenCount += 1

        if (!inWindow) {
            if (e1rm > tracker.preWindowE1RM) tracker.preWindowE1RM = e1rm
        } else {
            if (e1rm > tracker.windowE1RM) tracker.windowE1RM = e1rm
        }

        if (weight > tracker.weight) {
            const delta = Math.round((weight - tracker.weight) * 10) / 10
            tracker.weight = weight
            if (inWindow) {
                recentPRs.push({
                    id: w.id,
                    exerciseName: name,
                    type: 'Weight PR',
                    value: `${weight} kg`,
                    delta: `+${delta} kg`,
                    date: ymd,
                })
            }
        } else if (e1rm > tracker.e1rm) {
            const delta = Math.round((e1rm - tracker.e1rm) * 10) / 10
            if (inWindow) {
                recentPRs.push({
                    id: w.id,
                    exerciseName: name,
                    type: '1RM PR',
                    value: `${e1rm} kg e1RM`,
                    delta: `+${delta} kg`,
                    date: ymd,
                })
            }
        }

        if (e1rm > tracker.e1rm) {
            tracker.e1rm = e1rm
        }
    })

    const top30DayGains = Object.values(runningMax)
        .filter((t) => t.preWindowE1RM > 0 && t.windowE1RM > t.preWindowE1RM)
        .map((t) => ({
            exerciseName: t.name,
            previousE1RM: t.preWindowE1RM,
            currentE1RM: t.windowE1RM,
            gain: t.windowE1RM - t.preWindowE1RM,
        }))
        .sort((a, b) => b.gain - a.gain)
        .slice(0, 3)

    return {
        totalVolume,
        totalSets: workouts.length,
        nextMilestone,
        kgToNextMilestone: Math.max(0, nextMilestone - totalVolume),
        milestoneProgressPct,
        recentPRs: recentPRs.reverse().slice(0, 5),
        top30DayGains,
    }
}

/**
 * Determines which sets in today's workout achieved a new personal record compared to prior workouts.
 * Returns an object with Set of weightPRSetIds and e1RMPRSetIds.
 *
 * Rules:
 * 1. Must strictly beat prior workouts (> priorMax).
 * 2. If no prior workouts exist, no set is a PR (it's the initial baseline).
 * 3. At most ONE set per workout gets the Weight PR (the highest weight, tie-broken by highest reps).
 * 4. At most ONE set per workout gets the 1RM PR (the highest estimated 1RM).
 */
export function getPRSetIds(todaySets = [], priorWorkouts = []) {
    if (!todaySets?.length || !priorWorkouts?.length) {
        return { weightPRSetIds: new Set(), e1RMPRSetIds: new Set() }
    }

    const priorMaxWeight = Math.max(
        ...priorWorkouts.map((w) => w.weight || 0),
        0,
    )
    const priorMaxE1RM = Math.max(
        ...priorWorkouts.map((w) => calculate1RM(w.weight || 0, w.reps || 0)),
        0,
    )

    // Find the single best set for weight today that strictly beats priorMaxWeight
    let bestWeightSet = null
    todaySets.forEach((s) => {
        const weight = Number(s.weight) || 0
        const reps = Number(s.reps) || 0
        if (weight > priorMaxWeight) {
            if (
                !bestWeightSet ||
                weight > bestWeightSet.weight ||
                (weight === bestWeightSet.weight && reps > bestWeightSet.reps)
            ) {
                bestWeightSet = { id: s.id, weight, reps }
            }
        }
    })

    // Find the single best set for e1RM today that strictly beats priorMaxE1RM
    let bestE1RMSet = null
    todaySets.forEach((s) => {
        const e1rm = calculate1RM(s.weight, s.reps)
        if (e1rm > priorMaxE1RM) {
            if (!bestE1RMSet || e1rm > bestE1RMSet.e1rm) {
                bestE1RMSet = { id: s.id, e1rm }
            }
        }
    })

    const weightPRSetIds = new Set(bestWeightSet ? [bestWeightSet.id] : [])
    const e1RMPRSetIds = new Set(bestE1RMSet ? [bestE1RMSet.id] : [])

    return { weightPRSetIds, e1RMPRSetIds }
}


