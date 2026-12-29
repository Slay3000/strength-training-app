import React, { useState, useMemo } from 'react'
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    BarElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js'

import { WorkoutDay, WorkoutWeek } from '../../models/workoutModels'
import { computeRecoveryScores } from '../../utils/recoveryScore'
import { weeklyBarOptions, sectionBarOptions } from '../../utils/chartOptions'
import {
    toLocalYMD,
    getWorkoutYMD,
    parseLocalDate,
    getMondayOfWeek,
} from '../../utils/dateUtils'

import RecoveryScoreSection from './RecoveryScoreSection'
import ACWRSection from './ACWRSection'
import OverallSummarySection from './OverallSummarySection'
import ExerciseChartCard from './ExerciseChartCard'
import ConsistencyHeatmap from './ConsistencyHeatmap'
import MilestonesSection from './MilestonesSection'
import './WorkoutSummary.css'

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
)

export default function WorkoutSummary({ workouts, weeklyGoal = 3 }) {
    const [openSections, setOpenSections] = useState({})
    const [exerciseMetrics, setExerciseMetrics] = useState({})

    const toggleSection = (key) =>
        setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))

    const summaryData = useMemo(() => {
        if (!workouts?.length) return null

        const today = new Date()
        const weekStartDate = getMondayOfWeek(today)
        const prevWeekStartDate = new Date(weekStartDate)
        prevWeekStartDate.setDate(weekStartDate.getDate() - 7)
        prevWeekStartDate.setHours(0, 0, 0, 0)

        const groupedByDate = workouts.reduce((acc, w) => {
            const date = getWorkoutYMD(w)
            if (!date) return acc
            if (!acc[date]) acc[date] = []
            acc[date].push(w)
            return acc
        }, {})

        const allDays = Object.entries(groupedByDate).map(
            ([date, items]) => new WorkoutDay(date, items),
        )

        const weekStartStr = toLocalYMD(weekStartDate)
        const prevWeekStartStr = toLocalYMD(prevWeekStartDate)

        const thisWeekDays = allDays.filter((d) => d.date >= weekStartStr)
        const lastWeekDays = allDays.filter(
            (d) => d.date >= prevWeekStartStr && d.date < weekStartStr,
        )

        const currentWeek = new WorkoutWeek(
            weekStartDate,
            thisWeekDays.flatMap((d) => d.workouts),
        )
        const previousWeek = new WorkoutWeek(
            prevWeekStartDate,
            lastWeekDays.flatMap((d) => d.workouts),
        )
        const weekComparison = currentWeek.compareTo(previousWeek)

        const allWeekStartDates = [
            ...new Set(
                workouts
                    .map((w) => {
                        const ymd = getWorkoutYMD(w)
                        if (!ymd) return null
                        return toLocalYMD(getMondayOfWeek(ymd))
                    })
                    .filter(Boolean),
            ),
        ].sort()

        const sectionLabels = Object.keys(weekComparison).filter(
            (k) => k !== 'overall',
        )

        let bestOverallWeekLoad = 0
        const bestSectionLoads = {}
        for (const ws of allWeekStartDates) {
            const wsStart = parseLocalDate(ws)
            const wsEnd = new Date(wsStart)
            wsEnd.setDate(wsStart.getDate() + 7)
            const wsEndStr = toLocalYMD(wsEnd)

            const weekWorkouts = allDays.filter(
                (d) => d.date >= ws && d.date < wsEndStr,
            )
            const week = new WorkoutWeek(
                wsStart,
                weekWorkouts.flatMap((d) => d.workouts),
            )
            bestOverallWeekLoad = Math.max(
                bestOverallWeekLoad,
                week.avgLoadPerDay,
            )
            for (const sectionName of sectionLabels) {
                bestSectionLoads[sectionName] = Math.max(
                    bestSectionLoads[sectionName] || 0,
                    week.getSection(sectionName).totalWeight,
                )
            }
        }

        const recoveryStats = computeRecoveryScores(
            allDays,
            thisWeekDays,
            currentWeek,
            previousWeek,
            sectionLabels,
            bestSectionLoads,
            bestOverallWeekLoad,
        )

        const maxAvgLoad = Math.max(
            previousWeek.avgLoadPerDay,
            currentWeek.avgLoadPerDay,
            bestOverallWeekLoad,
        )
        const weeklyAvgSuggestedMax =
            maxAvgLoad > 0 ? Math.ceil(maxAvgLoad * 1.15) : undefined

        const maxSectionVal = Math.max(
            0,
            ...sectionLabels.map((t) =>
                Math.max(
                    weekComparison[t]?.previousLoad || 0,
                    weekComparison[t]?.currentLoad || 0,
                    bestSectionLoads[t] || 0,
                ),
            ),
        )
        const sectionSuggestedMax =
            maxSectionVal > 0 ? Math.ceil(maxSectionVal * 1.15) : undefined

        const weeklyAvgBarData = {
            labels: ['Previous Week', 'Current Week', 'Best Week'],
            datasets: [
                {
                    label: 'Weekly Avg Load (kg/day)',
                    data: [
                        previousWeek.avgLoadPerDay.toFixed(0),
                        currentWeek.avgLoadPerDay.toFixed(0),
                        bestOverallWeekLoad.toFixed(0),
                    ],
                    backgroundColor: [
                        'rgba(255,99,132,0.5)',
                        'rgba(75,192,192,0.6)',
                        'rgba(75,22,192,0.6)',
                    ],
                },
            ],
        }

        const sectionComparisonBarData = {
            labels: sectionLabels,
            datasets: [
                {
                    label: 'Previous Week',
                    data: sectionLabels.map(
                        (t) => weekComparison[t]?.previousLoad || 0,
                    ),
                    backgroundColor: 'rgba(255,99,132,0.6)',
                },
                {
                    label: 'Current Week',
                    data: sectionLabels.map(
                        (t) => weekComparison[t]?.currentLoad || 0,
                    ),
                    backgroundColor: 'rgba(75,192,192,0.6)',
                },
                {
                    label: 'Best Week',
                    data: sectionLabels.map((t) => bestSectionLoads[t] || 0),
                    backgroundColor: 'rgba(255,206,86,0.6)',
                },
            ],
        }

        const allExercisesWeek = new WorkoutWeek(weekStartDate, workouts)

        return {
            today,
            weekStartDate,
            currentWeek,
            previousWeek,
            weekComparison,
            bestOverallWeekLoad,
            recoveryStats,
            weeklyAvgBarData,
            weeklyAvgSuggestedMax,
            sectionComparisonBarData,
            sectionSuggestedMax,
            allExercisesWeek,
        }
    }, [workouts])

    if (!summaryData) {
        return <div className="summary-container">No workouts yet.</div>
    }

    const {
        today,
        weekStartDate,
        currentWeek,
        previousWeek,
        weekComparison,
        bestOverallWeekLoad,
        recoveryStats,
        weeklyAvgBarData,
        weeklyAvgSuggestedMax,
        sectionComparisonBarData,
        sectionSuggestedMax,
        allExercisesWeek,
    } = summaryData

    return (
        <div className="summary-container">
            <MilestonesSection workouts={workouts} />

            <ConsistencyHeatmap
                workouts={workouts}
                weeklyGoal={weeklyGoal}
            />

            <RecoveryScoreSection
                recoveryStats={recoveryStats}
                openSections={openSections}
                toggleSection={toggleSection}
            />

            <ACWRSection
                workouts={workouts}
                openSections={openSections}
                toggleSection={toggleSection}
            />

            <OverallSummarySection
                currentWeek={currentWeek}
                previousWeek={previousWeek}
                weekComparison={weekComparison}
                bestOverallWeekLoad={bestOverallWeekLoad}
                weeklyAvgBarData={weeklyAvgBarData}
                weeklyAvgBarOptions={weeklyBarOptions(
                    'Weekly Average Comparison',
                    weeklyAvgSuggestedMax,
                )}
                sectionComparisonBarData={sectionComparisonBarData}
                sectionBarOpts={sectionBarOptions(sectionSuggestedMax)}
                weekStartDate={weekStartDate}
                today={today}
                toYMD={toLocalYMD}
                isOpen={openSections.total}
                onToggle={() => toggleSection('total')}
            />

            {/* Per-section breakdowns */}
            {Object.entries(weekComparison)
                .filter(([k]) => k !== 'overall')
                .map(([sectionName, sectionStats]) => {
                    const key = `section-${sectionName}`
                    return (
                        <div key={key} className="summary-section">
                            <h3
                                className="collapsible-header"
                                onClick={() => toggleSection(key)}
                            >
                                <span>
                                    {sectionName}{' '}
                                    <span
                                        className={
                                            sectionStats.toGoVsLastWeek < 0
                                                ? 'positive'
                                                : sectionStats.toGoVsLastWeek > 0
                                                  ? 'negative'
                                                  : 'neutral'
                                        }
                                    >
                                        ({sectionStats.toGoVsLastWeek > 0 ? '+' : ''}
                                        {sectionStats.toGoVsLastWeek} kg vs last week)
                                    </span>
                                </span>
                                <span className="collapsible-header-toggle">
                                    {openSections[key] ? '-' : '+'}
                                </span>
                            </h3>

                            {openSections[key] && (
                                <>
                                    <p>
                                        Previous Total:{' '}
                                        {sectionStats.previousLoad.toLocaleString()}{' '}
                                        kg
                                        <br />
                                        Current Total:{' '}
                                        {sectionStats.currentLoad.toLocaleString()}{' '}
                                        kg
                                        <br />
                                        Weekly Avg:{' '}
                                        {sectionStats.avgWeeklyLoad.toLocaleString()}{' '}
                                        kg/day
                                    </p>

                                    <div className="exercise-breakdown">
                                        {Object.entries(
                                            allExercisesWeek.getSection(
                                                sectionName,
                                            )?.exercises || {},
                                        ).map(([exName, exSets]) => (
                                            <ExerciseChartCard
                                                key={exName}
                                                exName={exName}
                                                exSets={exSets}
                                                sectionName={sectionName}
                                                workouts={workouts}
                                                toYMD={toLocalYMD}
                                                exerciseMetric={
                                                    exerciseMetrics[exName]
                                                }
                                                onMetricChange={(
                                                    name,
                                                    metric,
                                                ) =>
                                                    setExerciseMetrics(
                                                        (prev) => ({
                                                            ...prev,
                                                            [name]: metric,
                                                        }),
                                                    )
                                                }
                                            />
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )
                })}
        </div>
    )
}
