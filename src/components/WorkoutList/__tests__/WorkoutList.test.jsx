import WorkoutList, { groupWorkouts } from '../WorkoutList'
import { render, screen, fireEvent } from '@testing-library/react'
import TodaySummaryBar from '../TodaySummaryBar'
import ExerciseCard from '../ExerciseCard'
import { toLocalYMD } from '../../../utils/dateUtils'

describe('groupWorkouts', () => {
    test('groups workouts by date -> type -> exercise name', () => {
        const workouts = [
            {
                id: 1,
                created_at: '2026-10-23T10:00:00Z',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 100,
                reps: 5,
            },
            {
                id: 2,
                created_at: '2026-10-23T10:05:00Z',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 100,
                reps: 5,
            },
            {
                id: 3,
                created_at: '2026-10-23T10:15:00Z',
                exercises: { type: 'Arms', name: 'Bicep Curl' },
                weight: 20,
                reps: 12,
            },
            {
                id: 4,
                created_at: '2026-10-22T10:00:00Z',
                exercises: { type: 'Legs', name: 'Squat' },
                weight: 140,
                reps: 5,
            },
        ]

        const grouped = groupWorkouts(workouts)

        expect(grouped['2026-10-23']['Chest']['Bench Press']).toHaveLength(2)
        expect(grouped['2026-10-23']['Arms']['Bicep Curl']).toHaveLength(1)
        expect(grouped['2026-10-22']['Legs']['Squat']).toHaveLength(1)
    })

    test('defaults missing types and names to Unknown and Unknown Exercise', () => {
        const workouts = [
            {
                id: 1,
                ymd: '2026-10-20',
                exercises: null,
            },
        ]
        const grouped = groupWorkouts(workouts)
        expect(grouped['2026-10-20']['Unknown']['Unknown Exercise']).toHaveLength(1)
    })

    test('sorts sets within each exercise descending (newest first at top of list)', () => {
        // Workouts in mixed or ascending order
        const workoutsAsc = [
            {
                id: 1,
                created_at: '2026-10-23T10:00:00Z',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 90,
                reps: 8,
            },
            {
                id: 2,
                created_at: '2026-10-23T10:10:00Z',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 100,
                reps: 6,
            },
            {
                id: 3,
                created_at: '2026-10-23T10:20:00Z',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 105,
                reps: 4,
            },
        ]

        const grouped = groupWorkouts(workoutsAsc)
        const benchSets = grouped['2026-10-23']['Chest']['Bench Press']

        // Newest set (id: 3) should be first
        expect(benchSets[0].id).toBe(3)
        expect(benchSets[0].weight).toBe(105)
        expect(benchSets[1].id).toBe(2)
        expect(benchSets[1].weight).toBe(100)
        expect(benchSets[2].id).toBe(1)
        expect(benchSets[2].weight).toBe(90)
    })
})

describe('TodaySummaryBar Component', () => {
    test('renders today load, last week average, and progress bar', () => {
        render(
            <TodaySummaryBar
                todayLoad={1200}
                prevWeekAvg={1500}
                toGoToday={300}
            />,
        )

        expect(screen.getByText(/Today Load:/i)).toBeInTheDocument()
        expect(screen.getByText(/Last Week Avg:/i)).toBeInTheDocument()
        expect(screen.getByText(/Daily Target Progress/i)).toBeInTheDocument()
        expect(screen.getByText(/80%/i)).toBeInTheDocument()
        expect(screen.getByText(/300 kg/i)).toBeInTheDocument()
    })

    test('shows Beat Last Week and positive badge when daily target is exceeded', () => {
        const { container } = render(
            <TodaySummaryBar
                todayLoad={1800}
                prevWeekAvg={1500}
                toGoToday={-300}
            />,
        )

        expect(screen.getByText(/Beat Last Week/i)).toBeInTheDocument()
        expect(screen.getByText(/\+300 kg/i)).toBeInTheDocument()
        expect(container.querySelector('.goal-reached')).toBeInTheDocument()
        expect(container.querySelector('.positive')).toBeInTheDocument()
    })
})

describe('ExerciseCard Component', () => {
    test('renders numbered sets and badges', () => {
        const sets = [
            { id: 1, reps: 10, weight: 80, exercise_id: 'ex-1' },
            { id: 2, reps: 8, weight: 100, exercise_id: 'ex-1' },
        ]
        const workouts = [
            { id: 10, exercise_id: 'ex-1', weight: 90, reps: 5, created_at: '2026-10-01' },
        ]

        render(
            <ExerciseCard
                name="Bench Press"
                sets={sets}
                exKey="2026-10-23-Chest-Bench Press"
                workouts={workouts}
                hideDate={true}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        expect(screen.getByText('Set 1')).toBeInTheDocument()
        expect(screen.getByText('Set 2')).toBeInTheDocument()
        // Set 2 has weight 100, which beats previous max of 90 -> New PR!
        expect(screen.getByText(/^PR$/i)).toBeInTheDocument()
    })

    test('badge bug regression: 4 sets of same weight do NOT all get PR badges', () => {
        const fourSets = [
            { id: 1, reps: 11, weight: 20, exercise_id: 'ex-2', created_at: '2026-10-23T10:00:00Z' },
            { id: 2, reps: 15, weight: 20, exercise_id: 'ex-2', created_at: '2026-10-23T10:05:00Z' }, // best set
            { id: 3, reps: 11, weight: 20, exercise_id: 'ex-2', created_at: '2026-10-23T10:10:00Z' },
            { id: 4, reps: 14, weight: 20, exercise_id: 'ex-2', created_at: '2026-10-23T10:15:00Z' },
        ]
        const priorWorkouts = [
            { id: 99, exercise_id: 'ex-2', weight: 15, reps: 10, created_at: '2026-10-01T10:00:00Z' },
        ]

        render(
            <ExerciseCard
                name="Dumbbell Curl"
                sets={fourSets}
                exKey="2026-10-23-Arms-Dumbbell Curl"
                workouts={[...priorWorkouts, ...fourSets]}
                hideDate={true}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        // All 4 sets must be rendered with set numbers
        expect(screen.getByText('Set 1')).toBeInTheDocument()
        expect(screen.getByText('Set 2')).toBeInTheDocument()
        expect(screen.getByText('Set 3')).toBeInTheDocument()
        expect(screen.getByText('Set 4')).toBeInTheDocument()

        // Only ONE PR badge should appear across all 4 sets (on Set 2)
        const prBadges = screen.getAllByText(/^PR$/i)
        expect(prBadges).toHaveLength(1)
    })

    test('no PR badge is rendered if current sets do not beat prior max', () => {
        const fourSets = [
            { id: 1, reps: 11, weight: 20, exercise_id: 'ex-3', created_at: '2026-10-23T10:00:00Z' },
            { id: 2, reps: 15, weight: 20, exercise_id: 'ex-3', created_at: '2026-10-23T10:05:00Z' },
            { id: 3, reps: 11, weight: 20, exercise_id: 'ex-3', created_at: '2026-10-23T10:10:00Z' },
            { id: 4, reps: 14, weight: 20, exercise_id: 'ex-3', created_at: '2026-10-23T10:15:00Z' },
        ]
        const priorWorkouts = [
            { id: 99, exercise_id: 'ex-3', weight: 20, reps: 15, created_at: '2026-10-01T10:00:00Z' },
        ]

        render(
            <ExerciseCard
                name="Dumbbell Curl"
                sets={fourSets}
                exKey="2026-10-23-Arms-Dumbbell Curl"
                workouts={[...priorWorkouts, ...fourSets]}
                hideDate={true}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        expect(screen.queryByText(/^PR$/i)).not.toBeInTheDocument()
        expect(screen.queryByText(/^1RM PR$/i)).not.toBeInTheDocument()
    })

    test('no PR badge is rendered on initial workout for an exercise', () => {
        const initialSets = [
            { id: 1, reps: 10, weight: 20, exercise_id: 'ex-4', created_at: '2026-10-23T10:00:00Z' },
            { id: 2, reps: 10, weight: 20, exercise_id: 'ex-4', created_at: '2026-10-23T10:05:00Z' },
        ]

        render(
            <ExerciseCard
                name="Tricep Extension"
                sets={initialSets}
                exKey="2026-10-23-Arms-Tricep Extension"
                workouts={[...initialSets]}
                hideDate={true}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        expect(screen.queryByText(/^PR$/i)).not.toBeInTheDocument()
    })

    test('renders sparkline when exercise has 2 or more sessions', () => {
        const historySets = [
            { id: 1, reps: 10, weight: 50, exercise_id: 'ex-5', created_at: '2026-10-01T10:00:00Z' },
            { id: 2, reps: 10, weight: 60, exercise_id: 'ex-5', created_at: '2026-10-15T10:00:00Z' },
        ]
        const todaySets = [
            { id: 3, reps: 10, weight: 65, exercise_id: 'ex-5', created_at: '2026-10-23T10:00:00Z' },
        ]

        const { container } = render(
            <ExerciseCard
                name="Shoulder Press"
                sets={todaySets}
                exKey="2026-10-23-Shoulders-Shoulder Press"
                workouts={[...historySets, ...todaySets]}
                hideDate={true}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        expect(container.querySelector('.exercise-sparkline')).toBeInTheDocument()
    })

    test('requires two-tap confirmation before deleting and supports quick repeat', () => {
        const onDelete = jest.fn()
        const onQuickRepeat = jest.fn()
        const sets = [
            { id: 101, reps: 8, weight: 90, exercise_id: 'ex-1' },
        ]

        render(
            <ExerciseCard
                name="Bench Press"
                sets={sets}
                exKey="2026-10-23-Chest-Bench Press"
                workouts={sets}
                hideDate={true}
                onEdit={jest.fn()}
                onDelete={onDelete}
                onQuickRepeat={onQuickRepeat}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        // First tap switches Delete -> Confirm? without deleting yet
        fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(onDelete).not.toHaveBeenCalled()
        const confirmBtn = screen.getByRole('button', { name: 'Confirm?' })
        fireEvent.click(confirmBtn)
        expect(onDelete).toHaveBeenCalledWith(101)

        // Quick repeat calls onQuickRepeat with latest set
        fireEvent.click(screen.getByRole('button', { name: /\+1 Set \(8 × 90 kg\)/i }))
        expect(onQuickRepeat).toHaveBeenCalledWith(sets[0])
    })

    test('renders Beat Last Session progress on today ExerciseCard', () => {
        const todayStr = toLocalYMD(new Date())
        const workouts = [
            { id: 1, ymd: '2026-10-01', exercise_id: 'ex-1', weight: 80, reps: 10 }, // 800 prior session
            { id: 2, ymd: todayStr, exercise_id: 'ex-1', weight: 100, reps: 10 }, // 1000 today
        ]

        render(
            <ExerciseCard
                name="Bench Press"
                sets={[workouts[1]]}
                exKey={`${todayStr}-Chest-Bench Press`}
                workouts={workouts}
                hideDate={true}
                onEdit={jest.fn()}
                onDelete={jest.fn()}
                openPR={{}}
                setOpenPR={jest.fn()}
                collapsed={false}
                onToggle={jest.fn()}
            />,
        )

        expect(screen.getByText(/Beat last session \(\+200 kg\)/i)).toBeInTheDocument()
    })
})

describe('WorkoutList History Filter and Pagination', () => {
    test('filters history by search term and muscle type and resets cleanly', () => {
        const workouts = [
            {
                id: 1,
                ymd: '2026-10-23',
                exercise_id: 'ex-1',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 100,
                reps: 5,
            },
            {
                id: 2,
                ymd: '2026-10-22',
                exercise_id: 'ex-2',
                exercises: { type: 'Back', name: 'Lat Pulldown' },
                weight: 70,
                reps: 10,
            },
        ]

        render(<WorkoutList workouts={workouts} hideDate={false} />)

        expect(screen.getByText('Bench Press')).toBeInTheDocument()
        expect(screen.getByText('Lat Pulldown')).toBeInTheDocument()

        const searchInput = screen.getByLabelText(/Search workout history/i)
        fireEvent.change(searchInput, { target: { value: 'lat' } })

        expect(screen.queryByText('Bench Press')).not.toBeInTheDocument()
        expect(screen.getByText('Lat Pulldown')).toBeInTheDocument()
        expect(screen.getByText(/Showing 1 set across 1 day/i)).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
        expect(screen.getByText('Bench Press')).toBeInTheDocument()

        const typeSelect = screen.getByLabelText(/Filter by muscle group/i)
        fireEvent.change(typeSelect, { target: { value: 'Chest' } })
        expect(screen.getByText('Bench Press')).toBeInTheDocument()
        expect(screen.queryByText('Lat Pulldown')).not.toBeInTheDocument()
    })

    test('paginates history days beyond 14 and expands on Show more', () => {
        const workouts = Array.from({ length: 16 }, (_, i) => {
            const day = String(i + 1).padStart(2, '0')
            return {
                id: i + 1,
                ymd: `2026-10-${day}`,
                exercise_id: 'ex-1',
                exercises: { type: 'Chest', name: 'Bench Press' },
                weight: 80,
                reps: 8,
            }
        })

        render(<WorkoutList workouts={workouts} hideDate={false} />)

        // Most recent 14 days shown (2026-10-16 down to 2026-10-03), 2 older days hidden
        expect(screen.getByText(/2026-10-16/)).toBeInTheDocument()
        expect(screen.queryByText(/2026-10-01/)).not.toBeInTheDocument()

        const showMoreBtn = screen.getByRole('button', {
            name: /Show more \(2 older days\)/i,
        })
        fireEvent.click(showMoreBtn)

        expect(screen.getByText(/2026-10-01/)).toBeInTheDocument()
    })
})
