import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import App from './App'
import * as authHook from './hooks/useAuth'
import * as workoutsService from './services/workoutsService'
import * as muscleTargetsService from './services/muscleTargetsService'
import * as exercisesService from './services/exercisesService'

jest.mock('./services/workoutsService')
jest.mock('./services/muscleTargetsService')
jest.mock('./services/exercisesService')

describe('App Component', () => {
    beforeEach(() => {
        localStorage.clear()
        workoutsService.fetchWorkouts.mockResolvedValue({ data: [] })
        muscleTargetsService.fetchMuscleTargets.mockResolvedValue({ data: [] })
        muscleTargetsService.saveMuscleTargets.mockResolvedValue({ data: [] })
        exercisesService.fetchExercises.mockResolvedValue({ data: [] })
        exercisesService.fetchExerciseTypes.mockResolvedValue({ data: [] })
    })

    test('renders loading screen initially while auth loads', () => {
        jest.spyOn(authHook, 'useAuth').mockReturnValue({
            userId: null,
            loading: true,
        })
        render(<App />)
        expect(screen.getByText(/Loading.../i)).toBeInTheDocument()
    })

    test('renders login form when not authenticated', async () => {
        jest.spyOn(authHook, 'useAuth').mockReturnValue({
            userId: null,
            loading: false,
        })
        render(<App />)
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument()
        })
    })

    test('renders main app interface when user is authenticated', async () => {
        jest.spyOn(authHook, 'useAuth').mockReturnValue({
            userId: 'user-123',
            loading: false,
        })
        render(<App />)
        await waitFor(() => {
            expect(screen.getByText(/Workout App/i)).toBeInTheDocument()
            expect(screen.getByText(/No workouts yet/i)).toBeInTheDocument()
        })
        // Ensure default praise tip is not shown when no workouts exist
        expect(screen.queryByText(/Great balance last week/i)).not.toBeInTheDocument()
    })

    test('does not flash default praise tip on refresh before data loads', async () => {
        jest.spyOn(authHook, 'useAuth').mockReturnValue({
            userId: 'user-123',
            loading: false,
        })

        // Delay workouts response
        let resolveWorkouts
        workoutsService.fetchWorkouts.mockReturnValue(
            new Promise((resolve) => {
                resolveWorkouts = resolve
            }),
        )

        render(<App />)

        // While loading, loading indicator is shown and tips are not rendered
        expect(screen.getByText(/Loading.../i)).toBeInTheDocument()
        expect(screen.queryByText(/Great balance last week/i)).not.toBeInTheDocument()

        // Resolve workouts
        resolveWorkouts({ data: [] })

        await waitFor(() => {
            expect(screen.getByText(/Workout App/i)).toBeInTheDocument()
        })
        expect(screen.queryByText(/Great balance last week/i)).not.toBeInTheDocument()
    })

    test('persists hiddenExercises to localStorage and selects exerciseId when picking suggestion', async () => {
        jest.spyOn(authHook, 'useAuth').mockReturnValue({
            userId: 'user-123',
            loading: false,
        })

        const now = new Date()
        const dayOfWeek = now.getDay()
        const diffToMonday = (dayOfWeek + 6) % 7
        const monday = new Date(now)
        monday.setDate(now.getDate() - diffToMonday)
        monday.setHours(12, 0, 0, 0)
        const twoWeeksAgo = new Date(monday)
        twoWeeksAgo.setDate(monday.getDate() - 14)

        exercisesService.fetchExercises.mockResolvedValue({
            data: [{ id: 'ex-back-1', name: 'Lat Pulldown', type: 'Back' }],
        })
        workoutsService.fetchWorkouts.mockResolvedValue({
            data: [
                {
                    id: 1,
                    exercise_id: 'ex-back-1',
                    created_at: twoWeeksAgo.toISOString(),
                    exercises: { type: 'Back', name: 'Lat Pulldown' },
                    weight: 100,
                    reps: 40,
                },
            ],
        })
        workoutsService.insertWorkouts.mockResolvedValue({
            data: [
                {
                    id: 2,
                    exercise_id: 'ex-back-1',
                    created_at: new Date().toISOString(),
                    exercises: { type: 'Back', name: 'Lat Pulldown' },
                    weight: 60,
                    reps: 10,
                },
            ],
        })

        localStorage.setItem('hidden_exercises', JSON.stringify(['other-ex']))

        render(<App />)

        await waitFor(() => {
            expect(screen.getByText(/Workout App/i)).toBeInTheDocument()
        })

        // Navigate to Suggestions and click Lat Pulldown
        fireEvent.click(screen.getByRole('button', { name: 'Suggestions' }))
        await waitFor(() => {
            expect(screen.getByText('Lat Pulldown')).toBeInTheDocument()
        })
        fireEvent.click(screen.getByText('Lat Pulldown'))

        // Switched back to Current tab with exercise pre-selected & Last/Max hint visible
        expect(screen.getByDisplayValue('Lat Pulldown')).toBeInTheDocument()
        expect(screen.getByText(/Last: 40 × 100 kg/i)).toBeInTheDocument()

        // Filling reps and weight and submitting succeeds because exerciseId was populated
        fireEvent.change(screen.getByPlaceholderText('Reps'), {
            target: { value: '10' },
        })
        fireEvent.change(screen.getByPlaceholderText('Weight (kg)'), {
            target: { value: '60' },
        })
        fireEvent.click(screen.getByRole('button', { name: 'Add' }))

        await waitFor(() => {
            expect(workoutsService.insertWorkouts).toHaveBeenCalledWith([
                {
                    user_id: 'user-123',
                    exercise_id: 'ex-back-1',
                    reps: 10,
                    weight: 60,
                },
            ])
        })
        expect(localStorage.getItem('hidden_exercises')).toBe(
            JSON.stringify(['other-ex']),
        )
    })
})
