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
  | 'squint';

const ME_EXPR_FALLBACK: Record<string, string> = {
  happy: 'me_happy',
  smirk: 'me_smirk',
  cool: 'me_smirk',
  nervous: 'me_nervous',
  mildly_nervous: 'me_nervous',
  terrified: 'me_nervous',
  squint: 'me_nervous',
  dizzy: 'me_dizzy',
  blush: 'me_dizzy'
};

const GF_EXPR_FALLBACK: Record<string, string> = {
  happy: 'gf_happy',
  blush: 'gf_happy',
  smirk: 'gf_smirk',
  cool: 'gf_smirk',
  terrified: 'gf_terrified',
  absolute_terror: 'gf_terrified',
  nervous: 'gf_terrified',
  mildly_nervous: 'gf_squint',
  squint: 'gf_squint',
  dizzy: 'gf_happy'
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
