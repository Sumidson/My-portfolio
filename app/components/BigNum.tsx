/** Giant outlined scene numeral that sits behind a station's text (decorative). */
export default function BigNum({ n }: { n: string }) {
  return (
    <span className="bignum" aria-hidden="true">
      {n}
    </span>
  );
}
