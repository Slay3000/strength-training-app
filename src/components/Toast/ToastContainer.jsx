import './Toast.css'

export default function ToastContainer({ toasts = [], onDismiss }) {
    if (!toasts.length) return null

    return (
        <div className="toast-container" role="status" aria-live="polite">
            {toasts.map((toast) => (
                <div key={toast.id} className={`toast-item toast-${toast.type || 'info'}`}>
                    {toast.type === 'pr' && (
                        <span className="toast-pr-pill">PR</span>
                    )}
                    <span className="toast-message">{toast.message}</span>
                    <button
                        type="button"
                        className="toast-close"
                        onClick={() => onDismiss && onDismiss(toast.id)}
                        aria-label="Dismiss notification"
                    >
                        ×
                    </button>
                </div>
            ))}
        </div>
    )
}
