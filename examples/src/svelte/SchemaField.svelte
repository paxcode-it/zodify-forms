<!-- Renders one field node. Objects, arrays and unions render their children with this same component. -->
<script lang="ts">
import { type FieldNode, formValues } from 'zod-to-fields'
import { type Form, getAt, inputType, joinPath } from '../shared/form-state'
import SchemaField from './SchemaField.svelte'

type Props = { node: FieldNode; path: string; form: Form }

const { node, path, form }: Props = $props()

const id = $props.id()
const value = $derived(getAt(form.state, path))
const error = $derived(form.errors[path])
</script>

{#snippet alert()}
  {#if error}
    <p role="alert">{error}</p>
  {/if}
{/snippet}

{#if node.kind === 'object'}
  <fieldset>
    {#if node.label}
      <legend>{node.label}</legend>
    {/if}
    {#each node.fields as field (field.key)}
      <SchemaField node={field} path={joinPath(path, field.key)} {form} />
    {/each}
  </fieldset>
{:else if node.kind === 'union'}
  {@const discriminatorPath = joinPath(path, node.discriminator.key)}
  {@const selected = getAt(form.state, discriminatorPath)}
  {@const variant = node.variants.find(({ value }) => value === selected)}
  <fieldset>
    {#if node.label}
      <legend>{node.label}</legend>
    {/if}
    <!--
      Choosing a variant replaces the whole value of the union, so fields of
      the previous variant do not linger in the state.
    -->
    <SchemaField
      node={node.discriminator}
      path={discriminatorPath}
      form={{
        ...form,
        setValue: (_path, next) =>
          form.setValue(
            path,
            formValues(node, { [node.discriminator.key]: next })
          ),
      }}
    />
    {#each variant?.fields ?? [] as field (field.key)}
      <SchemaField node={field} path={joinPath(path, field.key)} {form} />
    {/each}
  </fieldset>
{:else if node.kind === 'array'}
  {@const rows = (value as unknown[] | undefined) ?? []}
  {@const element = node.element}
  <fieldset>
    <legend>{node.label}</legend>
    {#each rows as _row, index (index)}
      {@const rowPath = joinPath(path, index)}
      <div>
        {#if element.kind === 'object'}
          {#each element.fields as field (field.key)}
            <SchemaField
              node={field}
              path={joinPath(rowPath, field.key)}
              {form}
            />
          {/each}
        {:else}
          <SchemaField node={element} path={rowPath} {form} />
        {/if}
        <button
          type="button"
          onclick={() =>
            form.setValue(
              path,
              rows.filter((_other, other) => other !== index)
            )}
        >
          Remove
        </button>
      </div>
    {/each}
    <button
      type="button"
      onclick={() => form.setValue(path, [...rows, formValues(element)])}
    >
      Add
    </button>
    {@render alert()}
  </fieldset>
{:else if node.kind === 'boolean'}
  <div>
    <input
      {id}
      name={path}
      type="checkbox"
      checked={value === true}
      onchange={event => form.setValue(path, event.currentTarget.checked)}
    />
    <label for={id}>{node.label}</label>
    {@render alert()}
  </div>
{:else if node.kind === 'enum'}
  <!--
    Option values can be numbers or booleans, while a <select> only knows
    text, so options are matched by the text of their value.
  -->
  <div>
    <label for={id}>{node.label}</label>
    <select
      {id}
      name={path}
      value={String(value ?? '')}
      aria-invalid={error ? true : undefined}
      onchange={event =>
        form.setValue(
          path,
          node.options.find(
            option => String(option.value) === event.currentTarget.value
          )?.value
        )}
    >
      {#if !node.required}
        <option value="">—</option>
      {/if}
      {#each node.options as option (option.value)}
        <option value={String(option.value)}>{option.label}</option>
      {/each}
    </select>
    {@render alert()}
  </div>
{:else if node.kind === 'file'}
  <!-- A file input cannot be given a value, so it only reports changes. -->
  <div>
    <label for={id}>{node.label}</label>
    <input
      {id}
      name={path}
      type="file"
      accept={node.accept?.join(',')}
      aria-invalid={error ? true : undefined}
      onchange={event => form.setValue(path, event.currentTarget.files?.[0])}
    />
    {@render alert()}
  </div>
{:else}
  <div>
    <label for={id}>{node.label}</label>
    <input
      {id}
      name={path}
      type={inputType(node)}
      value={String(value ?? '')}
      placeholder={node.meta.placeholder}
      aria-required={node.required}
      aria-invalid={error ? true : undefined}
      oninput={event => form.setValue(path, event.currentTarget.value)}
    />
    {@render alert()}
  </div>
{/if}
