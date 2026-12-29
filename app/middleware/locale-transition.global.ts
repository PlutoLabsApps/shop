function unlocalizedPath(path: string): string {
  if (path === '/en') return '/'
  return path.startsWith('/en/') ? path.slice(3) : path
}

export default defineNuxtRouteMiddleware((to, from) => {
  if (from.matched.length > 0 && unlocalizedPath(to.path) === unlocalizedPath(from.path)) {
    to.meta.viewTransition = { enabled: false }
  }
})
