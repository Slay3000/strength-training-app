import { useEffect, useState, useRef, useMemo } from 'react'
import { fetchExercises } from '../../services/exercisesService'
import './Preferences.css'

export default function Preferences({
    exercises: exercisesProp,
    hiddenExercises,
    setHiddenExercises,
    onBodyweightChange,
    weeklyGoal = 3,
    onWeeklyGoalChange,
}) {
    const [fetchedExercises, setFetchedExercises] = useState([])
    const [openType, setOpenType] = useState(null) // which type's dropdown is open
    const dropdownRef = useRef(null)

    const exercises =
        exercisesProp !== undefined ? exercisesProp : fetchedExercises

    const [bodyweight, setBodyweight] = useState(
        () => localStorage.getItem('bodyweight_kg') || '',
    )
    const [goalInput, setGoalInput] = useState(() => String(weeklyGoal))

    useEffect(() => {
        if (exercisesProp !== undefined) return
        let isMounted = true
        async function loadExercises() {
            const { data, error } = await fetchExercises()
            if (error) console.error(error)
            else if (isMounted) setFetchedExercises(data || [])
        }
        loadExercises()
        return () => {
            isMounted = false
        }
    }, [exercisesProp])

    const toggleExercise = (id) => {
        if (hiddenExercises.includes(id)) {
            setHiddenExercises(hiddenExercises.filter((e) => e !== id))
        } else {
            setHiddenExercises([...hiddenExercises, id])
        }
    }

    // Group exercises by type
    const grouped = useMemo(
        () =>
            exercises.reduce((acc, ex) => {
                if (!acc[ex.type]) acc[ex.type] = []
                acc[ex.type].push(ex)
                return acc
            }, {}),
        [exercises],
    )

    // Close dropdown when clicked outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target)
            ) {
                setOpenType(null)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () =>
            document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    function handleBodyweightChange(e) {
        const val = e.target.value
        setBodyweight(val)
        if (val) {
            localStorage.setItem('bodyweight_kg', val)
        } else {
            localStorage.removeItem('bodyweight_kg')
        }
        if (onBodyweightChange) onBodyweightChange(val)
    }

    function handleWeeklyGoalChange(e) {
        const val = e.target.value
        setGoalInput(val)
        const parsed = Number(val)
        if (parsed >= 1 && parsed <= 7) {
            localStorage.setItem('weekly_session_goal', String(Math.round(parsed)))
            if (onWeeklyGoalChange) onWeeklyGoalChange(Math.round(parsed))
        }
    }

    return (
        <div className="preferences-container" ref={dropdownRef}>
            <div className="preference-card">
                <div className="preference-row">
                    <label htmlFor="bodyweight-input" className="preference-label">
                        Bodyweight (kg)
                    </label>
                    <input
                        id="bodyweight-input"
                        type="number"
                        min="0"
                        step="0.1"
                        className="preference-number-input"
                        value={bodyweight}
                        onChange={handleBodyweightChange}
                        placeholder="e.g. 80"
                    />
                </div>
                <div className="preference-row preference-row-divider">
                    <label htmlFor="weekly-goal-input" className="preference-label">
                        Weekly Session Goal (days)
                    </label>
                    <input
                        id="weekly-goal-input"
                        type="number"
                        min="1"
                        max="7"
                        step="1"
                        className="preference-number-input"
                        value={goalInput}
                        onChange={handleWeeklyGoalChange}
                    />
                </div>
            </div>

            <div className="preferences-exercises-header">
                <h3>Visible Exercises</h3>
                {hiddenExercises.length > 0 && (
                    <button
                        type="button"
                        className="preferences-reset-btn"
                        onClick={() => setHiddenExercises([])}
                    >
                        Show all ({hiddenExercises.length} hidden)
                    </button>
                )}
            </div>

            {Object.entries(grouped).map(([type, exs]) => {
                const hiddenCount = exs.filter((ex) =>
                    hiddenExercises.includes(ex.id),
                ).length
                const isOpen = openType === type
                return (
                    <div key={type} className="exercise-type-dropdown">
                        <button
                            type="button"
                            className="dropdown-toggle"
                            onClick={() => setOpenType(isOpen ? null : type)}
                        >
                            <span>
                                {type}
                                {hiddenCount > 0 && (
                                    <span className="preferences-hidden-tag">
                                        {hiddenCount} hidden
                                    </span>
                                )}
                            </span>
                            <span className="preferences-toggle-icon">
                                {isOpen ? '-' : '+'}
                            </span>
                        </button>

                        {isOpen && (
                            <div className="dropdown-menu">
                                {exs.map((ex) => (
                                    <label key={ex.id} className="dropdown-item">
                                        <input
                                            type="checkbox"
                                            checked={
                                                !hiddenExercises.includes(ex.id)
                                            }
                                            onChange={() =>
                                                toggleExercise(ex.id)
                                            }
                                        />
                                        {ex.name}
                                    </label>
                                ))}
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
