import { render } from '@testing-library/vue'
import { signupSchema } from '../src/schema'
import SchemaForm from '../src/vue/SchemaForm.vue'
import { describeSchemaForm } from './scenario'

describeSchemaForm('Vue', onSubmit =>
  render(SchemaForm, { props: { schema: signupSchema, onSubmit } })
)
