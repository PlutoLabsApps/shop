import { isCheckoutEnabled, requireCheckoutConfig, requireLegalVersionConfiguration } from '../utils/config'

export default defineNitroPlugin(() => {
  requireLegalVersionConfiguration()
  if (isCheckoutEnabled()) requireCheckoutConfig()
})
