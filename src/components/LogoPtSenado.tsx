import React from "react";

interface LogoPtSenadoProps {
  className?: string;
  svgClassName?: string;
  cor?: string;
}

export const LogoPtSenado: React.FC<LogoPtSenadoProps> = ({ 
  className = "",
  svgClassName = "h-8 sm:h-9 w-auto overflow-visible",
  cor = "#8B0000"
}) => {
  const isWhite = cor.toLowerCase() === "#ffffff" || cor.toLowerCase() === "white";

  return (
    <div
      id="logo-pt-senado-oficial"
      className={`inline-flex items-center justify-center select-none ${className}`}
      style={{
        filter: isWhite
          ? "drop-shadow(0 2px 8px rgba(0, 34, 68, 0.4))"
          : "drop-shadow(0 0 1px #FFFFFF) drop-shadow(0 0 3px #FFFFFF) drop-shadow(0 0 6px rgba(255, 255, 255, 0.9))"
      }}
      title="PT no Senado"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 450 72"
        className={svgClassName}
        aria-label="PT no Senado"
        role="img"
      >
        {/* Estrela Vetorizada Oficial */}
        <g transform="scale(0.1)" fill={cor}>
          <g transform="translate(0.000000,720.000000) scale(0.100000,-0.100000)">
            <path d="M3830 6831 c-91 -30 -149 -61 -206 -114 -91 -83 -120 -146 -244 -527 -61 -190 -170 -525 -241 -745 -72 -220 -135 -415 -141 -434 -6 -19 -29 -54 -51 -78 -78 -84 3 -77 -962 -83 -798 -5 -864 -7 -915 -24 -148 -49 -255 -139 -320 -267 -49 -100 -64 -171 -58 -284 7 -116 46 -217 119 -298 27 -31 130 -115 227 -186 l177 -129 130 64 c341 166 736 294 1079 349 363 58 876 58 1221 0 768 -131 1472 -486 2030 -1027 l100 -97 445 326 c818 598 877 642 923 693 56 62 103 155 117 229 53 282 -98 538 -370 627 -51 17 -120 19 -915 24 -964 6 -844 -1 -961 82 -37 40 -48 66 -118 283 -116 359 -331 1020 -387 1192 -55 165 -97 241 -170 308 -61 56 -102 79 -191 109 -95 32 -231 35 -318 7z"/>
            <path d="M2810 3583 c-320 -18 -801 -131 -1070 -252 l-42 -19 113 -84 c63 -46 169 -123 235 -170 67 -48 135 -103 152 -123 44 -50 67 -134 55 -200 -6 -27 -79 -261 -163 -520 -84 -259 -193 -594 -242 -745 -106 -328 -119 -396 -95 -505 31 -146 98 -249 209 -327 129 -91 266 -123 401 -95 43 9 101 27 130 40 41 19 636 444 1052 752 196 145 304 220 340 236 52 24 138 24 190 0 22 -10 333 -231 690 -491 358 -260 673 -484 702 -497 77 -36 186 -56 261 -48 298 31 516 288 487 575 -7 73 -79 298 -150 471 -222 541 -622 1039 -1120 1396 -616 440 -1357 651 -2135 606z"/>
          </g>
        </g>

        {/* Tipografia oficial ptnosenado */}
        <text
          x="92"
          y="54"
          fill={cor}
          fontFamily="'Arial', 'Helvetica Neue', Helvetica, sans-serif"
          fontSize="58"
          fontWeight="bold"
          letterSpacing="-0.8"
        >
          ptnosenado
        </text>
      </svg>
    </div>
  );
};
