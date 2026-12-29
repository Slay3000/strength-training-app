import { useState, useMemo } from 'react'
import {
    toLocalYMD,
    getWorkoutYMD,
    getMondayOfWeek,
} from '../../utils/dateUtils'

const WEEKS_TO_SHOW = 12
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getIntensityLevel(volume, maxVolume) {
    if (!volume || volume <= 0 || !maxVolume) return 0
    const ratio = volume / maxVolume
    if (ratio >= 0.75) return 4
    if (ratio >= 0.5) return 3
    if (ratio >= 0.25) return 2
    return 1
}

export default function ConsistencyHeatmap({
    workouts = [],
    weeklyGoal = 3,
}) {
    const [selectedDay, setSelectedDay] = useState(null)

    const {
        weeks,
        activeDaysCount,
        weeklyStreak,
        thisWeekActiveDays,
        todayYMD,
        dailyStats,
    } = useMemo(() => {
            const now = new Date()
            const todayStr = toLocalYMD(now)
            const currentMonday = getMondayOfWeek(now)
            const currentMondayStr = toLocalYMD(currentMonday)

            // Aggregate volume & sets per local date
            const statsByDay = {}
            workouts.forEach((w) => {
                const ymd = getWorkoutYMD(w)
                if (!ymd) return
                if (!statsByDay[ymd]) {
                    statsByDay[ymd] = { volume: 0, sets: 0 }
                }
                statsByDay[ymd].volume +=
                    (Number(w.weight) || 0) * (Number(w.reps) || 0)
                statsByDay[ymd].sets += 1
            })

            const startMonday = new Date(currentMonday)
            startMonday.setDate(
                currentMonday.getDate() - (WEEKS_TO_SHOW - 1) * 7,
            )

            // Collect 12-week window volumes to scale intensity levels
            const gridDates = []
            let maxVolume = 0
            let activeCount = 0

            for (let w = 0; w < WEEKS_TO_SHOW; w++) {
                const col = []
                for (let d = 0; d < 7; d++) {
                    const cellDate = new Date(startMonday)
                    cellDate.setDate(startMonday.getDate() + w * 7 + d)
                    const ymd = toLocalYMD(cellDate)
                    const dayStat = statsByDay[ymd] || { volume: 0, sets: 0 }
                    const isFuture = ymd > todayStr
                    if (!isFuture && dayStat.sets > 0) {
                        activeCount += 1
                        if (dayStat.volume > maxVolume) {
                            maxVolume = dayStat.volume
                        }
                    }
                    col.push({
                        ymd,
                        volume: Math.round(dayStat.volume),
                        sets: dayStat.sets,
                        isFuture,
                        isToday: ymd === todayStr,
                    })
                }
                gridDates.push(col)
            }

            const weeksWithLevels = gridDates.map((col) =>
                col.map((cell) => ({
                    ...cell,
                    level: cell.isFuture
                        ? -1
                        : cell.sets > 0
                          ? Math.max(1, getIntensityLevel(cell.volume, maxVolume))
                          : 0,
                })),
            )

            // Compute weekly training streak (consecutive weeks with >= 1 session)
            const activeWeekKeys = new Set(
                Object.keys(statsByDay).map((ymd) =>
                    toLocalYMD(getMondayOfWeek(ymd)),
                ),
            )

            const weekActiveCount = Object.keys(statsByDay).filter(
                (ymd) => ymd >= currentMondayStr && ymd <= todayStr,
            ).length

            let streak = 0
            const checkMonday = new Date(currentMonday)
            const currentWeekKey = toLocalYMD(checkMonday)
            if (!activeWeekKeys.has(currentWeekKey)) {
                // Allow streak to continue from last week if user hasn't trained yet this week
                checkMonday.setDate(checkMonday.getDate() - 7)
            }

            while (activeWeekKeys.has(toLocalYMD(checkMonday))) {
                streak += 1
                checkMonday.setDate(checkMonday.getDate() - 7)
            }

            return {
                weeks: weeksWithLevels,
                activeDaysCount: activeCount,
                weeklyStreak: streak,
                thisWeekActiveDays: weekActiveCount,
                todayYMD: todayStr,
                dailyStats: statsByDay,
            }
        }, [workouts])

    const activeDetail =
        selectedDay ||
        (dailyStats[todayYMD]
            ? {
                  ymd: todayYMD,
                  volume: Math.round(dailyStats[todayYMD].volume),
                  sets: dailyStats[todayYMD].sets,
              }
            : null)

    return (
        <div className="summary-section consistency-section">
            <div className="consistency-header">
                <h2>Consistency (Last 12 Weeks)</h2>
                <div className="consistency-kpis">
                    <div
                        className={`consistency-kpi${
                            thisWeekActiveDays >= weeklyGoal ? ' is-goal-hit' : ''
                        }`}
                    >
                        <span className="consistency-kpi-value">
                            {thisWeekActiveDays}/{weeklyGoal}
                        </span>
                        <span className="consistency-kpi-label">
                            Week Goal
                        </span>
                    </div>
                    <div className="consistency-kpi">
                        <span className="consistency-kpi-value">
                            {weeklyStreak}w
                        </span>
                        <span className="consistency-kpi-label">
                            Week Streak
                        </span>
                    </div>
                    <div className="consistency-kpi">
                        <span className="consistency-kpi-value">
                            {activeDaysCount}
                        </span>
                        <span className="consistency-kpi-label">
                            Active Days
                        </span>
                    </div>
                </div>
            </div>

            <div className="heatmap-scroll">
                <div className="heatmap-wrapper">
                    <div className="heatmap-day-labels">
                        {DAY_LABELS.map((label, idx) => (
                            <span key={label} className="heatmap-day-label">
                                {idx % 2 === 0 ? label : ''}
                            </span>
                        ))}
                    </div>

                    <div
                        className="heatmap-grid"
                        role="grid"
                        aria-label="12-week training consistency heatmap"
                    >
                        {weeks.map((weekCol, wIdx) => (
                            <div key={wIdx} className="heatmap-week-col">
                                {weekCol.map((cell) => {
                                    const levelClass =
                                        cell.level === -1
                                            ? 'level-future'
                                            : `level-${cell.level}`
                                    const isSelected =
                                        selectedDay?.ymd === cell.ymd
                                    return (
                                        <button
                                            key={cell.ymd}
                                            type="button"
                                            disabled={cell.isFuture}
                                            className={`heatmap-cell ${levelClass}${
                                                cell.isToday ? ' is-today' : ''
                                            }${isSelected ? ' is-selected' : ''}`}
                                            title={
                                                cell.isFuture
                                                    ? cell.ymd
                                                    : cell.sets > 0
                                                      ? `${cell.ymd}: ${cell.volume.toLocaleString()} kg (${cell.sets} sets)`
                                                      : `${cell.ymd}: Rest day`
                                            }
                                            aria-label={`${cell.ymd}: ${cell.sets} sets, ${cell.volume} kg`}
                                            onClick={() =>
                                                !cell.isFuture &&
                                                setSelectedDay(cell)
                                            }
                                            onMouseEnter={() =>
                                                !cell.isFuture &&
                                                setSelectedDay(cell)
                                            }
                                        />
                                    )
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="heatmap-footer">
                <div className="heatmap-detail">
                    {activeDetail ? (
                        activeDetail.sets > 0 ? (
                            <span>
                                <strong>{activeDetail.ymd}:</strong>{' '}
                                {activeDetail.volume.toLocaleString()} kg across{' '}
                                {activeDetail.sets}{' '}
                                {activeDetail.sets === 1 ? 'set' : 'sets'}
                            </span>
                        ) : (
                            <span>
                                <strong>{activeDetail.ymd}:</strong> Rest day
                            </span>
                        )
                    ) : (
                        <span>Tap or hover any day for volume details</span>
                    )}
                </div>

                <div className="heatmap-legend" aria-hidden="true">
                    <span>Less</span>
                    <span className="heatmap-legend-box level-0" />
                    <span className="heatmap-legend-box level-1" />
                    <span className="heatmap-legend-box level-2" />
                    <span className="heatmap-legend-box level-3" />
                    <span className="heatmap-legend-box level-4" />
                    <span>More</span>
                </div>
            </div>
        </div>
    )
}
