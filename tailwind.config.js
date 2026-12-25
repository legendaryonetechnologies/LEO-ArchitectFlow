/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-alt': 'var(--bg-surface-alt)',
        'surface-elevated': 'var(--bg-surface-elevated)',
        line: 'var(--border-line)',
        'line-strong': 'var(--border-line-strong)',
        ink: 'var(--text-ink)',
        'ink-secondary': 'var(--text-secondary)',
        'ink-muted': 'var(--text-muted)',
        sage: {
          DEFAULT: 'var(--sage-primary)',
          hover: 'var(--sage-hover)',
          soft: 'var(--sage-soft)',
          border: 'var(--sage-border)',
          text: 'var(--sage-text)',
        },
        charcoal: {
          DEFAULT: 'var(--charcoal-primary)',
          soft: 'var(--charcoal-soft)',
        },
        sidebar: {
          bg: 'var(--sidebar-bg)',
          ink: 'var(--sidebar-ink)',
          muted: 'var(--sidebar-muted)',
          hover: 'var(--sidebar-hover)',
          active: 'var(--sidebar-active)',
          border: 'var(--sidebar-border)',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '6px',
      },
      boxShadow: {
        panel: '0 1px 2px rgba(24, 26, 25, 0.05), 0 0 0 1px var(--border-line)',
        modal: '0 20px 50px rgba(18, 20, 19, 0.22)',
      },
    },
  },
  plugins: [],
};
