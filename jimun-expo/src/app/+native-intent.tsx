export function redirectSystemPath({ path }: { path: string }) {
  if (path.startsWith('jimunexpo://auth/callback?')) {
    return '/';
  }

  return path;
}
