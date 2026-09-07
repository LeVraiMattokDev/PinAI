/** Logo Discord compact, en SVG local : aucun script ou asset tiers à charger. */
export function DiscordLogo({ size = 17 }: { size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      style={{ display: "block", flex: "none" }}
    >
      <path d="M19.54 4.34A16.4 16.4 0 0 0 15.48 3l-.5 1.02a15.1 15.1 0 0 0-5.96 0L8.52 3a16.1 16.1 0 0 0-4.07 1.35C1.88 8.16 1.19 11.88 1.54 15.55A16.3 16.3 0 0 0 6.53 18l1.21-1.65a9.83 9.83 0 0 1-1.9-.92l.46-.36c3.68 1.73 7.69 1.73 11.33 0l.46.36c-.61.36-1.25.67-1.9.92L17.4 18a16.2 16.2 0 0 0 4.99-2.45c.41-4.25-.7-7.93-2.85-11.21ZM8.78 13.3c-1.1 0-2-1.01-2-2.26s.88-2.26 2-2.26c1.12 0 2.02 1.02 2 2.26 0 1.25-.88 2.26-2 2.26Zm6.44 0c-1.1 0-2-1.01-2-2.26s.88-2.26 2-2.26c1.12 0 2.02 1.02 2 2.26 0 1.25-.88 2.26-2 2.26Z" />
    </svg>
  );
}
