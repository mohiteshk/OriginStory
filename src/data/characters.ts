export const SPEAKER_ME = 'Me';
export const SPEAKER_GF = 'Her';
export const SPEAKER_NARRATOR = 'Narrator';
export const SPEAKER_CLERK = 'Arcade Clerk';

export type SpeakerRole = 'me' | 'gf' | 'narrator' | 'clerk' | 'friend' | 'overthinking';

export type PortraitExpr =
  | 'happy'
  | 'smirk'
  | 'nervous'
  | 'dizzy'
  | 'terrified'
  | 'squint'
  | 'uneasy'
  | 'scared'
  | 'max_panic'
  | 'drenched'
  | 'tipsy'
  | 'drunk_mid'
  | 'drunk_max'
  | 'carrom_focused'
  | 'beach_flex'
  | 'beach_exertion'
  | 'waterfall_wet'
  | 'shocked_happy'
  | 'beaming'
  | 'shy_surprised'
  | 'laugh'
  | 'arcade_happy'
  | 'arcade_smirk'
  | 'arcade_nervous'
  | 'arcade_proud'
  | 'arcade_excited'
  | 'arcade_amused';

const ME_EXPR_FALLBACK: Record<string, string> = {
  happy: 'me_happy',
  smirk: 'me_smirk',
  cool: 'me_smirk',
  nervous: 'me_nervous',
  mildly_nervous: 'me_nervous',
  terrified: 'me_nervous',
  squint: 'me_nervous',
  dizzy: 'me_dizzy',
  blush: 'me_dizzy',
  drunk_mid: 'me_drunk_mid',
  drunk_max: 'me_drunk_max',
  beach_flex: 'me_beach_flex',
  beach_exertion: 'me_beach_exertion',
  waterfall_wet: 'me_waterfall_wet',
  shocked_happy: 'me_shocked_happy',
  beaming: 'me_beaming',
  arcade_happy: 'me_arcade_happy',
  arcade_smirk: 'me_arcade_smirk',
  arcade_nervous: 'me_arcade_nervous',
  arcade_proud: 'me_arcade_proud'
};

const GF_EXPR_FALLBACK: Record<string, string> = {
  happy: 'gf_happy',
  blush: 'gf_happy',
  smirk: 'gf_smirk',
  cool: 'gf_smirk',
  terrified: 'gf_terrified',
  absolute_terror: 'gf_max_panic',
  uneasy: 'gf_uneasy',
  scared: 'gf_scared',
  max_panic: 'gf_max_panic',
  drenched: 'gf_drenched',
  tipsy: 'gf_tipsy',
  drunk_mid: 'gf_drunk_mid',
  drunk_max: 'gf_drunk_max',
  carrom_focused: 'gf_carrom_focused',
  shy_surprised: 'gf_shy_surprised',
  laugh: 'gf_laugh',
  arcade_happy: 'gf_arcade_happy',
  arcade_smirk: 'gf_arcade_smirk',
  arcade_excited: 'gf_arcade_excited',
  arcade_amused: 'gf_arcade_amused',
  nervous: 'gf_scared',
  mildly_nervous: 'gf_uneasy',
  squint: 'gf_squint',
  dizzy: 'gf_tipsy'
};

export function resolveSpeakerName(speaker: string): string {
  switch (speaker) {
    case 'me':
      return SPEAKER_ME;
    case 'gf':
      return SPEAKER_GF;
    case 'narrator':
      return SPEAKER_NARRATOR;
    case 'clerk':
      return SPEAKER_CLERK;
    default:
      return speaker;
  }
}

export function resolvePortraitKey(speaker: string, expr?: string): string | undefined {
  if (speaker === 'narrator') return undefined;
  const e = expr ?? 'happy';
  if (speaker === 'me') return ME_EXPR_FALLBACK[e] ?? 'me_happy';
  if (speaker === 'gf') return GF_EXPR_FALLBACK[e] ?? 'gf_happy';
  if (speaker === 'clerk') return 'clerk_happy';
  if (speaker === 'friend') return 'friend_smirk';
  if (speaker === 'overthinking') return 'brain_boss';
  return undefined;
}

export function getSpeakerPitch(speaker: string): number {
  switch (speaker) {
    case 'me':
      return 450;
    case 'gf':
      return 620;
    case 'narrator':
      return 390;
    case 'clerk':
      return 510;
    default:
      return 460;
  }
}
