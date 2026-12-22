export function Logo({ size = 32 }: { size?: number }) {
  return (
    <img
      src="/favicon.svg"
      alt="skemic logo"
      width={size}
      height={size}
      className="shrink-0 select-none"
    />
  );
}
