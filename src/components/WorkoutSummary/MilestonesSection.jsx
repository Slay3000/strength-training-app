import { useMemo } from 'react'
import { computeMilestonesAndPRs } from '../../utils/workoutStats'

export default function MilestonesSection({ workouts = [] }) {
    const {
        totalVolume,
        totalSets,
        nextMilestone,
        kgToNextMilestone,
        milestoneProgressPct,
        recentPRs,
        top30DayGains,
    } = useMemo(() => computeMilestonesAndPRs(workouts, 30), [workouts])

    return (
        <div className="summary-section milestones-section">
            <div className="milestones-header">
                <h2>Milestones & Recent PRs</h2>
                <span className="milestones-sets-badge">
                    {totalSets.toLocaleString()} total sets
                </span>
            </div>

            <div className="tonnage-card">
                <div className="tonnage-top">
                    <div>
                        <div className="tonnage-label">Lifetime Tonnage</div>
                        <div className="tonnage-value">
                            {totalVolume.toLocaleString()} kg
                        </div>
                    </div>
                    <div className="tonnage-next">
                        {kgToNextMilestone.toLocaleString()} kg to{' '}
                        {nextMilestone.toLocaleString()} kg
                    </div>
                </div>
                <div className="tonnage-track">
                    <div
                        className="tonnage-fill"
                        style={{ width: `${milestoneProgressPct}%` }}
                    />
                </div>
            </div>

            {recentPRs.length > 0 && (
                <div className="milestones-subblock">
                    <div className="milestones-subtitle">
                        Recent PRs (Last 30 Days)
                    </div>
                    <div className="milestones-list">
                        {recentPRs.map((pr, idx) => (
                            <div
                                key={`${pr.id || pr.exerciseName}-${idx}`}
                                className="milestone-row"
                            >
                                <span className="milestone-ex">
                                    {pr.exerciseName}
                                </span>
                                <span className="milestone-meta">
                                    <span className="milestone-badge">
                                        {pr.type}
                                    </span>
                                    <strong>{pr.value}</strong>
                                    <span className="milestone-delta">
                                        {pr.delta}
                                    </span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {top30DayGains.length > 0 && (
                <div className="milestones-subblock">
                    <div className="milestones-subtitle">
                        Top 30-Day 1RM Gains
                    </div>
                    <div className="milestones-list">
                        {top30DayGains.map((g) => (
                            <div
                                key={g.exerciseName}
                                className="milestone-row"
                            >
                                <span className="milestone-ex">
                                    {g.exerciseName}
                                </span>
                                <span className="milestone-meta">
                                    <span>
                                        {g.previousE1RM} → {g.currentE1RM} kg
                                    </span>
                                    <span className="milestone-delta">
                                        +{g.gain} kg
                                    </span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
