import { calculate1RM, getMinRepsFor1RM } from '../../utils/fitnessCalc'

// Single exercise row within WorkoutForm (selector + dropdown + stats + reps/weight + steppers)
export default function WorkoutFormRow({
    row,
    searchTerm,
    onSearchTermChange,
    isDropdownOpen,
    onToggleDropdown,
    filteredDropdown,
    onSelectExercise,
    onChangeField,
    onRemoveRow,
    canRemove,
    stats,
}) {
    const handleUseLast = () => {
        if (!stats?.last) return
        onChangeField('reps', stats.last.reps.toString())
        onChangeField('weight', stats.last.weight.toString())
    }

    const adjustReps = (delta) => {
        const current = Number(row.reps) || 0
        const next = Math.max(1, current + delta)
        onChangeField('reps', next.toString())
    }

    const adjustWeight = (delta) => {
        const current = Number(row.weight) || 0
        const next = Math.max(0, parseFloat((current + delta).toFixed(1)))
        onChangeField('weight', next.toString())
    }

    return (
        <div className="exercise-row">
            {/* FIRST ROW: EXERCISE SELECTOR (FULL WIDTH) */}
            <div className="exercise-select-wrapper">
                <div className="exercise-select-container">
                    <div className="exercise-input-wrap">
                        <input
                            type="text"
                            className="exercise-input"
                            placeholder="Select exercise..."
                            value={searchTerm}
                            onChange={(e) => {
                                onSearchTermChange(e.target.value)
                                onToggleDropdown(true)
                            }}
                            onFocus={() => onToggleDropdown(true)}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                className="exercise-clear-btn"
                                aria-label="Clear exercise"
                                onClick={() => {
                                    onSearchTermChange('')
                                    onChangeField('exerciseId', '')
                                    onToggleDropdown(true)
                                }}
                            >
                                ×
                            </button>
                        )}
                    </div>

                    {isDropdownOpen && (
                        <div className="dropdown-list">
                            {filteredDropdown.length === 0 ? (
                                <div className="dropdown-empty">
                                    No exercises found
                                </div>
                            ) : (
                                filteredDropdown.map((group) => (
                                    <div
                                        key={group.type}
                                        className="dropdown-group"
                                    >
                                        <div className="dropdown-type">
                                            {group.type}
                                        </div>
                                        {group.list.map((ex) => (
                                            <div
                                                key={ex.id}
                                                className={`dropdown-item${
                                                    row.exerciseId === ex.id
                                                        ? ' selected'
                                                        : ''
                                                }`}
                                                onClick={() =>
                                                    onSelectExercise(ex)
                                                }
                                            >
                                                {ex.name}
                                            </div>
                                        ))}
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                    {stats?.last && (
                        <div className="exercise-history-hint">
                            <span>
                                Last: {stats.last.reps} × {stats.last.weight} kg
                                {stats.max &&
                                    ` | Max: ${stats.max.reps} × ${stats.max.weight} kg`}
                            </span>
                            <button
                                type="button"
                                className="use-last-chip"
                                onClick={handleUseLast}
                                title="Auto-fill with last workout values"
                            >
                                Use Last ({stats.last.reps} × {stats.last.weight} kg)
                            </button>
                        </div>
                    )}
                    {(stats?.bestWeight > 0 || stats?.bestE1RM > 0) &&
                        (() => {
                            const w = Number(row.weight) || 0
                            const r = Number(row.reps) || 0
                            if (w <= 0) return null

                            const minReps = getMinRepsFor1RM(w, stats.bestE1RM)
                            if (r > 0) {
                                const liveE1RM = calculate1RM(w, r)
                                if (
                                    stats.bestWeight > 0 &&
                                    w > stats.bestWeight
                                ) {
                                    const delta =
                                        Math.round((w - stats.bestWeight) * 10) /
                                        10
                                    return (
                                        <div className="live-pr-preview">
                                            <span className="live-pr-badge is-pr">
                                                New Weight PR (+{delta} kg)
                                            </span>
                                        </div>
                                    )
                                }
                                if (
                                    stats.bestE1RM > 0 &&
                                    liveE1RM > stats.bestE1RM
                                ) {
                                    return (
                                        <div className="live-pr-preview">
                                            <span className="live-pr-badge is-pr">
                                                New 1RM PR (Est. {liveE1RM} kg)
                                            </span>
                                        </div>
                                    )
                                }
                                return (
                                    <div className="live-pr-preview">
                                        <span className="live-pr-chip">
                                            Est. 1RM: <strong>{liveE1RM} kg</strong>
                                        </span>
                                        {minReps && (
                                            <span className="live-pr-target-chip">
                                                {minReps} reps @ {w} kg for 1RM PR
                                            </span>
                                        )}
                                    </div>
                                )
                            }

                            if (!minReps) return null
                            return (
                                <div className="live-pr-preview">
                                    <span className="live-pr-target-chip">
                                        Target: {minReps} reps @ {w} kg for 1RM PR
                                    </span>
                                </div>
                            )
                        })()}
                </div>
            </div>

            {/* SECOND ROW: REPS + WEIGHT + REMOVE (INLINE) */}
            <div className="inputs-row">
                <input
                    type="number"
                    className="reps-input"
                    placeholder="Reps"
                    value={row.reps}
                    onChange={(e) => onChangeField('reps', e.target.value)}
                />

                <input
                    type="number"
                    className="weight-input"
                    placeholder="Weight (kg)"
                    value={row.weight}
                    onChange={(e) => onChangeField('weight', e.target.value)}
                />

                {canRemove && (
                    <button
                        className="remove-row-button"
                        onClick={onRemoveRow}
                    >
                        Remove
                    </button>
                )}
            </div>

            {/* THIRD ROW: QUICK STEPPERS (MOBILE FRIENDLY) */}
            <div className="quick-steppers-row">
                <div className="stepper-group">
                    <span className="stepper-label">Reps:</span>
                    <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => adjustReps(-1)}
                    >
                        -1
                    </button>
                    <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => adjustReps(+1)}
                    >
                        +1
                    </button>
                </div>
                <div className="stepper-group">
                    <span className="stepper-label">Weight:</span>
                    <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => adjustWeight(-2.5)}
                    >
                        -2.5
                    </button>
                    <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => adjustWeight(+2.5)}
                    >
                        +2.5
                    </button>
                    <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => adjustWeight(+5)}
                    >
                        +5
                    </button>
                </div>
            </div>
        </div>
    )
}
