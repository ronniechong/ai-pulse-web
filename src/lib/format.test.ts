import { describe, expect, it } from 'vitest'
import { formatModelName } from './format'

describe('formatModelName', () => {
  it('strips the provider prefix and title-cases the model name', () => {
    expect(formatModelName('anthropic/claude-4.8-opus-20260528')).toBe('Claude 4.8 Opus')
  })

  it('drops an 8-digit trailing date suffix', () => {
    expect(formatModelName('deepseek/deepseek-v4-flash-20260731')).toBe('Deepseek V4 Flash')
  })

  it('uppercases short (<=3 char) alphabetic words like model-line acronyms', () => {
    expect(formatModelName('openai/gpt-5.6-sol')).toBe('GPT 5.6 SOL')
  })

  it('keeps a trailing endpoint-variant tag as a "(Label)" suffix instead of dropping it', () => {
    expect(formatModelName('mistralai/mistral-nemo:free')).toBe('Mistral Nemo (Free)')
  })

  it('formats a multi-word variant tag with each word capitalized', () => {
    expect(formatModelName('some/model:some_variant-tag')).toBe('Model (Some Variant Tag)')
  })

  it('handles a slug with no provider prefix', () => {
    expect(formatModelName('other')).toBe('Other')
  })
})
