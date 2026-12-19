---
"zodify-forms": patch
---

The slots returned by `useForm` are memoized. When the component that owns the form renders again, fields whose props did not change are left alone, which also removes a second render of every field when the form mounts.
