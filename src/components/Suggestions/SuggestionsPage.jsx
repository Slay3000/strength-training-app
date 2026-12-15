import { useState, useEffect, useMemo } from 'react'
import { computeSectionGaps } from '../../utils/workoutStats'
import { fetchExercises } from '../../services/exercisesService'
import { getWorkoutYMD, diffLocalDays } from '../../utils/dateUtils'
import './SuggestionsPage.css'

const DEFAULT_CHIPS_LIMIT = 3

function formatTimeAgo(diffDays) {
    if (diffDays === Infinity || diffDays === null || diffDays === undefined) {
        return 'Never'
    }
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays}d ago`
    if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7)
        return `${weeks}w ago`
    }
    const months = Math.floor(diffDays / 30)
    return `${months}mo ago`
}

export default function SuggestionsPage({
    workouts = [],
    exercises: exercisesProp,
    hiddenExercises = [],
    onSelectExercise,
}) {
    const [fetchedExercises, setFetchedExercises] = useState([])
    const [loading, setLoading] = useState(exercisesProp === undefined)
    const [expandedGroups, setExpandedGroups] = useState({})
    const [showOnTrack, setShowOnTrack] = useState(false)

    const exercises =
        exercisesProp !== undefined ? exercisesProp : fetchedExercises

    useEffect(() => {
        if (exercisesProp !== undefined) {
            setLoading(false)
            return
        }
        let isMounted = true
        setLoading(true)
        fetchExercises().then(({ data }) => {
            if (isMounted) {
                setFetchedExercises(data || [])
                setLoading(false)
            }
        })
        return () => {
            isMounted = false
        }
    }, [exercisesProp])

    const gaps = useMemo(() => computeSectionGaps(workouts), [workouts])
    const lagging = useMemo(() => gaps.filter((g) => g.gap > 0), [gaps])
    const onTrack = useMemo(() => gaps.filter((g) => g.gap === 0), [gaps])

    const exerciseStatsMap = useMemo(() => {
        const recentExerciseDate = {}
        const lastSetByExercise = {}

        workouts.forEach((w) => {
            const id = w.exercise_id
            if (!id) return
            const date = getWorkoutYMD(w)
            if (!recentExerciseDate[id] || date > recentExerciseDate[id]) {
                recentExerciseDate[id] = date
            }
            const existing = lastSetByExercise[id]
            if (
                !existing ||
                new Date(w.created_at) > new Date(existing.created_at)
            ) {
                lastSetByExercise[id] = w
            }
        })

        return { recentExerciseDate, lastSetByExercise }
    }, [workouts])

    const visibleExercises = useMemo(
        () => exercises.filter((e) => !hiddenExercises.includes(e.id)),
        [exercises, hiddenExercises],
    )

    function getSuggestionsForSection(section) {
        const sectionExercises = visibleExercises.filter(
            (e) => e.type === section,
        )
        const now = new Date()

        const withRecency = sectionExercises.map((e) => {
            const dateStr = exerciseStatsMap.recentExerciseDate[e.id] || null
            const daysAgo = dateStr ? diffLocalDays(dateStr, now) : Infinity
            const lastSet = exerciseStatsMap.lastSetByExercise[e.id] || null
            return {
                ...e,
                dateStr,
                daysAgo,
                timeAgo: formatTimeAgo(daysAgo),
                lastSet,
            }
        })

        // Recent favorites: trained within last 14 days, sorted most recent first
        const recent = withRecency
            .filter((e) => e.daysAgo <= 14)
            .sort((a, b) => a.daysAgo - b.daysAgo)

        // Neglected: >14 days ago or never logged, sorted oldest / never first
        const neglected = withRecency
            .filter((e) => e.daysAgo > 14)
            .sort((a, b) => {
                if (a.daysAgo !== b.daysAgo) return b.daysAgo - a.daysAgo
                return a.name.localeCompare(b.name)
            })

        return { recent, neglected, allEmpty: withRecency.length === 0 }
    }

    const toggleExpandGroup = (key) => {
        setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }))
    }

    if (loading) {
        return <div className="suggestions-loading">Loading suggestions…</div>
    }

    if (gaps.length === 0) {
        return (
            <div className="suggestions-empty">
                Not enough history yet — keep training!
            </div>
        )
    }

    const renderSectionCard = (item, isOnTrack = false) => {
        const { section, currentLoad, avgLoad, gap, percentOfAvg } = item
        const suggestions = getSuggestionsForSection(section)
        const recentKey = `${section}-recent`
        const neglectedKey = `${section}-neglected`
        const showAllRecent = Boolean(expandedGroups[recentKey])
        const showAllNeglected = Boolean(expandedGroups[neglectedKey])

        const visibleRecent = showAllRecent
            ? suggestions.recent
            : suggestions.recent.slice(0, DEFAULT_CHIPS_LIMIT)
        const visibleNeglected = showAllNeglected
            ? suggestions.neglected
            : suggestions.neglected.slice(0, DEFAULT_CHIPS_LIMIT)

        return (
            <div
                key={section}
                className={`suggestion-card${isOnTrack ? ' suggestion-card-ontrack' : ''}`}
            >
                <div className="suggestion-card-header">
                    <span className="suggestion-section-name">{section}</span>
                    {isOnTrack ? (
                        <span className="suggestion-ontrack-badge">
                            On track
                        </span>
                    ) : (
                        <span className="suggestion-gap-badge">−{gap} kg</span>
                    )}
                </div>

                <div className="suggestion-volume-row">
                    <span className="suggestion-volume-text">
                        This week: <strong>{currentLoad} kg</strong>
                        &nbsp;/&nbsp;avg: <strong>{avgLoad} kg</strong>
                    </span>
                </div>

                <div className="suggestion-bar-wrap">
                    <div
                        className={`suggestion-bar-fill${isOnTrack ? ' bar-ontrack' : ''}`}
                        style={{
                            width: `${Math.min(percentOfAvg, 100)}%`,
                        }}
                    />
                </div>
                <span className="suggestion-bar-label">
                    {percentOfAvg}% of avg
                </span>

                {suggestions.allEmpty ? (
                    <p className="suggestion-no-exercises">
                        No exercises found for this section.
                    </p>
                ) : (
                    <div className="suggestion-subsections">
                        {suggestions.recent.length > 0 && (
                            <div className="suggestion-subgroup">
                                <div className="suggestion-subgroup-title">
                                    Recent ({suggestions.recent.length}):
                                </div>
                                <div className="suggestion-chips">
                                    {visibleRecent.map((ex) => (
                                        <button
                                            type="button"
                                            key={ex.id}
                                            className="suggestion-chip"
                                            title={
                                                ex.lastSet
                                                    ? `Last: ${ex.lastSet.reps} × ${ex.lastSet.weight} kg`
                                                    : 'Select exercise'
                                            }
                                            onClick={() =>
                                                onSelectExercise &&
                                                onSelectExercise(ex.name)
                                            }
                                        >
                                            <span className="chip-name">
                                                {ex.name}
                                            </span>
                                            {ex.daysAgo > 0 &&
                                                ex.daysAgo !== Infinity && (
                                                    <span className="chip-time-badge">
                                                        {ex.timeAgo}
                                                    </span>
                                                )}
                                        </button>
                                    ))}
                                    {suggestions.recent.length >
                                        DEFAULT_CHIPS_LIMIT && (
                                        <button
                                            type="button"
                                            className="suggestion-more-btn"
                                            onClick={() =>
                                                toggleExpandGroup(recentKey)
                                            }
                                        >
                                            {showAllRecent
                                                ? 'Show less'
                                                : `+${suggestions.recent.length - DEFAULT_CHIPS_LIMIT} more`}
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {suggestions.neglected.length > 0 && (
                            <div className="suggestion-subgroup">
                                <div className="suggestion-subgroup-title">
                                    Haven't done in a while (
                                    {suggestions.neglected.length}):
                                </div>
                                <div className="suggestion-chips">
                                    {visibleNeglected.map((ex) => (
                                        <button
                                            type="button"
                                            key={ex.id}
                                            className="suggestion-chip suggestion-chip-neglected"
                                            title={
                                                ex.lastSet
                                                    ? `Last: ${ex.lastSet.reps} × ${ex.lastSet.weight} kg`
                                                    : 'Never logged'
                                            }
                                            onClick={() =>
                                                onSelectExercise &&
                                                onSelectExercise(ex.name)
                                            }
                                        >
                                            <span className="chip-name">
                                                {ex.name}
                                            </span>
                                            <span className="chip-time-badge chip-time-neglected">
                                                {ex.timeAgo}
                                            </span>
                                        </button>
                                    ))}
                                    {suggestions.neglected.length >
                                        DEFAULT_CHIPS_LIMIT && (
                                        <button
                                            type="button"
                                            className="suggestion-more-btn"
                                            onClick={() =>
                                                toggleExpandGroup(neglectedKey)
                                            }
                                        >
                                            {showAllNeglected
                                                ? 'Show less'
                                                : `+${suggestions.neglected.length - DEFAULT_CHIPS_LIMIT} more`}
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="suggestions-page">
            <h2 className="suggestions-title">Today's Suggestions</h2>
            <p className="suggestions-subtitle">
                Muscle groups lagging behind your 4-week average
            </p>

            {lagging.length === 0 ? (
                <div className="suggestions-empty">
                    All muscle groups are on track this week.
                </div>
            ) : (
                <div className="suggestions-cards">
                    {lagging.map((item) => renderSectionCard(item, false))}
                </div>
            )}

            {onTrack.length > 0 && (
                <div className="suggestions-ontrack-section">
                    <button
                        type="button"
                        className="suggestions-ontrack-toggle"
                        onClick={() => setShowOnTrack((prev) => !prev)}
                    >
                        {showOnTrack ? 'Hide' : 'Show'} on-track muscle groups (
                        {onTrack.length})
                    </button>

                    {showOnTrack && (
                        <div className="suggestions-cards">
                            {onTrack.map((item) => renderSectionCard(item, true))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
