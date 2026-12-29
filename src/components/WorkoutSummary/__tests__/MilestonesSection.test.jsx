import { render, screen } from '@testing-library/react'
import MilestonesSection from '../MilestonesSection'

describe('MilestonesSection Component', () => {
    test('renders lifetime tonnage, next milestone, and recent PRs', () => {
        const now = new Date()
        const oldDate = new Date(now)
        oldDate.setDate(now.getDate() - 40)

        const workouts = [
            {
                id: 1,
                exercise_id: 'ex-1',
                created_at: oldDate.toISOString(),
                exercises: { name: 'Squat' },
                weight: 100,
                reps: 5,
            },
            {
                id: 2,
                exercise_id: 'ex-1',
                created_at: now.toISOString(),
                exercises: { name: 'Squat' },
                weight: 120,
                reps: 5,
            },
        ]

        render(<MilestonesSection workouts={workouts} />)

        expect(screen.getByText(/Milestones & Recent PRs/i)).toBeInTheDocument()
        expect(screen.getByText(/1,100 kg/)).toBeInTheDocument()
        expect(screen.getByText(/Recent PRs \(Last 30 Days\)/i)).toBeInTheDocument()
        expect(screen.getByText('120 kg')).toBeInTheDocument()
        expect(screen.getByText(/\+20 kg/)).toBeInTheDocument()
    })
})
