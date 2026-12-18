import { createServerFn } from '@tanstack/react-start'
import { backendJson } from './backend'

/**
 * Feature flags of the website. Without an answer from the API it returns an
 * empty object, which leaves every feature on: the API refuses the switched-off
 * ones anyway.
 */
export const fetchFeatures = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    return (await backendJson<Record<string, boolean>>('features?platform=web', { anonymous: true })) ?? {}
  } catch {
    return {}
  }
})
