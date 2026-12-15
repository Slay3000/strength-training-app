import { useState, useEffect, useRef } from 'react'
import './RestTimer.css'

const PRESETS = [60, 90, 120, 180]

function formatTime(totalSeconds) {
    const safe = Math.max(0, totalSeconds)
    const mins = Math.floor(safe / 60)
    const secs = safe % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function loadStoredDuration() {
    const raw = Number(localStorage.getItem('rest_timer_duration'))
    return PRESETS.includes(raw) ? raw : 90
}

function loadStoredAutoStart() {
    return localStorage.getItem('rest_timer_auto') === 'true'
}

export default function RestTimer({ triggerKey = 0 }) {
    const [duration, setDuration] = useState(loadStoredDuration)
    const [secondsLeft, setSecondsLeft] = useState(loadStoredDuration)
    const [running, setRunning] = useState(false)
    const [finished, setFinished] = useState(false)
    const [autoStart, setAutoStart] = useState(loadStoredAutoStart)
    const [expanded, setExpanded] = useState(false)

    const prevTriggerRef = useRef(triggerKey)

    // Auto-start countdown when a set is logged
    useEffect(() => {
        if (triggerKey !== prevTriggerRef.current) {
            prevTriggerRef.current = triggerKey
            if (autoStart) {
                setSecondsLeft(duration)
                setFinished(false)
                setRunning(true)
                setExpanded(true)
            }
        }
    }, [triggerKey, autoStart, duration])

    // Countdown tick
    useEffect(() => {
        if (!running) return
        const interval = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    setRunning(false)
                    setFinished(true)
                    return 0
                }
                return prev - 1
            })
        }, 1000)

        return () => clearInterval(interval)
    }, [running])

    const handleSelectPreset = (sec) => {
        setDuration(sec)
        localStorage.setItem('rest_timer_duration', String(sec))
        setSecondsLeft(sec)
        setFinished(false)
        setRunning(true)
    }

    const handleToggleRun = () => {
        if (finished || secondsLeft === 0) {
            setSecondsLeft(duration)
            setFinished(false)
            setRunning(true)
            return
        }
        setRunning((prev) => !prev)
    }

    const handleAdd15 = () => {
        setFinished(false)
        setSecondsLeft((prev) => prev + 15)
    }

    const handleReset = () => {
        setRunning(false)
        setFinished(false)
        setSecondsLeft(duration)
    }

    const handleToggleAuto = (checked) => {
        setAutoStart(checked)
        localStorage.setItem('rest_timer_auto', String(checked))
    }

    const activeTotal = Math.max(duration, secondsLeft, 1)
    const progressPct = Math.round(((activeTotal - secondsLeft) / activeTotal) * 100)

    return (
        <div
            className={`rest-timer-card${running ? ' is-running' : ''}${
                finished ? ' is-finished' : ''
            }`}
        >
            <div className="rest-timer-top">
                <button
                    type="button"
                    className="rest-timer-summary-btn"
                    onClick={() => setExpanded((p) => !p)}
                    aria-expanded={expanded}
                >
                    <span className="rest-timer-title">Rest Timer</span>
                    <span className="rest-timer-clock">
                        {finished ? 'Rest complete' : formatTime(secondsLeft)}
                    </span>
                </button>

                <div className="rest-timer-quick-actions">
                    <button
                        type="button"
                        className="rest-btn rest-btn-primary"
                        onClick={handleToggleRun}
                    >
                        {running
                            ? 'Pause'
                            : finished
                              ? 'Restart'
                              : secondsLeft < duration
                                ? 'Resume'
                                : 'Start'}
                    </button>
                    <button
                        type="button"
                        className="rest-btn"
                        onClick={handleAdd15}
                    >
                        +15s
                    </button>
                    {(running || finished || secondsLeft !== duration) && (
                        <button
                            type="button"
                            className="rest-btn"
                            onClick={handleReset}
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {(running || finished) && (
                <div className="rest-timer-progress-track">
                    <div
                        className="rest-timer-progress-fill"
                        style={{
                            width: `${finished ? 100 : Math.min(100, progressPct)}%`,
                        }}
                    />
                </div>
            )}

            {expanded && (
                <div className="rest-timer-controls">
                    <div className="rest-presets">
                        {PRESETS.map((sec) => (
                            <button
                                key={sec}
                                type="button"
                                className={`rest-preset-btn${
                                    duration === sec ? ' active' : ''
                                }`}
                                onClick={() => handleSelectPreset(sec)}
                            >
                                {sec}s
                            </button>
                        ))}
                    </div>

                    <label className="rest-auto-toggle">
                        <input
                            type="checkbox"
                            checked={autoStart}
                            onChange={(e) => handleToggleAuto(e.target.checked)}
                        />
                        Auto-start on log
                    </label>
                </div>
            )}
        </div>
    )
}
