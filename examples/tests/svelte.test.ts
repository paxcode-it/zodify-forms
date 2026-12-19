import { render } from '@testing-library/svelte'
import { signupSchema } from '../src/schema'
import SchemaForm from '../src/svelte/SchemaForm.svelte'
import { describeSchemaForm } from './scenario'

describeSchemaForm('Svelte', onSubmit =>
  render(SchemaForm, { schema: signupSchema, onSubmit })
)
