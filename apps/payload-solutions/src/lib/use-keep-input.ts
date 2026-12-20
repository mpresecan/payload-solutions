import { type FormEvent, startTransition, useEffect, useRef } from 'react'

/**
 * Keeps what the visitor typed when a form's server action comes back with an error.
 *
 * React 19 resets a `<form action>`'s uncontrolled fields as soon as the action settles, also
 * when it returns a validation error, so one mistyped address emptied the whole form. Calling
 * the action from `onSubmit` skips that reset. The form keeps its `action` prop as well: it is
 * what submits the form before the page has hydrated.
 *
 * Focus moves to the field the action complained about, so keyboard and screen reader users
 * land on the thing to fix.
 */
export function useKeepInput(action: (data: FormData) => void, state: { field?: string }) {
  const ref = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.field) ref.current?.querySelector<HTMLElement>(`[name="${CSS.escape(state.field)}"]`)?.focus()
  }, [state])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }

  return { ref, onSubmit }
}
