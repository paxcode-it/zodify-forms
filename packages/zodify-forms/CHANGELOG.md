# zodify-forms

## 0.2.0

### Minor Changes

- [#15](https://github.com/paxcode-it/zodify-forms/pull/15) [`af110bc`](https://github.com/paxcode-it/zodify-forms/commit/af110bc55355a9639a7491f62f7b53481bf431da) Thanks [@wojtekKrol](https://github.com/wojtekKrol)! - Typing no longer renders anything. String, number and date fields are not controlled any more: React Hook Form reads and writes their inputs, and a field renders only when its message changes. `<input {...field} />` keeps working, because `value` is left out of the spread. A component that reads `field.value` gets the current value and renders on every change, as before.

  The slots returned by `useForm` are memoized. When the component that owns the form renders again, fields whose props did not change are left alone, which also removes a second render of every field when the form mounts.

## 0.1.1

### Patch Changes

- [#13](https://github.com/paxcode-it/zodify-forms/pull/13) [`96deeeb`](https://github.com/paxcode-it/zodify-forms/commit/96deeeb12c9d4c0a593e007f642fd99c511a9ac4) Thanks [@wojtekKrol](https://github.com/wojtekKrol)! - The README no longer says that the package is not on npm.
