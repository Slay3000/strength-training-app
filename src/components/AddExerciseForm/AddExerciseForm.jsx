import { useState, useEffect, useMemo } from 'react'
import {
    fetchExerciseTypes,
    insertExercise,
} from '../../services/exercisesService'
import './AddExerciseForm.css'

export default function AddExerciseForm({
    exercises: exercisesProp,
    onExerciseAdded,
    onNotify,
}) {
    const [name, setName] = useState('')
    const [type, setType] = useState('')
    const [fetchedTypes, setFetchedTypes] = useState([])
    const [errorMessage, setErrorMessage] = useState('')
    const [successMessage, setSuccessMessage] = useState('')

    // Helper to capitalize first letter of each word
    function capitalizeWords(str) {
        return str
            .trim()
            .split(' ')
            .filter(Boolean)
            .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
            .join(' ')
    }

    const derivedTypes = useMemo(() => {
        if (!Array.isArray(exercisesProp)) return null
        return [...new Set(exercisesProp.map((d) => d.type).filter(Boolean))].sort()
    }, [exercisesProp])

    const types = derivedTypes || fetchedTypes

    // Fetch existing types only if exercises prop isn't passed
    useEffect(() => {
        if (exercisesProp !== undefined) return
        let isMounted = true
        async function loadTypes() {
            const { data, error } = await fetchExerciseTypes()
            if (error) console.error(error)
            else if (isMounted) {
                const uniqueTypes = [
                    ...new Set((data || []).map((d) => d.type).filter(Boolean)),
                ]
                setFetchedTypes(uniqueTypes)
            }
        }
        loadTypes()
        return () => {
            isMounted = false
        }
    }, [exercisesProp])

    async function handleAddExercise() {
        setErrorMessage('')
        setSuccessMessage('')
        if (!name.trim() || !type) {
            setErrorMessage('Please provide both exercise name and type.')
            return
        }

        const normalizedName = capitalizeWords(name)
        const normalizedType = capitalizeWords(type)

        const { error } = await insertExercise({
            name: normalizedName,
            type: normalizedType,
        })

        if (error) {
            if (error.code === '23505') {
                // unique_violation
                setErrorMessage(`Exercise "${normalizedName}" already exists.`)
            } else {
                const msg = 'Failed to add exercise. Please try again.'
                setErrorMessage(msg)
                if (onNotify) onNotify(msg, 'error')
                console.error(error)
            }
        } else {
            const msg = `Exercise "${normalizedName}" added.`
            setSuccessMessage(msg)
            if (onNotify) onNotify(msg, 'success')
            if (onExerciseAdded) await onExerciseAdded()
            setName('')
            setType('')
        }
    }

    return (
        <div className="add-exercise-form">
            <input
                type="text"
                value={name}
                placeholder="Exercise name"
                onChange={(e) => setName(e.target.value)}
            />

            <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">Select type</option>
                {types.map((t) => (
                    <option key={t} value={t}>
                        {t}
                    </option>
                ))}
            </select>

            <button onClick={handleAddExercise}>Add Exercise</button>

            {errorMessage && (
                <div className="error-message">{errorMessage}</div>
            )}
            {successMessage && (
                <div className="success-message">{successMessage}</div>
            )}
        </div>
    )
}
