import { render, screen, fireEvent } from '@testing-library/react'
import Preferences from '../Preferences'

describe('Preferences Component', () => {
    test('displays hidden count and allows resetting all hidden exercises', () => {
        const setHiddenExercises = jest.fn()
        const exercises = [
            { id: 'ex-1', name: 'Bench Press', type: 'Chest' },
            { id: 'ex-2', name: 'Incline Press', type: 'Chest' },
        ]

        render(
            <Preferences
                exercises={exercises}
                hiddenExercises={['ex-1']}
                setHiddenExercises={setHiddenExercises}
            />,
        )

        expect(screen.getByText(/^1 hidden$/i)).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: /Show all \(1 hidden\)/i }))
        expect(setHiddenExercises).toHaveBeenCalledWith([])
    })
})
