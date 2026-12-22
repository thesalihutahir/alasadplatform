// Tells the server a comment was just posted, so administrators get a phone alert
// (Admin app). Fire and forget: the comment is already saved.
export function reportComment(parent, parentId, ref) {
    if (!ref?.id) return;
    try {
        fetch('/api/comment-alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parent, parentId, commentId: ref.id }),
            keepalive: true,
        }).catch(() => {});
    } catch { /* ignore */ }
}
