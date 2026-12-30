import { useState, useEffect, useMemo, useCallback, useRef } from 'react'

// hooks
import { useAuth } from './hooks/useAuth'

// services
import {
    fetchWorkouts,
    insertWorkouts,
    updateWorkout,
    deleteWorkout,
} from './services/workoutsService'
import {
    fetchMuscleTargets,
    saveMuscleTargets,
} from './services/muscleTargetsService'
import { fetchExercises } from './services/exercisesService'

// helpers
import {
    computePrevStatsBySectionAndExercise,
    computeWeeklySectionAverages,
} from './utils/workoutStats'
import {
    computeTodayLoad,
    computeCurrentProportions,
    computeTargetProportions,
} from './utils/muscleStats'
import { computeTrainingTips } from './utils/tips'
import { toLocalYMD } from './utils/dateUtils'
import { calculate1RM } from './utils/fitnessCalc'

// components
import TopMenu from './components/TopMenu'
import WorkoutForm from './components/WorkoutForm'
import WorkoutList from './components/WorkoutList'
import WorkoutSummary from './components/WorkoutSummary'
import Preferences from './components/Preferences'
import AddExerciseForm from './components/AddExerciseForm'
import TargetsForm from './components/TargetsForm'
import LoginForm from './components/LoginForm'
import SuggestionsPage from './components/Suggestions'
import ToastContainer from './components/Toast'
import RestTimer from './components/RestTimer'

import './App.css'

function loadStoredHiddenExercises() {
    try {
        const raw = localStorage.getItem('hidden_exercises')
        if (!raw) return []
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

function loadStoredWeeklyGoal() {
    const raw = Number(localStorage.getItem('weekly_session_goal'))
    return raw >= 1 && raw <= 7 ? Math.round(raw) : 3
}

function getPRCelebrationMessage(newSets, priorWorkouts, exercisesList) {
    for (const s of newSets) {
        const prior = priorWorkouts.filter(
            (w) => w.exercise_id === s.exercise_id,
        )
        if (!prior.length) continue

        const exName =
            s.exercises?.name ||
            exercisesList.find((e) => e.id === s.exercise_id)?.name ||
            'Exercise'
        const priorMaxWeight = Math.max(...prior.map((w) => Number(w.weight) || 0))
        const priorMaxE1RM = Math.max(
            ...prior.map((w) => calculate1RM(w.weight, w.reps)),
        )
        const w = Number(s.weight) || 0
        const r = Number(s.reps) || 0
        const e1rm = calculate1RM(w, r)

        if (w > priorMaxWeight) {
            const delta = Math.round((w - priorMaxWeight) * 10) / 10
            return `New Weight PR on ${exName}: ${w} kg (+${delta} kg)!`
        }
        if (e1rm > priorMaxE1RM) {
            const delta = Math.round((e1rm - priorMaxE1RM) * 10) / 10
            return `New 1RM PR on ${exName}: Est. ${e1rm} kg (+${delta} kg)!`
        }
    }
    return null
}

export default function App() {
    const { userId: USER_ID, loading } = useAuth()

    const [workouts, setWorkouts] = useState([])
    const [exercises, setExercises] = useState([])
    const [muscleTargets, setMuscleTargets] = useState({})
    const [dataLoading, setDataLoading] = useState(true)
    const [hiddenExercises, setHiddenExercises] = useState(
        loadStoredHiddenExercises,
    )
    const [bodyweight, setBodyweight] = useState(
        () => Number(localStorage.getItem('bodyweight_kg')) || null,
    )
    const [weeklyGoal, setWeeklyGoal] = useState(loadStoredWeeklyGoal)

    const [tab, setTab] = useState('current')

    // Workout form persistent state
    const [formEntries, setFormEntries] = useState([
        { exerciseId: '', reps: '', weight: '' },
    ])
    const [formSearchTerms, setFormSearchTerms] = useState([''])
    const [formDropdownOpen, setFormDropdownOpen] = useState([false])

    const [showWorkoutTip, setShowWorkoutTip] = useState(true)
    const [showThisWeekTip, setShowThisWeekTip] = useState(true)
    const [restTimerTrigger, setRestTimerTrigger] = useState(0)

    // Non-blocking toast notifications
    const [toasts, setToasts] = useState([])
    const toastTimersRef = useRef({})

    const dismissToast = useCallback((id) => {
        if (toastTimersRef.current[id]) {
            clearTimeout(toastTimersRef.current[id])
            delete toastTimersRef.current[id]
        }
        setToasts((prev) => prev.filter((t) => t.id !== id))
    }, [])

    const addToast = useCallback(
        (message, type = 'info') => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
            setToasts((prev) => [...prev, { id, message, type }])
            toastTimersRef.current[id] = setTimeout(() => {
                dismissToast(id)
            }, 3500)
        },
        [dismissToast],
    )

    useEffect(() => {
        const timers = toastTimersRef.current
        return () => {
            Object.values(timers).forEach(clearTimeout)
        }
    }, [])

    // Persist hidden exercises in localStorage
    useEffect(() => {
        try {
            localStorage.setItem(
                'hidden_exercises',
                JSON.stringify(hiddenExercises),
            )
        } catch (err) {
            console.error('Failed to persist hidden exercises:', err)
        }
    }, [hiddenExercises])

    // Sync bodyweight when Preferences updates localStorage (same-tab writes)
    useEffect(() => {
        function handleStorage() {
            const val = Number(localStorage.getItem('bodyweight_kg')) || null
            setBodyweight(val)
        }
        window.addEventListener('storage', handleStorage)
        return () => window.removeEventListener('storage', handleStorage)
    }, [])

    const refreshExercises = useCallback(async () => {
        const { data, error } = await fetchExercises()
        if (error) {
            console.error('Error fetching exercises:', error)
            addToast('Failed to load exercises.', 'error')
            return
        }
        setExercises(data || [])
    }, [addToast])

    // -----------------------------------------------------------
    // LOAD WORKOUTS + MUSCLE TARGETS + EXERCISES
    // -----------------------------------------------------------
    useEffect(() => {
        if (!USER_ID) {
            setDataLoading(false)
            return
        }

        let isMounted = true

        async function loadData() {
            setDataLoading(true)
            try {
                const [workoutsRes, targetsRes, exercisesRes] =
                    await Promise.all([
                        fetchWorkouts(USER_ID),
                        fetchMuscleTargets(USER_ID),
                        fetchExercises(),
                    ])

                if (!isMounted) return

                if (workoutsRes?.error) {
                    console.error('Error fetching workouts:', workoutsRes.error)
                    addToast('Failed to load workout history.', 'error')
                }
                setWorkouts(workoutsRes?.data || [])

                if (exercisesRes?.error) {
                    console.error(
                        'Error fetching exercises:',
                        exercisesRes.error,
                    )
                    addToast('Failed to load exercises list.', 'error')
                }
                setExercises(exercisesRes?.data || [])

                if (targetsRes?.error) {
                    console.error(
                        'Error fetching muscle targets:',
                        targetsRes.error,
                    )
                    addToast('Failed to load muscle targets.', 'error')
                } else if (targetsRes?.data?.length > 0) {
                    setMuscleTargets(
                        Object.fromEntries(
                            targetsRes.data.map((t) => [t.muscle, t.ratio]),
                        ),
                    )
                } else {
                    const defaults = {
                        Legs: 2.0,
                        Back: 1.0,
                        Chest: 1.0,
                        Arms: 0.5,
                        Shoulders: 0.5,
                    }
                    setMuscleTargets(defaults)
                    await saveMuscleTargets(USER_ID, defaults)
                }
            } finally {
                if (isMounted) {
                    setDataLoading(false)
                }
            }
        }

        loadData()

        return () => {
            isMounted = false
        }
    }, [USER_ID, addToast])

    // -----------------------------------------------------------
    // MEMOIZED CALCULATIONS
    // -----------------------------------------------------------
    const today = toLocalYMD(new Date())

    const todayLoad = useMemo(
        () => computeTodayLoad(workouts, today),
        [workouts, today],
    )

    const prevStats = useMemo(
        () => computePrevStatsBySectionAndExercise(workouts),
        [workouts],
    )

    const weeklyAverages = useMemo(
        () => computeWeeklySectionAverages(workouts),
        [workouts],
    )

    const currentWeekLoads = useMemo(
        () => weeklyAverages?.sections || {},
        [weeklyAverages],
    )
    const prevWeekAvg = weeklyAverages?.overall?.previousWeekAvg || 0
    const toGoToday = prevWeekAvg - todayLoad

    const targetProportions = useMemo(
        () => computeTargetProportions(muscleTargets),
        [muscleTargets],
    )

    const currentProportions = useMemo(
        () => computeCurrentProportions(currentWeekLoads),
        [currentWeekLoads],
    )

    const { workoutTip, thisWeekTip, hideThisWeekTip } = useMemo(
        () =>
            computeTrainingTips({
                weeklyAverages,
                targetProportions,
                currentProportions,
                todayLoad,
            }),
        [weeklyAverages, targetProportions, currentProportions, todayLoad],
    )

    // -----------------------------------------------------------
    // AUTH + LOGIN SCREENS
    // -----------------------------------------------------------
    if (loading || (USER_ID && dataLoading)) return <p>Loading...</p>
    if (!USER_ID) {
        return <LoginForm />
    }

    // -----------------------------------------------------------
    // WORKOUT CRUD
    // -----------------------------------------------------------
    async function handleAddEntries(entries) {
        const editing = entries.find((e) => e._editingId)

        if (editing) {
            const { data, error } = await updateWorkout(editing._editingId, {
                exercise_id: editing.exerciseId,
                reps: Number(editing.reps),
                weight: Number(editing.weight),
            })

            if (error) {
                console.error('Error updating workout:', error)
                addToast('Failed to update set. Please try again.', 'error')
                return false
            }

            if (data?.[0]) {
                setWorkouts((prev) =>
                    prev.map((w) =>
                        w.id === editing._editingId ? data[0] : w,
                    ),
                )
            }

            const restoredName =
                editing.exerciseName ||
                data?.[0]?.exercises?.name ||
                formSearchTerms[0] ||
                ''

            // Keep exercise + weight, clear reps, exit edit mode
            setFormEntries([
                {
                    exerciseId: editing.exerciseId,
                    weight: editing.weight,
                    reps: '',
                },
            ])
            setFormSearchTerms([restoredName])
            setFormDropdownOpen([false])
            addToast('Set updated.', 'success')
            return true
        }

        const payload = entries.map((e) => ({
            user_id: USER_ID,
            exercise_id: e.exerciseId,
            reps: Number(e.reps),
            weight: Number(e.weight),
        }))

        const { data, error } = await insertWorkouts(payload)
        if (error) {
            console.error('Error inserting workouts:', error)
            addToast('Failed to save workout. Please try again.', 'error')
            return false
        }

        if (data) {
            const prMsg = getPRCelebrationMessage(data, workouts, exercises)
            setWorkouts((prev) => [...data, ...prev])
            setRestTimerTrigger((n) => n + 1)
            addToast(
                prMsg ||
                    (payload.length === 1
                        ? 'Set logged.'
                        : `${payload.length} sets logged.`),
                prMsg ? 'pr' : 'success',
            )
        }
        return true
    }

    async function handleQuickRepeat(lastSet) {
        if (!lastSet?.exercise_id) return
        const payload = [
            {
                user_id: USER_ID,
                exercise_id: lastSet.exercise_id,
                reps: Number(lastSet.reps),
                weight: Number(lastSet.weight),
            },
        ]
        const { data, error } = await insertWorkouts(payload)
        if (error) {
            console.error('Error repeating set:', error)
            addToast('Failed to repeat set. Please try again.', 'error')
            return
        }
        if (data) {
            const prMsg = getPRCelebrationMessage(data, workouts, exercises)
            setWorkouts((prev) => [...data, ...prev])
            setRestTimerTrigger((n) => n + 1)
            addToast(
                prMsg || `Repeated: ${lastSet.reps} × ${lastSet.weight} kg`,
                prMsg ? 'pr' : 'success',
            )
        }
    }

    async function handleDelete(id) {
        const { error } = await deleteWorkout(id)
        if (error) {
            console.error('Error deleting workout:', error)
            addToast('Failed to delete set. Please try again.', 'error')
            return
        }
        setWorkouts((prev) => prev.filter((w) => w.id !== id))
        addToast('Set deleted.', 'info')
    }

    function handleEdit(workout) {
        const name = workout.exercises?.name || ''
        setFormEntries([
            {
                exerciseId: workout.exercise_id,
                exerciseName: name,
                reps: workout.reps.toString(),
                weight: workout.weight.toString(),
                _editingId: workout.id,
            },
        ])
        setFormSearchTerms([name])
        setFormDropdownOpen([false])
        setTab('current')
    }

    function handleCancelEdit() {
        setFormEntries([{ exerciseId: '', reps: '', weight: '' }])
        setFormSearchTerms([''])
        setFormDropdownOpen([false])
    }

    function handleSelectSuggestedExercise(exerciseName) {
        const matched = exercises.find(
            (e) => e.name.toLowerCase() === exerciseName.toLowerCase(),
        )
        const emptyIdx = formEntries.findIndex((e) => !e.exerciseId)

        if (emptyIdx !== -1) {
            setFormEntries((prev) =>
                prev.map((row, idx) =>
                    idx === emptyIdx
                        ? { ...row, exerciseId: matched?.id || '' }
                        : row,
                ),
            )
            setFormSearchTerms((prev) =>
                prev.map((term, idx) =>
                    idx === emptyIdx ? exerciseName : term,
                ),
            )
            setFormDropdownOpen((prev) =>
                prev.map((open, idx) => (idx === emptyIdx ? false : open)),
            )
        } else {
            setFormEntries([
                { exerciseId: matched?.id || '', reps: '', weight: '' },
            ])
            setFormSearchTerms([exerciseName])
            setFormDropdownOpen([false])
        }
        setTab('current')
    }

    // -----------------------------------------------------------
    // RENDER
    // -----------------------------------------------------------
    return (
        <div className="app-container">
            <TopMenu tab={tab} setTab={setTab} />

            <div className="tab-content">
                {tab === 'current' && (
                    <>
                        {workouts.length > 0 && showWorkoutTip && (
                            <div className="workout-tip closable">
                                <span>{workoutTip}</span>
                                <button
                                    type="button"
                                    className="tip-close-button"
                                    onClick={() => setShowWorkoutTip(false)}
                                    aria-label="Dismiss tip"
                                >
                                    ×
                                </button>
                            </div>
                        )}

                        {workouts.length > 0 &&
                            !hideThisWeekTip &&
                            showThisWeekTip && (
                                <div className="workout-tip secondary-tip closable">
                                    <span>{thisWeekTip}</span>
                                    <button
                                        type="button"
                                        className="tip-close-button"
                                        onClick={() =>
                                            setShowThisWeekTip(false)
                                        }
                                        aria-label="Dismiss tip"
                                    >
                                        ×
                                    </button>
                                </div>
                            )}

                        <WorkoutForm
                            workouts={workouts}
                            exercises={exercises}
                            onAdd={handleAddEntries}
                            onNotify={addToast}
                            onCancelEdit={handleCancelEdit}
                            hiddenExercises={hiddenExercises}
                            entries={formEntries}
                            setEntries={setFormEntries}
                            searchTerms={formSearchTerms}
                            setSearchTerms={setFormSearchTerms}
                            dropdownOpen={formDropdownOpen}
                            setDropdownOpen={setFormDropdownOpen}
                        />

                        <RestTimer triggerKey={restTimerTrigger} />

                        <WorkoutList
                            workouts={workouts}
                            onDelete={handleDelete}
                            onEdit={handleEdit}
                            onQuickRepeat={handleQuickRepeat}
                            hideDate={true}
                            prevStats={prevStats}
                            weekStart={
                                new Date(new Date().setHours(0, 0, 0, 0))
                            }
                            toGoToday={toGoToday}
                            todayLoad={todayLoad}
                            prevWeekAvg={prevWeekAvg}
                            bodyweight={bodyweight}
                        />
                    </>
                )}

                {tab === 'history' && (
                    <WorkoutList workouts={workouts} bodyweight={bodyweight} />
                )}

                {tab === 'summary' && (
                    <WorkoutSummary
                        workouts={workouts}
                        weeklyGoal={weeklyGoal}
                    />
                )}

                {tab === 'preferences' && (
                    <Preferences
                        exercises={exercises}
                        hiddenExercises={hiddenExercises}
                        setHiddenExercises={setHiddenExercises}
                        onBodyweightChange={(val) =>
                            setBodyweight(val ? Number(val) : null)
                        }
                        weeklyGoal={weeklyGoal}
                        onWeeklyGoalChange={setWeeklyGoal}
                    />
                )}

                {tab === 'targets' && (
                    <TargetsForm
                        muscleTargets={muscleTargets}
                        currentProportions={currentProportions}
                        targetProportions={targetProportions}
                        onSave={async (updated) => {
                            const { error } = await saveMuscleTargets(
                                USER_ID,
                                updated,
                            )
                            if (error) {
                                console.error(
                                    'Error saving muscle targets:',
                                    error,
                                )
                                addToast(
                                    'Failed to save muscle targets.',
                                    'error',
                                )
                                return
                            }
                            setMuscleTargets(updated)
                            addToast('Muscle targets saved.', 'success')
                        }}
                    />
                )}

                {tab === 'add-exercise' && (
                    <AddExerciseForm
                        exercises={exercises}
                        onExerciseAdded={refreshExercises}
                        onNotify={addToast}
                    />
                )}

                {(tab === 'suggestions' || tab === 'suggest') && (
                    <SuggestionsPage
                        workouts={workouts}
                        exercises={exercises}
                        hiddenExercises={hiddenExercises}
                        onSelectExercise={handleSelectSuggestedExercise}
                    />
                )}
            </div>

            <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        </div>
    )
}
