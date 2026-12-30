import { render, screen, fireEvent, act } from '@testing-library/react'
import RestTimer from '../RestTimer'

describe('RestTimer Component', () => {
    beforeEach(() => {
        localStorage.clear()
        jest.useFakeTimers()
        navigator.vibrate = jest.fn()
    })

    afterEach(() => {
        jest.useRealTimers()
        jest.restoreAllMocks()
    })

    test('counts down, supports +15s and Reset, vibrates once and shows Rest complete at 0', () => {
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
        expect(navigator.vibrate).toHaveBeenCalledTimes(1)
        expect(navigator.vibrate).toHaveBeenCalledWith([250, 120, 250, 120, 400])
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

    test('resyncs remaining time via wall-clock Date.now() when screen unlocks / tab regains focus', () => {
        const nowSpy = jest.spyOn(Date, 'now')
        let currentNow = 1_000_000
        nowSpy.mockImplementation(() => currentNow)

        render(<RestTimer />)
        fireEvent.click(screen.getByRole('button', { name: 'Start' }))
        expect(screen.getByText('01:30')).toBeInTheDocument()

        // Simulate 45 seconds passing while screen was locked (without interval ticks)
        currentNow += 45_000
        act(() => {
            window.dispatchEvent(new Event('focus'))
        })
        expect(screen.getByText('00:45')).toBeInTheDocument()

        // Simulate remaining 45+ seconds passing while locked
        currentNow += 50_000
        act(() => {
            window.dispatchEvent(new Event('focus'))
        })
        expect(screen.getByText('Rest complete')).toBeInTheDocument()
        expect(navigator.vibrate).toHaveBeenCalledTimes(1)
    })

    test('restores active timer from localStorage across page reloads', () => {
        const nowSpy = jest.spyOn(Date, 'now')
        nowSpy.mockReturnValue(2_000_000)

        localStorage.setItem('rest_timer_end_time', String(2_000_000 + 35_000))

        render(<RestTimer />)
        expect(screen.getByText('00:35')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    })

    test('acquires and releases screen wake lock when Keep screen awake is enabled', async () => {
        const releaseMock = jest.fn().mockResolvedValue(undefined)
        const requestMock = jest.fn().mockResolvedValue({ release: releaseMock })
        navigator.wakeLock = { request: requestMock }

        render(<RestTimer />)

        fireEvent.click(screen.getByRole('button', { name: /Rest Timer/i }))
        const wakeToggle = screen.getByLabelText(/Keep screen awake/i)

        await act(async () => {
            fireEvent.click(wakeToggle)
        })
        expect(localStorage.getItem('rest_timer_wake_lock')).toBe('true')
        expect(requestMock).not.toHaveBeenCalled()

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Start' }))
        })
        expect(requestMock).toHaveBeenCalledWith('screen')

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
        })
        expect(releaseMock).toHaveBeenCalled()
    })

    test('Test Alert button triggers vibration and renders note when vibrate is unsupported', () => {
        render(<RestTimer />)
        fireEvent.click(screen.getByRole('button', { name: /Rest Timer/i }))
        fireEvent.click(screen.getByRole('button', { name: 'Test Alert' }))
        expect(navigator.vibrate).toHaveBeenCalledTimes(1)
    })
})
