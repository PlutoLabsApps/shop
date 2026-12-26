<script setup>
useHead({ title: 'Sign in — Sololit' })

const { order, captureOrder } = useShop()
const {
  session,
  googleLoading,
  googleError,
  isSignedIn,
  displayName,
  firstName,
  restoreSession,
  loginWithGoogle,
  logoutGoogle,
} = useGoogleAuth()

onMounted(() => {
  restoreSession()
  if (!order.value) captureOrder()
  document.getElementById('login-title')?.focus({ preventScroll: true })
})

async function onGoogleLogin() {
  const result = await loginWithGoogle()
  if (result) await navigateTo('/checkout')
}

async function continueSignedIn() {
  if (!order.value) captureOrder()
  await navigateTo('/checkout')
}

async function continueAsGuest() {
  if (!order.value) captureOrder()
  await navigateTo('/checkout')
}

async function signOut() {
  logoutGoogle()
}
</script>

<template>
  <main id="shop-flow">
    <header class="shop-topbar">
      <NuxtLink to="/" class="shop-brand" aria-label="Sololit configurator home">Sololit</NuxtLink>
      <NuxtLink to="/" class="back-link">← Back to configurator</NuxtLink>
    </header>

    <section class="shop-page" id="login-page" aria-labelledby="login-title">
      <div class="login-layout">
        <div class="login-intro">
          <p class="flow-kicker">Checkout</p>
          <h1 class="flow-title" id="login-title" tabindex="-1">
            {{ isSignedIn ? `Welcome, ${firstName}.` : 'Your configuration is ready.' }}
          </h1>
          <p class="flow-copy" v-if="isSignedIn">
            You're signed in with Google. Continue to checkout with your account details, or switch accounts.
          </p>
          <p class="flow-copy" v-else>
            Sign in with your Google account to prefill your name, email, and any phone number or address saved in your Google account, or continue without signing in and enter your shipping information manually.
          </p>

          <OrderSummary />
        </div>

        <div class="auth-block">
          <template v-if="isSignedIn && session">
            <div class="account-card">
              <img
                v-if="session.profile.picture"
                :src="session.profile.picture"
                alt=""
                class="account-avatar"
                referrerpolicy="no-referrer"
              >
              <span v-else class="account-avatar-fallback" aria-hidden="true">{{ firstName.charAt(0).toUpperCase() }}</span>
              <div>
                <p class="account-name">{{ displayName }}</p>
                <p class="account-email">{{ session.profile.email }}</p>
                <span class="account-badge">✓ Signed in with Google</span>
              </div>
            </div>
            <button class="auth-button guest-button" type="button" @click="continueSignedIn">
              Continue to checkout
            </button>
            <div class="auth-secondary-actions">
              <button class="text-button" type="button" :disabled="googleLoading" @click="loginWithGoogle">
                Use a different Google account
              </button>
              <button class="text-button" type="button" @click="signOut">Sign out</button>
            </div>
            <p v-if="googleError" class="auth-status auth-error" role="alert">{{ googleError }}</p>
          </template>

          <template v-else>
            <button class="auth-button" id="google-login" type="button" :disabled="googleLoading" @click="onGoogleLogin">
              <span v-if="googleLoading" class="button-spinner" aria-hidden="true" />
              <svg v-else viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="#4285F4" d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.82h5.38a4.6 4.6 0 0 1-2 3.02v2.48h3.24c1.9-1.75 2.98-4.32 2.98-7.3Z"/>
                <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.63-2.43l-3.25-2.48c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.12H3.04v2.56A10 10 0 0 0 12 22Z"/>
                <path fill="#FBBC05" d="M6.39 13.93A6 6 0 0 1 6.07 12c0-.67.12-1.32.31-1.93V7.51H3.04A10 10 0 0 0 2 12c0 1.61.39 3.14 1.04 4.49l3.35-2.56Z"/>
                <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.5 3.82 1.5l2.88-2.88A9.65 9.65 0 0 0 12 2a10 10 0 0 0-8.96 5.51l3.35 2.56C7.18 7.71 9.39 5.95 12 5.95Z"/>
              </svg>
              {{ googleLoading ? 'Signing in to Google…' : 'Continue with Google' }}
            </button>
            <p v-if="googleError" class="auth-status auth-error" role="alert">{{ googleError }}</p>
            <div class="auth-divider" aria-hidden="true">or</div>
            <button class="auth-button guest-button" id="guest-checkout" type="button" @click="continueAsGuest">
              Continue without signing in
            </button>
            <p class="auth-note">
              Secure sign-in with your Google account via Google's official popup. With your permission, we read your name, email, phone number, and saved addresses to prefill checkout — you can review and edit every field before submitting.
              <NuxtLink to="/privacy-policy" class="inline-link">Privacy policy</NuxtLink>
            </p>
          </template>
        </div>
      </div>
    </section>
  </main>
</template>
