import { useMemo, useState, useEffect, useRef } from 'react'
import {
    getPRSetIds,
    getExerciseVolumeTrend,
    getLastSessionStats,
} from '../../utils/workoutStats'
import { getWorkoutYMD, toLocalYMD } from '../../utils/dateUtils'
import PRStatsBox from './PRStatsBox'
import { Line } from 'react-chartjs-2'

function computePRStats(workouts, exerciseId, todaySets) {
    if (!exerciseId) {
        return {
            setPR: 0,
            exercisePR: 0,
            todayLoad: 0,
            progress: 0,
            remaining: 0,
        }
    }

    const all = workouts.filter((w) => w.exercise_id === exerciseId)
    const setPR = all.length ? Math.max(...all.map((w) => w.weight || 0)) : 0

    const dailyTotals = {}
    all.forEach((w) => {
        const ymd = getWorkoutYMD(w) || 'today'
        dailyTotals[ymd] =
            (dailyTotals[ymd] || 0) + (w.weight || 0) * (w.reps || 0)
    })
    const exercisePR = Object.values(dailyTotals).length
        ? Math.max(...Object.values(dailyTotals))
        : 0

    const todayLoad = todaySets.reduce(
        (sum, s) => sum + (s.weight || 0) * (s.reps || 0),
        0,
    )
    const progress =
        exercisePR > 0 ? Math.min(100, (todayLoad / exercisePR) * 100) : 0
    const remaining = exercisePR - todayLoad

    return { setPR, exercisePR, todayLoad, progress, remaining }
}

// Single exercise card: header, numbered set list, PR badges, PR toggle
export default function ExerciseCard({
    name,
    sets,
    exKey,
    workouts,
    hideDate,
    onEdit,
    onDelete,
    onQuickRepeat,
    openPR,
    setOpenPR,
    collapsed,
    onToggle,
    bodyweight,
}) {
    const [confirmDeleteId, setConfirmDeleteId] = useState(null)
    const confirmTimerRef = useRef(null)

    useEffect(() => {
        return () => {
            if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
        }
    }, [])

    const handleDeleteClick = (setId) => {
        if (confirmDeleteId === setId) {
            if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
            setConfirmDeleteId(null)
            onDelete(setId)
            return
        }
        if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
        setConfirmDeleteId(setId)
        confirmTimerRef.current = setTimeout(() => {
            setConfirmDeleteId(null)
        }, 3000)
    }
    const totalReps = sets.reduce((s, x) => s + (x.reps || 0), 0)
    const bestSet = sets.reduce(
        (m, x) => Math.max(m, (x.weight || 0) * (x.reps || 0)),
        0,
    )
    const exerciseId = sets[0]?.exercise_id
    const { setPR, exercisePR, todayLoad, progress, remaining } = useMemo(
        () => computePRStats(workouts, exerciseId, sets),
        [workouts, exerciseId, sets],
    )

    // Volume trend for sparkline (last 7 sessions)
    const volumeTrend = useMemo(
        () => getExerciseVolumeTrend(workouts, exerciseId, 7),
        [workouts, exerciseId],
    )
    const sparklineData = useMemo(
        () => ({
            labels: volumeTrend.map((_, i) => i),
            datasets: [
                {
                    data: volumeTrend,
                    borderColor: '#3b82f6',
                    borderWidth: 1.5,
                    pointRadius: 0,
                    tension: 0.3,
                    fill: false,
                },
            ],
        }),
        [volumeTrend],
    )
    const sparklineOptions = useMemo(
        () => ({
            responsive: false,
            animation: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
            },
            scales: {
                x: { display: false },
                y: { display: false },
            },
        }),
        [],
    )

    // Identify which set (if any) achieved a PR over prior workouts
    const { weightPRSetIds, e1RMPRSetIds } = useMemo(() => {
        const todaySetIds = new Set(sets.map((s) => s.id))
        const priorWorkouts = workouts.filter(
            (w) => w.exercise_id === exerciseId && !todaySetIds.has(w.id),
        )
        return getPRSetIds(sets, priorWorkouts)
    }, [sets, workouts, exerciseId])

    const lastSession = useMemo(() => {
        if (!hideDate || !exerciseId) return null
        return getLastSessionStats(workouts, exerciseId, toLocalYMD(new Date()))
    }, [hideDate, workouts, exerciseId])

    return (
        <div className="exercise-card">
            <div className="exercise-header" onClick={onToggle}>
                <span className="exercise-header-name">{name}</span>
                {volumeTrend.length >= 2 && (
                    <span className="exercise-sparkline">
                        <Line
                            data={sparklineData}
                            options={sparklineOptions}
                            width={60}
                            height={28}
                        />
                    </span>
                )}
                <span className="exercise-header-toggle">{collapsed ? '+' : '-'}</span>
            </div>

            {!collapsed && (
                <>
                    {hideDate && lastSession && (
                        <div
                            className={`session-challenge-bar${
                                todayLoad > lastSession.totalVolume
                                    ? ' is-beaten'
                                    : ''
                            }`}
                        >
                            <div className="session-challenge-top">
                                {todayLoad > lastSession.totalVolume ? (
                                    <span className="session-challenge-label">
                                        Beat last session (+
                                        {(
                                            todayLoad - lastSession.totalVolume
                                        ).toLocaleString()}{' '}
                                        kg)
                                    </span>
                                ) : (
                                    <span className="session-challenge-label">
                                        {(
                                            lastSession.totalVolume - todayLoad
                                        ).toLocaleString()}{' '}
                                        kg to beat last session (
                                        {lastSession.totalVolume.toLocaleString()}{' '}
                                        kg)
                                    </span>
                                )}
                                <span className="session-challenge-pct">
                                    {lastSession.totalVolume > 0
                                        ? `${Math.round(
                                              (todayLoad /
                                                  lastSession.totalVolume) *
                                                  100,
                                          )}%`
                                        : '100%'}
                                </span>
                            </div>
                            <div className="session-challenge-track">
                                <div
                                    className="session-challenge-fill"
                                    style={{
                                        width: `${
                                            lastSession.totalVolume > 0
                                                ? Math.min(
                                                      100,
                                                      Math.round(
                                                          (todayLoad /
                                                              lastSession.totalVolume) *
                                                              100,
                                                      ),
                                                  )
                                                : 100
                                        }%`,
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {sets.map((s, idx) => {
                        const isWeightPR = weightPRSetIds.has(s.id)
                        const isE1RMPR = e1RMPRSetIds.has(s.id)
                        // With newest set first, Set number counts down: sets.length - idx
                        const setNumber = sets.length - idx

                        return (
                            <div key={s.id} className="workout-item-card">
                                <div className="set-details-wrapper">
                                    <span className="set-number-badge">
                                        Set {setNumber}
                                    </span>
                                    <span className="set-metrics">
                                        {s.reps} reps @ {s.weight} kg
                                    </span>
                                    {isWeightPR && (
                                        <span
                                            className="set-pr-badge"
                                            title="All-time Weight PR for this exercise"
                                        >
                                            PR
                                        </span>
                                    )}
                                    {!isWeightPR && isE1RMPR && (
                                        <span
                                            className="set-pr-badge"
                                            title="All-time Estimated 1RM PR"
                                        >
                                            1RM PR
                                        </span>
                                    )}
                                </div>
                                {hideDate && (
                                    <div className="set-actions">
                                        <button
                                            type="button"
                                            onClick={() => onEdit(s)}
                                            className="edit-button"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteClick(s.id)}
                                            className={`delete-button${
                                                confirmDeleteId === s.id
                                                    ? ' confirm-delete'
                                                    : ''
                                            }`}
                                        >
                                            {confirmDeleteId === s.id
                                                ? 'Confirm?'
                                                : 'Delete'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )
                    })}

                    {hideDate && (
                        <div className="card-footer-actions">
                            <button
                                type="button"
                                className="pr-toggle-button"
                                onClick={() =>
                                    setOpenPR((prev) => ({
                                        ...prev,
                                        [exKey]: !prev[exKey],
                                    }))
                                }
                            >
                                {openPR[exKey] ? 'Hide Stats' : 'Show Stats'}
                            </button>

                            {onQuickRepeat && sets.length > 0 && (
                                <button
                                    type="button"
                                    className="quick-repeat-button"
                                    onClick={() => onQuickRepeat(sets[0])}
                                    title="Log another set with the same reps and weight"
                                >
                                    +1 Set ({sets[0].reps} × {sets[0].weight} kg)
                                </button>
                            )}
                        </div>
                    )}

                    {hideDate && openPR[exKey] && (
                        <PRStatsBox
                            exercisePR={exercisePR}
                            setPR={setPR}
                            todayLoad={todayLoad}
                            progress={progress}
                            remaining={remaining}
                            totalReps={totalReps}
                            bestSet={bestSet}
                            exerciseName={name}
                            exerciseId={exerciseId}
                            workouts={workouts}
                            bodyweight={bodyweight}
                        />
                    )}
                </>
            )}
        </div>
    )
}
