import { render } from '@testing-library/react'
import { SchemaForm } from '../src/react/SchemaForm'
import { signupSchema } from '../src/schema'
import { describeSchemaForm } from './scenario'

describeSchemaForm('React', onSubmit =>
  render(<SchemaForm schema={signupSchema} onSubmit={onSubmit} />)
)
