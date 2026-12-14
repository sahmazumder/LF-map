export type Rating = 'far_below' | 'below' | 'met' | 'exceeded' | 'far_exceeded'

export const RATINGS: { value: Rating; label: string; phrase: string }[] = [
  { value: 'far_below', label: 'Far below', phrase: 'fell far below expectations' },
  { value: 'below', label: 'Below', phrase: 'fell below expectations' },
  { value: 'met', label: 'Met', phrase: 'met expectations' },
  { value: 'exceeded', label: 'Exceeded', phrase: 'exceeded expectations' },
  { value: 'far_exceeded', label: 'Far exceeded', phrase: 'far exceeded expectations' },
]

export type FeedbackDraft = {
  rating: Rating | null
  notes: string
  firstTimeFix: 'yes' | 'no' | null
}

export type Feedback = FeedbackDraft & {
  submittedAt: number // first submission; the 7-day edit window starts here
  editedAt: number // last save
}

export const EMPTY_DRAFT: FeedbackDraft = { rating: null, notes: '', firstTimeFix: null }

export const FEEDBACK_WINDOW_DAYS = 7
export const DAY_MS = 24 * 60 * 60 * 1000

export const isBlank = (d: FeedbackDraft) => !d.rating && !d.notes.trim() && !d.firstTimeFix

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
