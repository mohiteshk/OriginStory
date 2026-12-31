export interface AchievementMeta {
  id: string;
  title: string;
  hint: string;
  chapterLabel: string;
  secret: boolean;
  badge: string;
}

export const ACHIEVEMENTS: AchievementMeta[] = [
  // Chapter 1: Kali River Rafting
  {
    id: 'ch1_rock_free',
    title: 'Smooth Operator',
    hint: 'Finish Kali River rafting with 0 rock hits.',
    chapterLabel: 'Ch.1',
    secret: false,
    badge: '🛶'
  },
  {
    id: 'ch1_close_call_ace',
    title: 'Drift King of Kali',
    hint: 'Trigger 3 or more CLOSE CALL! rock grazes in one run.',
    chapterLabel: 'Ch.1',
    secret: true,
    badge: '💨'
  },
  {
    id: 'ch1_zorb_wave',
    title: 'Golden Zorb Surfer',
    hint: 'Catch the rare Golden Zorb rapid wave.',
    chapterLabel: 'Ch.1',
    secret: true,
    badge: '🌊'
  },
  {
    id: 'ch1_max_multiplier',
    title: 'Squirtle Overdrive',
    hint: 'Build a streak of 5+ to hit the x3 splash multiplier.',
    chapterLabel: 'Ch.1',
    secret: false,
    badge: '💧'
  },
  {
    id: 'ch1_boulder_magnet',
    title: 'Sideways Specialist',
    hint: 'Hit 3+ rocks and reach the alternate rafting ending.',
    chapterLabel: 'Ch.1',
    secret: true,
    badge: '🪨'
  },
  {
    id: 'ch1_full_panic',
    title: 'Maximum Betrayal',
    hint: 'Push her fear gauge all the way to peak panic.',
    chapterLabel: 'Ch.1',
    secret: true,
    badge: '😱'
  },

  // Chapter 2: Carrom Shark
  {
    id: 'ch2_beat_shark',
    title: 'Shark Slayer',
    hint: 'Beat her outright at the carrom board.',
    chapterLabel: 'Ch.2',
    secret: false,
    badge: '🦈'
  },
  {
    id: 'ch2_queen_covered',
    title: 'Long Live the Queen',
    hint: 'Pocket the Red Queen and legally cover her.',
    chapterLabel: 'Ch.2',
    secret: false,
    badge: '👑'
  },
  {
    id: 'ch2_queen_returned',
    title: 'Royal Fumble',
    hint: 'Pocket the Queen without covering her.',
    chapterLabel: 'Ch.2',
    secret: true,
    badge: '😅'
  },
  {
    id: 'ch2_wasted_victory',
    title: 'Beer-Goggle Sniper',
    hint: 'Win or score 3+ coins while at max beer wobble.',
    chapterLabel: 'Ch.2',
    secret: true,
    badge: '🍺'
  },
  {
    id: 'ch2_scratch_oops',
    title: 'Pocketed Myself',
    hint: 'Sink your own striker into a corner pocket.',
    chapterLabel: 'Ch.2',
    secret: true,
    badge: '🕳'
  },

  // Chapter 3: Waterfall & Beach
  {
    id: 'ch3_perfect_dive',
    title: 'Bullet-Time Legend',
    hint: 'Land a great launch and nail all 3 midair stunts.',
    chapterLabel: 'Ch.3',
    secret: false,
    badge: '🦅'
  },
  {
    id: 'ch3_bellyflop',
    title: 'Human Tsunami',
    hint: 'Miss at least two midair stunts for a giant bellyflop.',
    chapterLabel: 'Ch.3',
    secret: true,
    badge: '💦'
  },
  {
    id: 'ch3_moss_slipper',
    title: 'Moss Inspector',
    hint: 'Slip on a mossy rock hold during the cliff scramble.',
    chapterLabel: 'Ch.3',
    secret: true,
    badge: '🌿'
  },
  {
    id: 'ch3_clean_scramble',
    title: 'Mountain Goat',
    hint: 'Climb all 6 rungs with 0 slips and grab a gold hold.',
    chapterLabel: 'Ch.3',
    secret: false,
    badge: '🐐'
  },
  {
    id: 'ch3_photobomb_splash',
    title: 'Paparazzi Denied',
    hint: 'Splash her right during her waterfall selfie pose.',
    chapterLabel: 'Ch.3',
    secret: true,
    badge: '📸'
  },
  {
    id: 'ch3_all_blocks',
    title: 'Matrix Mode',
    hint: 'Witness all 4 cool blocks: kick, punch, kiss & dodge.',
    chapterLabel: 'Ch.3',
    secret: true,
    badge: '🕶'
  },
  {
    id: 'ch3_vista_savor',
    title: 'Scenic Pause',
    hint: 'Linger on the Gokarna cliff overlook for 5+ seconds.',
    chapterLabel: 'Ch.3',
    secret: true,
    badge: '🌅'
  },
  {
    id: 'ch3_peak_flex',
    title: '4 Pixels of Pure Fitness',
    hint: 'Trigger the beach peak-pump flex and HER POV reveal.',
    chapterLabel: 'Ch.3',
    secret: false,
    badge: '💪'
  },
  {
    id: 'ch3_bisleri_frugal',
    title: 'Hydro Homie',
    hint: 'Clean all 10 spots with at least 0.45L Bisleri saved.',
    chapterLabel: 'Ch.3',
    secret: false,
    badge: '🧴'
  },
  {
    id: 'ch3_salty_boarder',
    title: 'Sea-Salt Exfoliated',
    hint: 'Run out of Bisleri water before cleaning all spots.',
    chapterLabel: 'Ch.3',
    secret: true,
    badge: '🧂'
  },

  // Chapter 4: Overnight Bus RPG
  {
    id: 'ch4_ghost_honesty',
    title: 'Zero Horror Movies',
    hint: 'Admit you hate horror in the first bus chat.',
    chapterLabel: 'Ch.4',
    secret: true,
    badge: '👻'
  },
  {
    id: 'ch4_panic_conf',
    title: 'Panic-Confidence Legend',
    hint: 'Hit 0 courage in Story Mode to trigger the comeback.',
    chapterLabel: 'Ch.4',
    secret: true,
    badge: '⚡'
  },
  {
    id: 'ch4_max_vibe',
    title: 'Smooth Sleeper',
    hint: 'Reach Marathahalli with 85%+ Vibe and no panic.',
    chapterLabel: 'Ch.4',
    secret: false,
    badge: '✨'
  },
  {
    id: 'ch4_no_chudail',
    title: 'Hostel Survivor',
    hint: 'Defeat Overthinking with 80+ Courage remaining.',
    chapterLabel: 'Ch.4',
    secret: false,
    badge: '🚌'
  },

  // Chapter 5: The First Date Arcade
  {
    id: 'ch5_bomb_magnet',
    title: 'Red Means Boom',
    hint: 'Zap a red penalty bomb in Monster Shooter.',
    chapterLabel: 'Ch.5',
    secret: true,
    badge: '💣'
  },
  {
    id: 'ch5_gold_hunter',
    title: 'Golden Trigger',
    hint: 'Zap a Golden Bonus monster for +30 TIX.',
    chapterLabel: 'Ch.5',
    secret: false,
    badge: '🎯'
  },
  {
    id: 'ch5_first_strike',
    title: 'Alley Ace',
    hint: 'Bowl a Strike in Mini Bowling.',
    chapterLabel: 'Ch.5',
    secret: false,
    badge: '🎳'
  },
  {
    id: 'ch5_gutter_pity',
    title: 'Sympathy Tickets',
    hint: 'Roll a gutter ball and claim +5 pity tickets.',
    chapterLabel: 'Ch.5',
    secret: true,
    badge: '🥲'
  },
  {
    id: 'ch5_gold_crash',
    title: 'Carnival Demolition',
    hint: 'Topple the gold doll pyramid in Ball Toss Wave 2+.',
    chapterLabel: 'Ch.5',
    secret: true,
    badge: '🎪'
  },
  {
    id: 'ch5_first_date_discount',
    title: "Clerk's Blessing",
    hint: 'Redeem the Nerf Gun below 260 tickets.',
    chapterLabel: 'Ch.5',
    secret: true,
    badge: '🔫'
  },

  // Meta / Scrapbook
  {
    id: 'meta_first_chapter',
    title: 'Scrapbook Opened',
    hint: 'Complete any chapter in Volume 1.',
    chapterLabel: 'Meta',
    secret: false,
    badge: '📖'
  },
  {
    id: 'meta_all_alt_endings',
    title: 'Every Side of the Story',
    hint: 'See both main and alternate endings in all 5 chapters.',
    chapterLabel: 'Meta',
    secret: true,
    badge: '🎭'
  },
  {
    id: 'meta_all_three_stars',
    title: 'Gokarna Completionist',
    hint: 'Earn 3 stars on all 5 chapters.',
    chapterLabel: 'Meta',
    secret: false,
    badge: '🌟'
  },
  {
    id: 'meta_pro_chapter',
    title: 'Pro Debut',
    hint: 'Clear any chapter in Pro Mode.',
    chapterLabel: 'Meta',
    secret: false,
    badge: '🔥'
  },
  {
    id: 'meta_pro_all',
    title: 'No Mercy Run',
    hint: 'Clear all 5 chapters in Pro Mode.',
    chapterLabel: 'Meta',
    secret: true,
    badge: '🏆'
  },
  {
    id: 'meta_gyro_player',
    title: 'Tilt Master',
    hint: 'Finish Chapter 1 or Waterfall with Gyroscope enabled.',
    chapterLabel: 'Meta',
    secret: true,
    badge: '📱'
  },
  {
    id: 'meta_debug_peek',
    title: 'Behind the Curtain',
    hint: 'Open the Chapter 3 Zone Debug Overlay (D or ?debug=1).',
    chapterLabel: 'Meta',
    secret: true,
    badge: '🛠'
  }
];

export function getAchievementById(id: string): AchievementMeta | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
