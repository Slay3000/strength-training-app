import { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
    calculate1RM,
    calculateWilks,
    getStrengthTier,
} from '../../utils/fitnessCalc'
import { getWorkoutYMD } from '../../utils/dateUtils'
import { exerciseLineOptions } from '../../utils/chartOptions'

// Collapsible box showing PR stats and 1RM progress graph for a single exercise
export default function PRStatsBox({
    exercisePR,
    setPR,
    todayLoad,
    progress,
    remaining,
    totalReps,
    bestSet,
    exerciseName,
    exerciseId,
    workouts = [],
    bodyweight,
}) {
    // Build daily estimated 1RM history for this exercise
    const { sortedDates, chartValues, chartLabel, chartData } = useMemo(() => {
        const dailyE1RM = {}
        if (exerciseId && workouts.length > 0) {
            workouts
                .filter((w) => w.exercise_id === exerciseId)
                .forEach((w) => {
                    const ymd = getWorkoutYMD(w)
                    if (ymd) {
                        const e1rm = calculate1RM(w.weight, w.reps)
                        dailyE1RM[ymd] = Math.max(dailyE1RM[ymd] || 0, e1rm)
                    }
                })
        }

        const dates = Object.keys(dailyE1RM).sort()
        const values = dates.map((d) => dailyE1RM[d])
        const label = `${exerciseName || 'Exercise'} Est. 1RM (PR Over Time)`

        return {
            sortedDates: dates,
            chartValues: values,
            chartLabel: label,
            chartData: {
                labels: dates,
                datasets: [
                    {
                        label,
                        borderColor: '#e31a1c',
                        backgroundColor: 'rgba(227, 26, 28, 0.18)',
                        data: values,
                        fill: true,
                        tension: 0.3,
                        pointRadius: dates.length > 15 ? 2 : 4,
                        pointBackgroundColor: '#e31a1c',
                    },
                ],
            },
        }
    }, [exerciseId, workouts, exerciseName])

    const wilksScore = bodyweight && setPR ? calculateWilks(bodyweight, setPR) : null
    const strengthTier =
        bodyweight && setPR ? getStrengthTier(bodyweight, setPR) : null

    return (
        <div className="pr-box">
            <div className="stats-block">
                <strong>Exercise PR:</strong> {exercisePR.toLocaleString()} kg
            </div>
            <div className="stats-block">
                <strong>Set PR:</strong> {setPR.toLocaleString()} kg
            </div>
            <div className="stats-block">
                <strong>Today Load:</strong> {todayLoad.toLocaleString()} kg
            </div>
            <div
                className={`stats-block ${
                    progress > 100
                        ? 'progress-new-pr'
                        : progress >= 90
                          ? 'progress-excellent'
                          : progress >= 70
                            ? 'progress-good'
                            : ''
                }`}
            >
                <strong>Progress:</strong> {progress.toFixed(1)} %
            </div>
            <div
                className={`stats-block ${
                    remaining <= 0
                        ? 'remaining-hit-pr'
                        : remaining <= exercisePR * 0.2
                          ? 'remaining-close'
                          : ''
                }`}
            >
                <strong>To PR:</strong> {remaining.toLocaleString()} kg
            </div>
            <div className="stats-block">
                <strong>Total Reps:</strong> {totalReps}
            </div>
            <div className="stats-block">
                <strong>Best Set:</strong> {bestSet} kg·rep
            </div>

            <div className="stats-block">
                {wilksScore !== null ? (
                    <>
                        <strong>Wilks Score:</strong> {wilksScore.toFixed(1)}
                    </>
                ) : (
                    <span style={{ color: 'var(--muted, #888)', fontStyle: 'italic' }}>
                        Set bodyweight in Preferences for Wilks score
                    </span>
                )}
            </div>

            {strengthTier && (
                <div className="strength-tier-block">
                    <div className="strength-tier-header">
                        <span className="strength-tier-title">
                            <strong>Rank:</strong>{' '}
                            <span className="strength-rank-pill">
                                {strengthTier.rank}
                            </span>
                            <span className="strength-bw-ratio">
                                {strengthTier.ratio}× BW
                            </span>
                        </span>
                        <span className="strength-tier-next">
                            {strengthTier.nextRank
                                ? `+${strengthTier.kgToNext} kg to ${strengthTier.nextRank} (${strengthTier.nextRatio}×)`
                                : 'Top tier achieved'}
                        </span>
                    </div>
                    <div className="strength-tier-track">
                        <div
                            className="strength-tier-fill"
                            style={{ width: `${strengthTier.progressPct}%` }}
                        />
                    </div>
                </div>
            )}

            {/* 1PR / Est. 1RM Graph */}
            {sortedDates.length > 0 && (
                <div
                    className="exercise-chart"
                    style={{
                        width: '100%',
                        marginTop: '12px',
                        borderTop: '1px dashed var(--border)',
                        paddingTop: '10px',
                    }}
                >
                    <Line
                        data={chartData}
                        options={exerciseLineOptions(
                            chartLabel,
                            chartValues,
                            'Est. 1RM (kg)',
                        )}
                    />
                </div>
            )}
        </div>
    )
}

