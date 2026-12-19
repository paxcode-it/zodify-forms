import { render } from '@testing-library/react'
import { SignUpForm } from '../src/zodify-forms/SignUpForm'
import { describeSchemaForm } from './scenario'

describeSchemaForm('zodify-forms', onSubmit =>
  render(<SignUpForm onSubmit={onSubmit} />)
)
