import React from 'react';
import {
  CharacterAppearance,
  EquippedWeaponId,
  getKatanaProceduralSpec,
  VILLAGER_CLOTHING_STYLES,
} from '../types/game';
import { ProceduralKatanaSvg } from './ProceduralKatanaSvg';

/* ============================================================================
   1. WISTERIA BLOSSOM CORNER ORNAMENT (Flores de Glicínia - #8E6BBF)
   ============================================================================ */
export const TaishoWisteriaSprig: React.FC<{
  className?: string;
  flipX?: boolean;
}> = React.memo(({ className = 'w-20 h-20', flipX = false }) => (
  <svg
    viewBox="0 0 100 100"
    className={className}
    style={flipX ? { transform: 'scaleX(-1)' } : undefined}
    aria-hidden="true"
  >
    {/* Woody vine stem */}
    <path
      d="M6,10 Q36,4 62,16 Q82,25 94,14"
      fill="none"
      stroke="#121316"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M6,10 Q36,4 62,16 Q82,25 94,14"
      fill="none"
      stroke="#C5A059"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    {/* Hanging cluster 1 */}
    <g stroke="#121316" strokeWidth="1.6">
      <line x1="22" y1="9" x2="20" y2="66" strokeWidth="1.4" />
      <ellipse cx="16" cy="20" rx="6" ry="4.5" fill="#8E6BBF" />
      <ellipse cx="26" cy="22" rx="6" ry="4.5" fill="#7854AC" />
      <ellipse cx="15" cy="31" rx="5.5" ry="4" fill="#8E6BBF" />
      <ellipse cx="25" cy="33" rx="5.5" ry="4" fill="#A485D0" />
      <ellipse cx="17" cy="42" rx="5" ry="3.8" fill="#8E6BBF" />
      <ellipse cx="24" cy="44" rx="4.6" ry="3.5" fill="#7854AC" />
      <ellipse cx="20" cy="54" rx="4.2" ry="3.4" fill="#A485D0" />
      <circle cx="20" cy="64" r="3.2" fill="#8E6BBF" />
    </g>
    {/* Hanging cluster 2 */}
    <g stroke="#121316" strokeWidth="1.5">
      <line x1="48" y1="12" x2="47" y2="52" strokeWidth="1.3" />
      <ellipse cx="43" cy="21" rx="5.2" ry="4" fill="#A485D0" />
      <ellipse cx="53" cy="22" rx="5.2" ry="4" fill="#8E6BBF" />
      <ellipse cx="44" cy="31" rx="4.5" ry="3.5" fill="#7854AC" />
      <ellipse cx="52" cy="33" rx="4.5" ry="3.5" fill="#8E6BBF" />
      <ellipse cx="47" cy="42" rx="4" ry="3.2" fill="#A485D0" />
      <circle cx="47" cy="51" r="2.8" fill="#8E6BBF" />
    </g>
    {/* Hanging cluster 3 */}
    <g stroke="#121316" strokeWidth="1.4">
      <line x1="74" y1="18" x2="73" y2="42" strokeWidth="1.2" />
      <ellipse cx="70" cy="25" rx="4.5" ry="3.4" fill="#8E6BBF" />
      <ellipse cx="78" cy="26" rx="4.3" ry="3.2" fill="#A485D0" />
      <ellipse cx="73" cy="34" rx="3.8" ry="3" fill="#7854AC" />
      <circle cx="73" cy="42" r="2.5" fill="#8E6BBF" />
    </g>
    {/* Leaves */}
    <path
      d="M28,8 Q38,-1 45,8 Q36,13 28,8Z"
      fill="#2D5A43"
      stroke="#121316"
      strokeWidth="1.4"
    />
    <path
      d="M62,15 Q70,6 79,14 Q70,20 62,15Z"
      fill="#2D5A43"
      stroke="#121316"
      strokeWidth="1.4"
    />
  </svg>
));

/* ============================================================================
   2. PROTAGONIST PORTRAIT (Retrato em Laca Carmesim + Padrão Asanoha)
   ============================================================================ */
export const TaishoProtagonistPortrait: React.FC<{
  appearance: CharacterAppearance;
  sizeClass?: string;
}> = React.memo(({ appearance, sizeClass = 'w-16 h-16' }) => {
  const cloth =
    VILLAGER_CLOTHING_STYLES.find((c) => c.id === appearance.clothingStyle) ||
    VILLAGER_CLOTHING_STYLES[0];
  const hairColor = appearance.hairColor || '#1e1b24';
  const eyeColor = appearance.eyeColor || '#8B1E24';
  const isCorpsPortrait = Boolean(
    appearance.storeOutfitId === 'outfit_kisatsutai_hunter' ||
      appearance.storeOutfitId?.startsWith('outfit_01_gakuran') ||
      appearance.storeOutfitId?.startsWith('outfit_02_gakuran') ||
      appearance.storeOutfitId?.startsWith('outfit_03_gakuran')
  );
  const kimonoColor = isCorpsPortrait ? '#16171d' : cloth.primaryHex || '#232836';
  const obiColor = isCorpsPortrait ? '#f8fafc' : cloth.obiHex || '#cbb5c4';
  const hasScar =
    appearance.specialMark === 'forehead_scar' ||
    appearance.specialMark === 'flame_mark' ||
    appearance.faceStyle === 'face_01_determined';

  return (
    <div
      className={`${sizeClass} relative shrink-0 bg-[#1B263B] border-2 border-[#121316] outline outline-2 outline-[#C5A059] -outline-offset-4 shadow-[3px_3px_0_#121316] overflow-hidden`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full block">
        <defs>
          <pattern id="kimono-pinstripe-mini" width="5" height="8" patternUnits="userSpaceOnUse">
            <line x1="2.5" y1="0" x2="2.5" y2="8" stroke="#E6DCC8" strokeOpacity="0.2" strokeWidth="0.7" />
          </pattern>
        </defs>

        {/* Background Crimson/Washi Halo */}
        <rect x="0" y="0" width="100" height="100" fill="#1B263B" />
        <circle cx="50" cy="44" r="34" fill="#E6DCC8" stroke="#121316" strokeWidth="2.2" />
        <circle cx="50" cy="44" r="29" fill="none" stroke="#8B1E24" strokeWidth="1.3" strokeDasharray="3 2" />

        {/* Back Hair Mass */}
        <path
          d="M23,46 Q20,22 36,15 Q50,10 66,15 Q80,22 77,48 L72,62 L28,62 Z"
          fill={hairColor}
          stroke="#121316"
          strokeWidth="2.4"
        />

        {/* Shoulders: Demon Slayer Gakuran Uniform OR Fitted Taishō Nagagi Kimono */}
        <path
          d="M16,100 L21,74 Q34,66 50,66 Q66,66 79,74 L84,100 Z"
          fill={kimonoColor}
          stroke="#121316"
          strokeWidth="2.5"
        />
        {!isCorpsPortrait && (
          <path d="M16,100 L21,74 Q34,66 50,66 Q66,66 79,74 L84,100 Z" fill="url(#kimono-pinstripe-mini)" />
        )}

        {isCorpsPortrait ? (
          <>
            {/* Authentic Demon Slayer Gakuran Standing Collar + White Inner Rim + Gold Buttons + White Belt */}
            <rect x="42.5" y="61" width="15" height="9" rx="1.5" fill="#16171d" stroke="#090a0f" strokeWidth="1.4" />
            <line x1="43.5" y1="62" x2="56.5" y2="62" stroke="#f8fafc" strokeWidth="1.6" />
            <line x1="50" y1="61" x2="50" y2="94" stroke="#090a0f" strokeWidth="1.3" />
            <circle cx="50" cy="75" r="2.1" fill="#f2c94c" stroke="#121316" strokeWidth="0.7" />
            <circle cx="50" cy="83" r="2.1" fill="#f2c94c" stroke="#121316" strokeWidth="0.7" />
            <circle cx="50" cy="91" r="2.1" fill="#f2c94c" stroke="#121316" strokeWidth="0.7" />
            <rect x="28" y="76" width="11" height="8" rx="0.8" fill="none" stroke="#334155" strokeWidth="0.9" />
            <rect x="61" y="76" width="11" height="8" rx="0.8" fill="none" stroke="#334155" strokeWidth="0.9" />
            <rect x="24" y="95" width="52" height="5" fill="#f8fafc" stroke="#121316" strokeWidth="1.2" />
            <rect x="46" y="94.5" width="8" height="5.5" fill="#e2e8f0" stroke="#121316" strokeWidth="1" />
          </>
        ) : (
          <>
            {/* Crisp White Han-eri Under-Collar & Crossed Left-Over-Right Kimono Eri Lapels */}
            <path
              d="M41,65 L50,84 L59,65 Z"
              fill="#F1EFE9"
              stroke="#121316"
              strokeWidth="1.5"
            />
            <path d="M39,66 L52,86" fill="none" stroke={kimonoColor} strokeWidth="4" strokeLinecap="round" />
            <path d="M61,66 L48,87" fill="none" stroke={kimonoColor} strokeWidth="4" strokeLinecap="round" />
            <path d="M39,66 L52,86" fill="none" stroke="#121316" strokeWidth="1.1" />
            <path d="M61,66 L48,87" fill="none" stroke="#121316" strokeWidth="1.1" />

            {/* Striped Kaku-Obi Waist Sash */}
            <rect x="24" y="94" width="52" height="6" fill={obiColor} stroke="#121316" strokeWidth="1.2" />
            <line x1="25" y1="97" x2="75" y2="97" stroke="#121316" strokeOpacity="0.45" strokeWidth="1" />
          </>
        )}

        {/* Neck */}
        <rect
          x="44"
          y="55"
          width="12"
          height="14"
          fill="#F0D5BE"
          stroke="#121316"
          strokeWidth="2"
        />

        {/* Ears */}
        <ellipse cx="29" cy="45" rx="3.5" ry="5.5" fill="#F0D5BE" stroke="#121316" strokeWidth="1.8" />
        <ellipse cx="71" cy="45" rx="3.5" ry="5.5" fill="#F0D5BE" stroke="#121316" strokeWidth="1.8" />

        {/* Hanafuda-inspired Earring Accent */}
        <rect x="26.5" y="50" width="4" height="8" fill="#E6DCC8" stroke="#121316" strokeWidth="1.1" />
        <circle cx="28.5" cy="53" r="1.3" fill="#8B1E24" />
        <rect x="69.5" y="50" width="4" height="8" fill="#E6DCC8" stroke="#121316" strokeWidth="1.1" />
        <circle cx="71.5" cy="53" r="1.3" fill="#8B1E24" />

        {/* Face (Anime Cel-Shaded Taisho Ink Lineart) */}
        <path
          d="M31,34 Q30,52 38,60 Q45,65 50,65 Q55,65 62,60 Q70,52 69,34 Q68,21 50,21 Q32,21 31,34 Z"
          fill="#F6E1CE"
          stroke="#121316"
          strokeWidth="2.3"
        />
        {/* Chin Cel-Shadow */}
        <path d="M36,56 Q50,64 64,56 Q56,64 50,64 Q44,64 36,56Z" fill="#DFBE9F" />

        {/* Special Mark / Forehead Scar */}
        {hasScar && (
          <path
            d="M34,27 L39,24 L37,30 L42,28 L39,33"
            fill="none"
            stroke="#8B1E24"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Determined Brows */}
        <path
          d="M35,36 L45,38"
          stroke="#121316"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M65,36 L55,38"
          stroke="#121316"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Anime Eyes */}
        <g>
          <path
            d="M35,41 Q41,38 46,42 Q44,47 38,47 Q35,46 35,41 Z"
            fill="#FFFFFF"
            stroke="#121316"
            strokeWidth="1.8"
          />
          <circle cx="41" cy="43" r="3" fill={eyeColor} stroke="#121316" strokeWidth="1" />
          <circle cx="41" cy="43" r="1.2" fill="#121316" />
          <circle cx="42.2" cy="41.8" r="0.9" fill="#FFFFFF" />

          <path
            d="M65,41 Q59,38 54,42 Q56,47 62,47 Q65,46 65,41 Z"
            fill="#FFFFFF"
            stroke="#121316"
            strokeWidth="1.8"
          />
          <circle cx="59" cy="43" r="3" fill={eyeColor} stroke="#121316" strokeWidth="1" />
          <circle cx="59" cy="43" r="1.2" fill="#121316" />
          <circle cx="57.8" cy="41.8" r="0.9" fill="#FFFFFF" />
        </g>

        {/* Nose & Confident Ink Mouth */}
        <path d="M50,45 L48.5,50 L51,50.5" fill="none" stroke="#121316" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M45,56 Q50,57.5 55,55.5" fill="none" stroke="#121316" strokeWidth="1.8" strokeLinecap="round" />

        {/* Dynamic Spiky Front Hair Bangs (Visible Forehead Cut) */}
        <path
          d="M27,40 Q25,22 36,14 L41,23 L47,12 L52,24 L59,13 L64,24 L72,18 Q76,28 73,41 Q69,30 62,28 L57,34 L50,26 L44,34 L38,28 Q31,31 27,40 Z"
          fill={hairColor}
          stroke="#121316"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </svg>

      {/* Crimson Lacquer Corner Bracket */}
      <div className="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-[#8B1E24]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-[#8B1E24]" />
    </div>
  );
});

/* ============================================================================
   3. ONI BOSS / TARGET PORTRAIT (Retrato Ukiyō-e do Oni)
   ============================================================================ */
export const TaishoOniPortrait: React.FC<{
  tier: 'Menor' | 'Rastreador' | 'Lua Inferior';
  sizeClass?: string;
}> = React.memo(({ tier, sizeClass = 'w-12 h-12' }) => {
  const skinColor =
    tier === 'Lua Inferior' ? '#8E6BBF' : tier === 'Rastreador' ? '#8B1E24' : '#6D2429';
  const eyeGlow = tier === 'Lua Inferior' ? '#C5A059' : '#E6DCC8';

  return (
    <div
      className={`${sizeClass} relative shrink-0 bg-[#121316] border-2 border-[#121316] outline outline-1 outline-[#C5A059] -outline-offset-3 shadow-[2px_2px_0_#121316] overflow-hidden`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full block">
        <rect width="100" height="100" fill="#1B263B" />
        {/* Radiating Ink Moon / Threat Aura */}
        <circle cx="50" cy="50" r="38" fill="#8B1E24" fillOpacity="0.45" stroke="#C5A059" strokeWidth="1.6" />
        {/* Oni Wild Mane */}
        <path
          d="M18,52 Q12,24 32,14 L44,22 L50,8 L56,22 L68,14 Q88,24 82,52 L88,74 L12,74 Z"
          fill="#121316"
          stroke="#C5A059"
          strokeWidth="1.4"
        />
        {/* Horns */}
        <path
          d="M34,26 Q24,10 30,4 Q38,14 41,24 Z"
          fill="#E6DCC8"
          stroke="#121316"
          strokeWidth="2"
        />
        <path
          d="M66,26 Q76,10 70,4 Q62,14 59,24 Z"
          fill="#E6DCC8"
          stroke="#121316"
          strokeWidth="2"
        />
        {/* Oni Face */}
        <path
          d="M27,36 Q26,64 38,76 Q50,84 62,76 Q74,64 73,36 Q68,22 50,22 Q32,22 27,36 Z"
          fill={skinColor}
          stroke="#121316"
          strokeWidth="2.4"
        />
        {/* Ukiyo-e Ink Facial Markings */}
        <path d="M32,33 L42,40 M68,33 L58,40" stroke="#121316" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M32,56 Q36,64 40,68 M68,56 Q64,64 60,68" stroke="#121316" strokeWidth="2" fill="none" />
        {/* Fierce Eyes */}
        <path d="M33,43 L45,47 L38,51 Z" fill={eyeGlow} stroke="#121316" strokeWidth="1.5" />
        <circle cx="39.5" cy="46.5" r="1.6" fill="#8B1E24" />
        <path d="M67,43 L55,47 L62,51 Z" fill={eyeGlow} stroke="#121316" strokeWidth="1.5" />
        <circle cx="60.5" cy="46.5" r="1.6" fill="#8B1E24" />
        {/* Snarling Mouth & Fangs */}
        <path
          d="M34,63 Q50,57 66,63 Q63,74 50,74 Q37,74 34,63 Z"
          fill="#121316"
          stroke="#121316"
          strokeWidth="1.5"
        />
        <polygon points="38,63 42,63 40,70" fill="#E6DCC8" />
        <polygon points="58,63 62,63 60,70" fill="#E6DCC8" />
        <polygon points="46,72 50,66 54,72" fill="#E6DCC8" />
      </svg>
    </div>
  );
});

/* ============================================================================
   4. HAND-DRAWN WASHI INVENTORY ITEM ICONS (SVG Cel-Shaded)
   ============================================================================ */
export type TaishoIconType =
  | EquippedWeaponId
  | 'rice_onigiri'
  | 'wisteria_tonic'
  | 'wisteria_talisman'
  | 'oni_horn'
  | 'hunter_lantern'
  | 'villager_outfit'
  | 'scroll';

export const TaishoItemIcon: React.FC<{
  type: TaishoIconType;
  className?: string;
  primaryColor?: string;
  secondaryColor?: string;
}> = React.memo(({ type, className = 'w-8 h-8', primaryColor = '#232836', secondaryColor = '#C5A059' }) => {
  if (type === 'oni_horn') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Curved Blackened Oni Horn */}
        <path
          d="M15,52 C14,42 20,30 31,20 C39,13 46,10 52,9 C49,17 45,25 39,34 C33,43 27,50 18,54 Z"
          fill="#2B2429"
          stroke="#121316"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Bone / Ivory Tip Highlight */}
        <path
          d="M34,21 C40,15 45,12 50,10 C47,16 44,22 39,28 C37,25 35,23 34,21 Z"
          fill="#D9C7A7"
        />
        {/* Crimson Demonic Base Fracture */}
        <path
          d="M15,52 C17,46 21,42 26,40 C28,44 25,50 18,54 Z"
          fill="#8B1E24"
          stroke="#121316"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Horn Growth Ridges */}
        <path d="M21,40 Q26,41 30,45" fill="none" stroke="#121316" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M26,32 Q31,33 35,37" fill="none" stroke="#121316" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M32,24 Q36,25 40,28" fill="none" stroke="#121316" strokeWidth="2" strokeLinecap="round" />
        {/* Subtle Gold Specular Streak */}
        <path d="M24,35 C30,27 37,20 45,14" fill="none" stroke="#F5EFE2" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      </svg>
    );
  }

  if (type === 'villager_outfit') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Inner White Han-eri Under-Collar */}
        <polygon
          points="24,10 32,26 40,10"
          fill="#F5EFE2"
          stroke="#121316"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Kimono Body & Sleeves */}
        <path
          d="M14,15 L24,11 L32,27 L40,11 L50,15 L55,34 L45,37 L44,54 L20,54 L19,37 L9,34 Z"
          fill={primaryColor}
          stroke="#121316"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Crossed Lapel Line (Left over Right) */}
        <path d="M24,11 L35,34" fill="none" stroke="#121316" strokeWidth="2.2" />
        <path d="M40,11 L31,27" fill="none" stroke="#121316" strokeWidth="2.2" />
        {/* Kaku-Obi Sash */}
        <rect
          x="19"
          y="34"
          width="26"
          height="7"
          fill={secondaryColor}
          stroke="#121316"
          strokeWidth="2.4"
        />
        <line x1="20" y1="37.5" x2="44" y2="37.5" stroke="#121316" strokeWidth="1.2" opacity="0.45" />
      </svg>
    );
  }

  if (type === 'hunter_lantern') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Hanging Brass Bail & Belt Hook */}
        <path
          d="M26,11 Q32,4 38,11"
          fill="none"
          stroke="#121316"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="32" cy="7" r="2.2" fill="#C5A059" stroke="#121316" strokeWidth="1.4" />
        {/* Top Brass Cap */}
        <rect
          x="21"
          y="11"
          width="22"
          height="6"
          rx="1.5"
          fill="#2B2D33"
          stroke="#121316"
          strokeWidth="2.4"
        />
        {/* Glowing Washi Paper Body */}
        <path
          d="M19,17 Q14,33 19,49 L45,49 Q50,33 45,17 Z"
          fill="#F5C45E"
          stroke="#121316"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Inner Flame Glow */}
        <ellipse cx="32" cy="34" rx="7" ry="10" fill="#FFF3C4" />
        <path d="M32,26 Q36,33 32,39 Q28,33 32,26 Z" fill="#8B1E24" opacity="0.72" />
        {/* Horizontal Bamboo Ribs */}
        <path d="M18,24 Q32,26 46,24" fill="none" stroke="#121316" strokeWidth="1.8" />
        <path d="M17,33 Q32,35 47,33" fill="none" stroke="#121316" strokeWidth="1.8" />
        <path d="M18,42 Q32,44 46,42" fill="none" stroke="#121316" strokeWidth="1.8" />
        {/* Bottom Brass Base */}
        <rect
          x="21"
          y="49"
          width="22"
          height="6"
          rx="1.5"
          fill="#2B2D33"
          stroke="#121316"
          strokeWidth="2.4"
        />
        <path d="M32,55 L32,59" stroke="#8B1E24" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'rice_onigiri') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Rice Triangle */}
        <path
          d="M32,10 Q48,26 54,48 Q54,54 32,54 Q10,54 10,48 Q16,26 32,10 Z"
          fill="#F5EFE2"
          stroke="#121316"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Cel Shadow */}
        <path d="M44,30 Q51,42 52,48 Q45,52 38,52 Q47,42 44,30 Z" fill="#D5C8B0" />
        {/* Nori Seaweed Wrap */}
        <path
          d="M21,39 L43,39 L45,53 Q32,55 19,53 Z"
          fill="#1B263B"
          stroke="#121316"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Rice Grains */}
        <circle cx="26" cy="28" r="1.4" fill="#121316" fillOpacity="0.4" />
        <circle cx="34" cy="24" r="1.4" fill="#121316" fillOpacity="0.4" />
        <circle cx="38" cy="31" r="1.4" fill="#121316" fillOpacity="0.4" />
      </svg>
    );
  }

  if (type === 'wisteria_tonic') {
    // Cabaça de Medicina (Hyotan Gourd Flask)
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Cork */}
        <rect
          x="27"
          y="7"
          width="10"
          height="7"
          rx="1.5"
          fill="#8B1E24"
          stroke="#121316"
          strokeWidth="2.2"
        />
        {/* Upper Gourd Bulb */}
        <path
          d="M25,14 Q20,21 24,28 Q27,31 25,33 Q15,39 17,50 Q20,57 32,57 Q44,57 47,50 Q49,39 39,33 Q37,31 40,28 Q44,21 39,14 Z"
          fill="#C5A059"
          stroke="#121316"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Cel-shaded Inner Highlight */}
        <path
          d="M23,41 Q22,49 27,53"
          fill="none"
          stroke="#E6DCC8"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Crimson Silk Cord & Tassel */}
        <path
          d="M23,31 Q32,35 41,31"
          fill="none"
          stroke="#8B1E24"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M40,32 L47,41"
          stroke="#8B1E24"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="47" cy="42" r="2.6" fill="#8B1E24" stroke="#121316" strokeWidth="1.4" />
      </svg>
    );
  }

  if (type === 'wisteria_talisman') {
    // Talismã de Glicínia (Ofuda Seal)
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Wooden / Washi Tag */}
        <polygon
          points="20,10 44,10 48,17 48,54 16,54 16,17"
          fill="#E6DCC8"
          stroke="#121316"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Top Hanging Knot */}
        <circle cx="32" cy="15" r="2.5" fill="#121316" />
        <path d="M32,13 Q26,5 32,4 Q38,5 32,13" fill="none" stroke="#8B1E24" strokeWidth="2.2" />
        {/* Wisteria Seal Crest */}
        <circle cx="32" cy="30" r="9.5" fill="#8E6BBF" stroke="#121316" strokeWidth="2" />
        <circle cx="29" cy="28" r="2.2" fill="#E6DCC8" />
        <circle cx="35" cy="28" r="2.2" fill="#E6DCC8" />
        <circle cx="32" cy="33" r="2.4" fill="#E6DCC8" />
        {/* Crimson Hanko Stamp at Bottom */}
        <rect x="26" y="42" width="12" height="8" fill="#8B1E24" stroke="#121316" strokeWidth="1.6" />
        <line x1="29" y1="45" x2="35" y2="45" stroke="#E6DCC8" strokeWidth="1.4" />
        <line x1="29" y1="47.5" x2="35" y2="47.5" stroke="#E6DCC8" strokeWidth="1.4" />
      </svg>
    );
  }

  if (type === 'axe_woodcutter') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Wooden Handle */}
        <path
          d="M14,52 L44,18 L48,22 L18,56 Z"
          fill="#8B5A2B"
          stroke="#121316"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Axe Blade */}
        <path
          d="M34,12 L52,16 Q56,28 48,36 L36,24 Z"
          fill="#94A3B8"
          stroke="#121316"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <path d="M49,17 Q53,26 47,34" fill="none" stroke="#E6DCC8" strokeWidth="2" />
      </svg>
    );
  }

  if (type === 'scroll') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        <rect x="14" y="16" width="36" height="34" fill="#E6DCC8" stroke="#121316" strokeWidth="2.6" />
        <rect x="10" y="12" width="44" height="7" rx="2" fill="#C5A059" stroke="#121316" strokeWidth="2.2" />
        <rect x="10" y="45" width="44" height="7" rx="2" fill="#C5A059" stroke="#121316" strokeWidth="2.2" />
        <line x1="22" y1="25" x2="42" y2="25" stroke="#121316" strokeWidth="2.2" />
        <line x1="22" y1="32" x2="38" y2="32" stroke="#121316" strokeWidth="2.2" />
        <circle cx="40" cy="39" r="3.5" fill="#8B1E24" stroke="#121316" strokeWidth="1.2" />
      </svg>
    );
  }

  if (type === 'none') {
    // Unarmed Fist / Martial Arts Ink Icon
    return (
      <svg viewBox="0 0 64 64" className={className}>
        <path
          d="M18,30 L24,20 L42,20 L48,30 L46,46 L22,46 Z"
          fill="#E6DCC8"
          stroke="#121316"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <line x1="26" y1="20" x2="26" y2="32" stroke="#121316" strokeWidth="2" />
        <line x1="33" y1="20" x2="33" y2="32" stroke="#121316" strokeWidth="2" />
        <line x1="40" y1="20" x2="40" y2="32" stroke="#121316" strokeWidth="2" />
        <rect x="23" y="44" width="21" height="7" fill="#8B1E24" stroke="#121316" strokeWidth="2.2" />
      </svg>
    );
  }

  // Procedural Katana Icon driven by KatanaProceduralSpec (blade length, curvature, hamon, tsuba & hilt wrap)
  const katanaSpec = getKatanaProceduralSpec(type as EquippedWeaponId);
  if (katanaSpec) {
    return <ProceduralKatanaSvg spec={katanaSpec} variant="icon" className={className} />;
  }

  const fallbackSpec = getKatanaProceduralSpec('katana_steel')!;
  return <ProceduralKatanaSvg spec={fallbackSpec} variant="icon" className={className} />;
});

/* ============================================================================
   5. BREATHING GAUGE WITH CRIMSON WAVE / FLAME UKIYŌ-E MOTIF
   ============================================================================ */
export const TaishoBreathingGauge: React.FC<{
  percent: number;
  isHolding: boolean;
}> = React.memo(({ percent, isHolding }) => {
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <div className="relative w-full h-4 bg-[#121316] border-2 border-[#121316] outline outline-1 outline-[#C5A059] -outline-offset-2 overflow-hidden">
      {/* Filled Crimson Wave/Flame Bar */}
      <div
        className="h-full relative transition-all duration-100 origin-left overflow-hidden"
        style={{
          width: `${clamped}%`,
          backgroundColor: isHolding ? '#A6242C' : '#8B1E24',
        }}
      >
        <svg
          viewBox="0 0 220 24"
          preserveAspectRatio="none"
          className="w-[220px] h-full block"
          aria-hidden="true"
        >
          {/* Ukiyo-e Stylized Crimson Crest Waves & Flames */}
          <path
            d="M0,18 Q18,4 36,14 T72,12 T108,14 T144,10 T180,14 T220,10 L220,24 L0,24 Z"
            fill="#C5A059"
            fillOpacity="0.35"
          />
          <path
            d="M0,14 Q14,6 28,13 Q42,20 56,11 Q70,4 84,13 Q98,20 112,11 Q126,5 140,13 Q154,20 168,11 Q182,5 196,13 Q208,19 220,12"
            fill="none"
            stroke="#E6DCC8"
            strokeOpacity="0.65"
            strokeWidth="1.6"
          />
        </svg>
      </div>

      {/* Engraved Tick Marks */}
      <div className="pointer-events-none absolute inset-0 flex justify-between px-[24%]">
        <div className="w-[1.5px] h-full bg-[#121316]/60" />
        <div className="w-[1.5px] h-full bg-[#121316]/60" />
        <div className="w-[1.5px] h-full bg-[#121316]/60" />
      </div>
    </div>
  );
});

/* ============================================================================
   6. BREATHING TECHNIQUE RADIAL WHEEL (Genérico por Estilo Desperto)
   ============================================================================ */
export interface BreathingFormInfo {
  index: number;
  kanji: string;
  name: string;
  desc: string;
  breathCost: number;
  actionType: 'swing' | 'guard' | 'jump' | 'spin';
}

export const TaishoBreathingWheel: React.FC<{
  forms: BreathingFormInfo[];
  styleTitle?: string;
  styleBadge?: string;
  selectedFormIndex: number;
  breathPercent: number;
  onSelectAndTrigger: (form: BreathingFormInfo) => void;
  size?: number;
}> = React.memo(({
  forms,
  styleTitle = 'ESTILO',
  styleBadge = '呼',
  selectedFormIndex,
  breathPercent,
  onSelectAndTrigger,
  size = 196,
}) => {
  const cx = 120;
  const cy = 120;
  const outerR = 110;
  const innerR = 44;
  const count = Math.max(1, forms.length);

  const activeForm = forms.find((f) => f.index === selectedFormIndex) || forms[0];

  const polarToCartesian = (r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeSector = (idx: number) => {
    const step = 360 / count;
    const startAngle = idx * step - step / 2;
    const endAngle = startAngle + step;

    const p1 = polarToCartesian(outerR, startAngle);
    const p2 = polarToCartesian(outerR, endAngle);
    const p3 = polarToCartesian(innerR, endAngle);
    const p4 = polarToCartesian(innerR, startAngle);

    return [
      `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
      `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
      `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
      `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  };

  return (
    <div className="relative select-none" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 240 240"
        className="w-full h-full drop-shadow-[3px_3px_0_#121316]"
      >
        <circle cx={cx} cy={cy} r={outerR + 5} fill="#121316" />
        <circle cx={cx} cy={cy} r={outerR + 2} fill="#C5A059" stroke="#121316" strokeWidth="2" />

        {forms.map((form, i) => {
          const isSelected = form.index === selectedFormIndex;
          const canAfford = breathPercent >= form.breathCost;
          const step = 360 / count;
          const midAngle = i * step;
          const textPos = polarToCartesian((outerR + innerR) / 2, midAngle);

          return (
            <g
              key={form.index}
              onClick={() => onSelectAndTrigger(form)}
              className="cursor-pointer group"
            >
              <path
                d={describeSector(i)}
                fill={
                  isSelected
                    ? '#8B1E24'
                    : canAfford
                    ? '#E6DCC8'
                    : '#B8AD99'
                }
                stroke="#121316"
                strokeWidth="2.2"
                className="transition-colors duration-100 group-hover:fill-[#C5A059]"
              />
              <text
                x={textPos.x}
                y={textPos.y - 3}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={isSelected ? '#E6DCC8' : '#121316'}
                fontSize="10.5"
                fontWeight="800"
                fontFamily="'Noto Serif JP', 'Shippori Mincho', serif"
              >
                {form.kanji}
              </text>
              <text
                x={textPos.x}
                y={textPos.y + 11}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={isSelected ? '#C5A059' : '#8B1E24'}
                fontSize="8.5"
                fontWeight="800"
                fontFamily="'JetBrains Mono', monospace"
              >
                {form.index}ª
              </text>
            </g>
          );
        })}

        <circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="#1B263B"
          stroke="#C5A059"
          strokeWidth="3"
          className={activeForm ? 'cursor-pointer' : ''}
          onClick={() => {
            if (activeForm) onSelectAndTrigger(activeForm);
          }}
        />
        <circle
          cx={cx}
          cy={cy}
          r={innerR - 5}
          fill="none"
          stroke="#8E6BBF"
          strokeWidth="1.2"
          strokeDasharray="3 2"
          pointerEvents="none"
        />
        <text
          x={cx}
          y={cy - 14}
          textAnchor="middle"
          fill="#C5A059"
          fontSize="8.5"
          fontWeight="700"
          pointerEvents="none"
        >
          RESPIRAÇÃO
        </text>
        <text
          x={cx}
          y={cy + 1}
          textAnchor="middle"
          fill="#E6DCC8"
          fontSize="11.5"
          fontWeight="800"
          fontFamily="'Shippori Mincho', serif"
          pointerEvents="none"
        >
          {styleTitle}
        </text>
        <text
          x={cx}
          y={cy + 17}
          textAnchor="middle"
          fill="#8E6BBF"
          fontSize="9"
          fontWeight="800"
          pointerEvents="none"
        >
          {styleBadge} {activeForm ? `${activeForm.index}ª FORMA` : 'ATIVA'}
        </text>
      </svg>
    </div>
  );
});
