/** SVG art carried over from src/ui (MapIllustration, WireframeBox, brand icons). */

export function MapIllustration({ className = "" }: { className?: string }) {
  return (
    <svg className={className} width="100%" height="100%" viewBox="0 0 356.69 148.673" fill="none" preserveAspectRatio="none" aria-hidden>
      <path d="M356.69 0H0V148.673H356.69V0Z" fill="#C8DCCF" />
      <path opacity={0.7} d="M58 0H2C0.89543 0 0 0.89543 0 2V48C0 49.1046 0.89543 50 2 50H58C59.1046 50 60 49.1046 60 48V2C60 0.89543 59.1046 0 58 0Z" fill="#B8CFB5" />
      <path opacity={0.7} d="M158 0H82C80.8954 0 80 0.89543 80 2V38C80 39.1046 80.8954 40 82 40H158C159.105 40 160 39.1046 160 38V2C160 0.89543 159.105 0 158 0Z" fill="#B8CFB5" />
      <path opacity={0.7} d="M238 0H182C180.895 0 180 0.89543 180 2V53C180 54.1046 180.895 55 182 55H238C239.105 55 240 54.1046 240 53V2C240 0.89543 239.105 0 238 0Z" fill="#B8CFB5" />
      <path opacity={0.5} d="M48 70H2C0.89543 70 0 70.8954 0 72V148C0 149.105 0.89543 150 2 150H48C49.1046 150 50 149.105 50 148V72C50 70.8954 49.1046 70 48 70Z" fill="#B8CFB5" />
      <path opacity={0.5} d="M158 55H72C70.8954 55 70 55.8954 70 57V148C70 149.105 70.8954 150 72 150H158C159.105 150 160 149.105 160 148V57C160 55.8954 159.105 55 158 55Z" fill="#B8CFB5" />
      <path opacity={0.5} d="M248 70H182C180.895 70 180 70.8954 180 72V148C180 149.105 180.895 150 182 150H248C249.105 150 250 149.105 250 148V72C250 70.8954 249.105 70 248 70Z" fill="#B8CFB5" />
      <path opacity={0.9} d="M356.69 52H0V67H356.69V52Z" fill="#E8F0EB" />
      <path opacity={0.9} d="M356.69 115H0V127H356.69V115Z" fill="#E8F0EB" />
      <path opacity={0.9} d="M78 0H62V150H78V0Z" fill="#E8F0EB" />
      <path opacity={0.9} d="M177 0H163V150H177V0Z" fill="#E8F0EB" />
      <path opacity={0.9} d="M30 130V60H80H160V25H260" stroke="#1B4332" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <path opacity={0.5} d="M260 25H340" stroke="#1B4332" strokeWidth={3.5} strokeLinecap="round" strokeDasharray="6 4" />
      <path d="M30 136C33.3137 136 36 133.314 36 130C36 126.686 33.3137 124 30 124C26.6863 124 24 126.686 24 130C24 133.314 26.6863 136 30 136Z" fill="white" stroke="#1B4332" strokeWidth={2.5} />
      <path d="M30 133C31.6569 133 33 131.657 33 130C33 128.343 31.6569 127 30 127C28.3431 127 27 128.343 27 130C27 131.657 28.3431 133 30 133Z" fill="#1B4332" />
      <path opacity={0.85} d="M330 32C333.866 32 337 28.866 337 25C337 21.134 333.866 18 330 18C326.134 18 323 21.134 323 25C323 28.866 326.134 32 330 32Z" fill="#1E3A5F" />
      <path d="M330 28C331.657 28 333 26.6569 333 25C333 23.3431 331.657 22 330 22C328.343 22 327 23.3431 327 25C327 26.6569 328.343 28 330 28Z" fill="white" />
    </svg>
  );
}

export function WireframeBox({ size = 100 }: { size?: number }) {
  const height = size * (119.992 / 129.993);
  return (
    <svg width={size} height={height} viewBox="0 0 129.993 119.992" fill="none" opacity={0.18} aria-hidden>
      <path d="M64.9965 9.99933L109.994 31.9979V75.9949L64.9965 97.9935L19.9995 75.9949V31.9979L64.9965 9.99933Z" stroke="white" strokeWidth={1.4999} />
      <path d="M64.9965 9.99933V97.9935" stroke="white" strokeWidth={0.999933} strokeDasharray="4 3" />
      <path d="M19.9995 31.9979L64.9965 53.9964L109.994 31.9979" stroke="white" strokeWidth={1.4999} />
      <path d="M64.9965 53.9964V97.9935" stroke="white" strokeWidth={0.999933} />
      <path d="M19.9995 53.9964L64.9965 75.9949L109.994 53.9964" stroke="white" strokeWidth={0.999933} strokeDasharray="4 3" />
      <path d="M41.998 20.9986V64.9957" stroke="white" strokeWidth={0.799947} strokeDasharray="3 3" />
      <path d="M87.995 20.9986V64.9957" stroke="white" strokeWidth={0.799947} strokeDasharray="3 3" />
    </svg>
  );
}

export function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 19.9918 19.9918" fill="none" aria-hidden>
      <path d="M19.592 10.2258C19.592 9.54608 19.532 8.86636 19.412 8.22663H9.9959V12.0051H15.3737C15.2621 12.6174 15.0274 13.2006 14.6837 13.7195C14.3401 14.2384 13.8947 14.6821 13.3745 15.0238V17.5228H16.5932C18.3325 15.8435 19.592 13.2146 19.592 10.2258Z" fill="#4285F4" />
      <path d="M9.9959 19.9918C12.6948 19.9918 14.9539 19.0922 16.6132 17.5528L13.3945 15.0538C12.4949 15.6536 11.3553 16.0134 9.9959 16.0134C7.39697 16.0134 5.19787 14.2542 4.3982 11.8951H1.09955V14.4741C1.92745 16.1263 3.19716 17.5166 4.76765 18.4907C6.33813 19.4647 8.14789 19.9843 9.9959 19.9918Z" fill="#34A853" />
      <path d="M4.3982 11.8951C3.9881 10.6622 3.9881 9.32962 4.3982 8.09668V5.51774H1.09955C0.396494 6.91296 0.0302733 8.45355 0.0302733 10.0159C0.0302733 11.5782 0.396494 13.1188 1.09955 14.514L4.3982 11.8951Z" fill="#FBBC04" />
      <path d="M9.9959 3.95838C11.4553 3.95838 12.7748 4.45817 13.7943 5.45776L16.6332 2.61893C15.4936 1.60529 14.1373 0.865852 12.6679 0.457218C11.1985 0.0485842 9.65517 -0.0184067 8.15593 0.261374C6.65669 0.541155 5.24135 1.16029 4.01827 2.07137C2.79519 2.98246 1.7968 4.16133 1.09955 5.51774L4.3982 8.11667C5.19787 5.71765 7.39697 3.95838 9.9959 3.95838Z" fill="#EA4335" />
    </svg>
  );
}
