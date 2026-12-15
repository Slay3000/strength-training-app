import { render, screen, fireEvent, act } from '@testing-library/react'
import RestTimer from '../RestTimer'

describe('RestTimer Component', () => {
    beforeEach(() => {
        localStorage.clear()
        jest.useFakeTimers()
    })

    afterEach(() => {
        jest.useRealTimers()
    })

    test('counts down, supports +15s and Reset, and shows Rest complete at 0', () => {
        render(<RestTimer />)

        expect(screen.getByText('01:30')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Start' }))
        expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()

        act(() => {
            jest.advanceTimersByTime(5000)
        })
        expect(screen.getByText('01:25')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '+15s' }))
        expect(screen.getByText('01:40')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
        expect(screen.getByText('01:30')).toBeInTheDocument()

        // Run to completion
        fireEvent.click(screen.getByRole('button', { name: 'Start' }))
        act(() => {
            jest.advanceTimersByTime(90000)
        })
        expect(screen.getByText('Rest complete')).toBeInTheDocument()
    })

    test('expands presets and auto-starts when triggerKey increments with autoStart enabled', () => {
        const { rerender } = render(<RestTimer triggerKey={0} />)

        // Expand options
        fireEvent.click(screen.getByRole('button', { name: /Rest Timer/i }))
        fireEvent.click(screen.getByRole('button', { name: '60s' }))
        expect(screen.getByText('01:00')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Pause' }))

        const autoCheckbox = screen.getByLabelText(/Auto-start on log/i)
        fireEvent.click(autoCheckbox)

        // Increment triggerKey as if a workout set was logged
        rerender(<RestTimer triggerKey={1} />)
        expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()

        act(() => {
            jest.advanceTimersByTime(2000)
        })
        expect(screen.getByText('00:58')).toBeInTheDocument()
    })
})
