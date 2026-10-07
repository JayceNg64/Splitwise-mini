// Apply the saved theme before rendering to avoid a bright flash on reload.
try {
  const saved = localStorage.getItem('splitwise-mini.theme');
  const dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14201c' : '#35534a');
} catch {
  document.documentElement.dataset.theme = 'light';
}
