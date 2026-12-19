---
"zodify-forms": minor
---

Typing no longer renders anything. String, number and date fields are not controlled any more: React Hook Form reads and writes their inputs, and a field renders only when its message changes. `<input {...field} />` keeps working, because `value` is left out of the spread. A component that reads `field.value` gets the current value and renders on every change, as before.

The slots returned by `useForm` are memoized. When the component that owns the form renders again, fields whose props did not change are left alone, which also removes a second render of every field when the form mounts.
