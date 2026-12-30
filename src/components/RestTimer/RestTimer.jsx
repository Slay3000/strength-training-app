import { useState, useEffect, useRef, useCallback } from 'react'
import './RestTimer.css'

const PRESETS = [60, 90, 120, 180]
const STORAGE_DURATION_KEY = 'rest_timer_duration'
const STORAGE_AUTO_KEY = 'rest_timer_auto'
const STORAGE_WAKE_LOCK_KEY = 'rest_timer_wake_lock'
const STORAGE_END_TIME_KEY = 'rest_timer_end_time'

function formatTime(totalSeconds) {
    const safe = Math.max(0, totalSeconds)
    const mins = Math.floor(safe / 60)
    const secs = safe % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function loadStoredDuration() {
    const raw = Number(localStorage.getItem(STORAGE_DURATION_KEY))
    return PRESETS.includes(raw) ? raw : 90
}

function loadStoredAutoStart() {
    return localStorage.getItem(STORAGE_AUTO_KEY) === 'true'
}

function loadStoredWakeLock() {
    return localStorage.getItem(STORAGE_WAKE_LOCK_KEY) === 'true'
}

function loadStoredEndTime() {
    const raw = Number(localStorage.getItem(STORAGE_END_TIME_KEY))
    if (!raw || Number.isNaN(raw)) return null
    if (raw <= Date.now()) {
        localStorage.removeItem(STORAGE_END_TIME_KEY)
        return null
    }
    return raw
}

function getAudioContext(existingCtx) {
    if (existingCtx) return existingCtx
    const AudioCtx =
        typeof window !== 'undefined' &&
        (window.AudioContext || window.webkitAudioContext)
    return AudioCtx ? new AudioCtx() : null
}

function unlockAudioContext(audioCtxRef) {
    try {
        const ctx = getAudioContext(audioCtxRef.current)
        if (!ctx) return
        audioCtxRef.current = ctx
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            ctx.resume().catch(() => {})
        }
        if (typeof ctx.createBuffer === 'function') {
            const buffer = ctx.createBuffer(1, 1, 22050)
            const source = ctx.createBufferSource()
            source.buffer = buffer
            source.connect(ctx.destination)
            source.start(0)
        }
    } catch {
        // Ignore audio unlock errors
    }
}

function notifyTimerComplete(audioCtxRef) {
    let vibrated = false
    try {
        if (
            typeof navigator !== 'undefined' &&
            typeof navigator.vibrate === 'function'
        ) {
            vibrated = navigator.vibrate([250, 120, 250, 120, 400]) !== false
        }
    } catch {
        // Ignore vibration errors on unsupported environments
    }

    try {
        const ctx = getAudioContext(audioCtxRef?.current)
        if (!ctx) return vibrated
        if (audioCtxRef) audioCtxRef.current = ctx
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            ctx.resume().catch(() => {})
        }

        const playTone = (freq, startOffset, durationSec) => {
            const osc = ctx.createOscillator()
            const gain = ctx.createGain()
            osc.type = 'sine'
            osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset)
            gain.gain.setValueAtTime(0.22, ctx.currentTime + startOffset)
            gain.gain.exponentialRampToValueAtTime(
                0.001,
                ctx.currentTime + startOffset + durationSec,
            )
            osc.connect(gain)
            gain.connect(ctx.destination)
            osc.start(ctx.currentTime + startOffset)
            osc.stop(ctx.currentTime + startOffset + durationSec)
        }

        playTone(880, 0, 0.2)
        playTone(1046.5, 0.24, 0.3)
    } catch {
        // Ignore audio errors when autoplay/AudioContext is blocked
    }

    return vibrated
}

export default function RestTimer({ triggerKey = 0 }) {
    const initialEndTime = useRef(loadStoredEndTime())
    const [duration, setDuration] = useState(loadStoredDuration)
    const [secondsLeft, setSecondsLeft] = useState(() => {
        if (initialEndTime.current) {
            return Math.max(
                1,
                Math.ceil((initialEndTime.current - Date.now()) / 1000),
            )
        }
        return loadStoredDuration()
    })
    const [running, setRunning] = useState(() => Boolean(initialEndTime.current))
    const [finished, setFinished] = useState(false)
    const [autoStart, setAutoStart] = useState(loadStoredAutoStart)
    const [keepAwake, setKeepAwake] = useState(loadStoredWakeLock)
    const [expanded, setExpanded] = useState(false)

    const endTimeRef = useRef(initialEndTime.current)
    const prevTriggerRef = useRef(triggerKey)
    const completedFiredRef = useRef(false)
    const wakeLockRef = useRef(null)
    const audioCtxRef = useRef(null)

    const supportsVibrate =
        typeof navigator !== 'undefined' &&
        typeof navigator.vibrate === 'function'

    const startWithSeconds = useCallback((secs) => {
        unlockAudioContext(audioCtxRef)
        const safeSecs = Math.max(1, secs)
        const targetEnd = Date.now() + safeSecs * 1000
        endTimeRef.current = targetEnd
        completedFiredRef.current = false
        localStorage.setItem(STORAGE_END_TIME_KEY, String(targetEnd))
        setSecondsLeft(safeSecs)
        setFinished(false)
        setRunning(true)
    }, [])

    const syncRemaining = useCallback(() => {
        if (!endTimeRef.current) return
        const remainingMs = endTimeRef.current - Date.now()
        if (remainingMs <= 0) {
            endTimeRef.current = null
            localStorage.removeItem(STORAGE_END_TIME_KEY)
            setSecondsLeft(0)
            setRunning(false)
            setFinished(true)
            if (!completedFiredRef.current) {
                completedFiredRef.current = true
                notifyTimerComplete(audioCtxRef)
            }
            return
        }
        setSecondsLeft(Math.ceil(remainingMs / 1000))
    }, [])

    // Auto-start countdown when a set is logged
    useEffect(() => {
        if (triggerKey !== prevTriggerRef.current) {
            prevTriggerRef.current = triggerKey
            if (autoStart) {
                startWithSeconds(duration)
                setExpanded(true)
            }
        }
    }, [triggerKey, autoStart, duration, startWithSeconds])

    // Wall-clock countdown + screen-unlock/tab-focus resync
    useEffect(() => {
        if (!running) return

        syncRemaining()
        const interval = setInterval(syncRemaining, 250)

        const handleWake = () => {
            if (document.visibilityState === 'visible') {
                syncRemaining()
            }
        }

        document.addEventListener('visibilitychange', handleWake)
        window.addEventListener('focus', syncRemaining)

        return () => {
            clearInterval(interval)
            document.removeEventListener('visibilitychange', handleWake)
            window.removeEventListener('focus', syncRemaining)
        }
    }, [running, syncRemaining])

    // Screen Wake Lock while timer is running (prevents phone from locking mid-rest)
    useEffect(() => {
        let active = true

        const releaseWakeLock = async () => {
            if (wakeLockRef.current) {
                try {
                    await wakeLockRef.current.release()
                } catch {
                    // Ignore release errors
                }
                wakeLockRef.current = null
            }
        }

        const acquireWakeLock = async () => {
            if (
                !active ||
                !running ||
                !keepAwake ||
                typeof navigator === 'undefined' ||
                !navigator.wakeLock?.request
            ) {
                return
            }
            try {
                const sentinel = await navigator.wakeLock.request('screen')
                if (!active) {
                    await sentinel.release().catch(() => {})
                    return
                }
                wakeLockRef.current = sentinel
            } catch {
                // Ignore wake lock rejection (e.g. low battery or unsupported)
            }
        }

        if (running && keepAwake) {
            acquireWakeLock()
        } else {
            releaseWakeLock()
        }

        const handleVisibility = () => {
            if (
                document.visibilityState === 'visible' &&
                running &&
                keepAwake
            ) {
                acquireWakeLock()
            }
        }

        document.addEventListener('visibilitychange', handleVisibility)

        return () => {
            active = false
            document.removeEventListener('visibilitychange', handleVisibility)
            releaseWakeLock()
        }
    }, [running, keepAwake])

    const handleSelectPreset = (sec) => {
        setDuration(sec)
        localStorage.setItem(STORAGE_DURATION_KEY, String(sec))
        startWithSeconds(sec)
    }

    const handleToggleRun = () => {
        if (finished || secondsLeft === 0) {
            startWithSeconds(duration)
            return
        }
        if (running) {
            // Pause: capture exact remaining seconds and clear target timestamp
            const remaining = endTimeRef.current
                ? Math.max(1, Math.ceil((endTimeRef.current - Date.now()) / 1000))
                : secondsLeft
            endTimeRef.current = null
            localStorage.removeItem(STORAGE_END_TIME_KEY)
            setSecondsLeft(remaining)
            setRunning(false)
        } else {
            startWithSeconds(secondsLeft)
        }
    }

    const handleAdd15 = () => {
        setFinished(false)
        completedFiredRef.current = false
        if (running && endTimeRef.current) {
            endTimeRef.current += 15000
            localStorage.setItem(
                STORAGE_END_TIME_KEY,
                String(endTimeRef.current),
            )
            syncRemaining()
        } else {
            setSecondsLeft((prev) => prev + 15)
        }
    }

    const handleReset = () => {
        endTimeRef.current = null
        completedFiredRef.current = false
        localStorage.removeItem(STORAGE_END_TIME_KEY)
        setRunning(false)
        setFinished(false)
        setSecondsLeft(duration)
    }

    const handleToggleAuto = (checked) => {
        setAutoStart(checked)
        localStorage.setItem(STORAGE_AUTO_KEY, String(checked))
    }

    const handleToggleWakeLock = (checked) => {
        setKeepAwake(checked)
        localStorage.setItem(STORAGE_WAKE_LOCK_KEY, String(checked))
    }

    const activeTotal = Math.max(duration, secondsLeft, 1)
    const progressPct = Math.round(
        ((activeTotal - secondsLeft) / activeTotal) * 100,
    )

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

                    <div className="rest-toggles">
                        <label className="rest-auto-toggle">
                            <input
                                type="checkbox"
                                checked={autoStart}
                                onChange={(e) =>
                                    handleToggleAuto(e.target.checked)
                                }
                            />
                            Auto-start on log
                        </label>

                        <label className="rest-auto-toggle">
                            <input
                                type="checkbox"
                                checked={keepAwake}
                                onChange={(e) =>
                                    handleToggleWakeLock(e.target.checked)
                                }
                            />
                            Keep screen awake
                        </label>

                        <button
                            type="button"
                            className="rest-btn"
                            onClick={() => {
                                unlockAudioContext(audioCtxRef)
                                notifyTimerComplete(audioCtxRef)
                            }}
                        >
                            Test Alert
                        </button>
                    </div>

                    {!supportsVibrate && (
                        <div className="rest-vibrate-note">
                            Vibration is unsupported on this browser (such as iOS Safari); sound chime will play instead.
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
