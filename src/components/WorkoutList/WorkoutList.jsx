import { useState, useMemo } from 'react'
import { toLocalYMD, getWorkoutYMD } from '../../utils/dateUtils'
import TodaySummaryBar from './TodaySummaryBar'
import ExerciseCard from './ExerciseCard'
import './WorkoutList.css'

const PAGE_DAYS_STEP = 14

export function groupWorkouts(workouts) {
    const grouped = {}
    workouts.forEach((w) => {
        const date = getWorkoutYMD(w) || 'Unknown'
        const type = w.exercises?.type || 'Unknown'
        const name = w.exercises?.name || 'Unknown Exercise'
        if (!grouped[date]) grouped[date] = {}
        if (!grouped[date][type]) grouped[date][type] = {}
        if (!grouped[date][type][name]) grouped[date][type][name] = []
        grouped[date][type][name].push(w)
    })

    // Sort sets descending (newest set first at top of list)
    Object.values(grouped).forEach((types) => {
        Object.values(types).forEach((exercises) => {
            Object.values(exercises).forEach((sets) => {
                sets.sort((a, b) => {
                    const timeA = a.created_at
                        ? new Date(a.created_at).getTime()
                        : 0
                    const timeB = b.created_at
                        ? new Date(b.created_at).getTime()
                        : 0
                    if (timeA !== timeB) return timeB - timeA
                    return (b.id || 0) - (a.id || 0)
                })
            })
        })
    })

    return grouped
}

export default function WorkoutList({
    workouts,
    onDelete,
    onEdit,
    onQuickRepeat,
    hideDate = false,
    toGoToday,
    todayLoad,
    prevWeekAvg,
    bodyweight,
}) {
    const [collapsedDates, setCollapsedDates] = useState({})
    const [collapsedTypes, setCollapsedTypes] = useState({})
    const [collapsedExercises, setCollapsedExercises] = useState({})
    const [openPR, setOpenPR] = useState({})

    // History search, filter & pagination state (only active when !hideDate)
    const [searchQuery, setSearchQuery] = useState('')
    const [selectedType, setSelectedType] = useState('All')
    const [visibleDaysCount, setVisibleDaysCount] = useState(PAGE_DAYS_STEP)

    const toggleDate = (date) =>
        setCollapsedDates((p) => ({ ...p, [date]: !p[date] }))
    const toggleType = (date, type) => {
        const key = `${date}-${type}`
        setCollapsedTypes((p) => ({ ...p, [key]: !p[key] }))
    }
    const toggleExercise = (date, type, name) => {
        const key = `${date}-${type}-${name}`
        setCollapsedExercises((p) => ({ ...p, [key]: !p[key] }))
    }

    const availableTypes = useMemo(() => {
        if (!workouts?.length || hideDate) return []
        const types = new Set(
            workouts.map((w) => w.exercises?.type).filter(Boolean),
        )
        return [...types].sort((a, b) => a.localeCompare(b))
    }, [workouts, hideDate])

    const todayYMD = toLocalYMD(new Date())

    const displayWorkouts = useMemo(() => {
        if (!workouts?.length) return []

        if (hideDate) {
            return workouts.filter((w) => getWorkoutYMD(w) === todayYMD)
        }

        const q = searchQuery.trim().toLowerCase()
        return workouts.filter((w) => {
            if (
                selectedType !== 'All' &&
                (w.exercises?.type || 'Unknown') !== selectedType
            ) {
                return false
            }
            if (q) {
                const name = (w.exercises?.name || '').toLowerCase()
                if (!name.includes(q)) return false
            }
            return true
        })
    }, [workouts, hideDate, todayYMD, selectedType, searchQuery])

    const dateEntries = useMemo(() => {
        const grouped = groupWorkouts(displayWorkouts)
        return Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a))
    }, [displayWorkouts])

    if (!workouts?.length) {
        return <p className="no-workouts">No workouts yet.</p>
    }

    const isFiltered =
        !hideDate && (searchQuery.trim() !== '' || selectedType !== 'All')
    const visibleDates = hideDate
        ? dateEntries
        : dateEntries.slice(0, visibleDaysCount)
    const remainingDays = Math.max(0, dateEntries.length - visibleDates.length)

    return (
        <div className="workout-list-container">
            {hideDate && (
                <TodaySummaryBar
                    todayLoad={todayLoad}
                    prevWeekAvg={prevWeekAvg}
                    toGoToday={toGoToday}
                />
            )}

            {!hideDate && (
                <div className="history-filters">
                    <div className="history-search-wrap">
                        <input
                            type="text"
                            className="history-search-input"
                            placeholder="Search exercises..."
                            aria-label="Search workout history"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value)
                                setVisibleDaysCount(PAGE_DAYS_STEP)
                            }}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                className="history-search-clear"
                                aria-label="Clear search"
                                onClick={() => setSearchQuery('')}
                            >
                                ×
                            </button>
                        )}
                    </div>

                    <select
                        className="history-type-select"
                        aria-label="Filter by muscle group"
                        value={selectedType}
                        onChange={(e) => {
                            setSelectedType(e.target.value)
                            setVisibleDaysCount(PAGE_DAYS_STEP)
                        }}
                    >
                        <option value="All">All muscle groups</option>
                        {availableTypes.map((t) => (
                            <option key={t} value={t}>
                                {t}
                            </option>
                        ))}
                    </select>

                    {isFiltered && (
                        <button
                            type="button"
                            className="history-reset-btn"
                            onClick={() => {
                                setSearchQuery('')
                                setSelectedType('All')
                                setVisibleDaysCount(PAGE_DAYS_STEP)
                            }}
                        >
                            Clear
                        </button>
                    )}
                </div>
            )}

            {isFiltered && dateEntries.length > 0 && (
                <div className="history-filter-status">
                    Showing {displayWorkouts.length}{' '}
                    {displayWorkouts.length === 1 ? 'set' : 'sets'} across{' '}
                    {dateEntries.length}{' '}
                    {dateEntries.length === 1 ? 'day' : 'days'}
                </div>
            )}

            {!hideDate && dateEntries.length === 0 && (
                <div className="no-workouts">
                    No workouts match your filter.
                </div>
            )}

            {visibleDates.map(([date, types]) => (
                <div key={date} className="workout-date-card">
                    {!hideDate && (
                        <div
                            className="date-header"
                            onClick={() => toggleDate(date)}
                        >
                            <span>{date}</span>
                            <span className="header-toggle">
                                {collapsedDates[date] ? '+' : '-'}
                            </span>
                        </div>
                    )}

                    {!collapsedDates[date] &&
                        Object.entries(types).map(([type, exercises]) => {
                            const typeKey = `${date}-${type}`
                            return (
                                <div key={typeKey} className="type-card">
                                    <div
                                        className="type-header"
                                        onClick={() => toggleType(date, type)}
                                    >
                                        <span className="type-header-badge">
                                            {type}
                                        </span>
                                        <span className="header-toggle">
                                            {collapsedTypes[typeKey] ? '+' : '-'}
                                        </span>
                                    </div>

                                    {!collapsedTypes[typeKey] &&
                                        Object.entries(exercises).map(
                                            ([name, sets]) => {
                                                const exKey = `${date}-${type}-${name}`
                                                return (
                                                    <ExerciseCard
                                                        key={exKey}
                                                        name={name}
                                                        sets={sets}
                                                        exKey={exKey}
                                                        workouts={workouts}
                                                        hideDate={hideDate}
                                                        onEdit={onEdit}
                                                        onDelete={onDelete}
                                                        onQuickRepeat={
                                                            onQuickRepeat
                                                        }
                                                        openPR={openPR}
                                                        setOpenPR={setOpenPR}
                                                        collapsed={
                                                            collapsedExercises[
                                                                exKey
                                                            ]
                                                        }
                                                        onToggle={() =>
                                                            toggleExercise(
                                                                date,
                                                                type,
                                                                name,
                                                            )
                                                        }
                                                        bodyweight={bodyweight}
                                                    />
                                                )
                                            },
                                        )}
                                </div>
                            )
                        })}
                </div>
            ))}

            {!hideDate && remainingDays > 0 && (
                <div className="history-pagination">
                    <button
                        type="button"
                        className="history-load-more-btn"
                        onClick={() =>
                            setVisibleDaysCount((prev) => prev + PAGE_DAYS_STEP)
                        }
                    >
                        Show more ({remainingDays} older{' '}
                        {remainingDays === 1 ? 'day' : 'days'})
                    </button>
                </div>
            )}
        </div>
    )
}
