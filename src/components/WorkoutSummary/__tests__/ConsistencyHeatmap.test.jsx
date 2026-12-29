import { render, screen, fireEvent } from '@testing-library/react'
import ConsistencyHeatmap from '../ConsistencyHeatmap'
import { toLocalYMD } from '../../../utils/dateUtils'

describe('ConsistencyHeatmap Component', () => {
    test('calculates active days and weekly streak accurately', () => {
        const today = new Date()
        const todayYMD = toLocalYMD(today)
        const lastWeekDate = new Date(today)
        lastWeekDate.setDate(today.getDate() - 7)
        const lastWeekYMD = toLocalYMD(lastWeekDate)

        const workouts = [
            { id: 1, ymd: todayYMD, weight: 100, reps: 10 }, // 1000 kg today
            { id: 2, ymd: todayYMD, weight: 80, reps: 10 },  // +800 kg today = 1800 kg, 2 sets
            { id: 3, ymd: lastWeekYMD, weight: 100, reps: 5 }, // 500 kg last week
        ]

        render(<ConsistencyHeatmap workouts={workouts} weeklyGoal={2} />)

        expect(screen.getByText(/Consistency \(Last 12 Weeks\)/i)).toBeInTheDocument()
        expect(screen.getByText('1/2')).toBeInTheDocument() // Week Goal
        expect(screen.getByText('2w')).toBeInTheDocument()
        expect(screen.getByText('2')).toBeInTheDocument() // 2 active days
        expect(screen.getByText(/1,800 kg across 2 sets/i)).toBeInTheDocument()
    })

    test('updates detail readout when clicking a rest day cell', () => {
        const today = new Date()
        const yesterday = new Date(today)
        yesterday.setDate(today.getDate() - 1)
        const yesterdayYMD = toLocalYMD(yesterday)

        render(<ConsistencyHeatmap workouts={[]} />)

        const cell = screen.getByRole('button', {
            name: new RegExp(`${yesterdayYMD}: 0 sets`, 'i'),
        })
        fireEvent.click(cell)

        expect(screen.getByText(/Rest day/i)).toBeInTheDocument()
    })
})
