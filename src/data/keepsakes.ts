export interface KeepsakeMeta {
  id: string;
  name: string;
  chapterId: string;
  chapterLabel: string;
  iconKey: string;
  tagline: string;
  description: string;
}

export const KEEPSAKES: KeepsakeMeta[] = [
  {
    id: 'raft_paddle',
    name: 'Mini Raft Paddle',
    chapterId: 'ch1',
    chapterLabel: 'Chapter 1: Kali River',
    iconKey: 'keepsake_raft_paddle',
    tagline: 'Official Water-Type Equipment',
    description:
      'Slightly chewed by river rocks, 100% soaked. Reminds us of the exact moment "just sit in front and chill" became a legendary betrayal.'
  },
  {
    id: 'carrom_striker',
    name: 'Lucky Carrom Striker',
    chapterId: 'ch2',
    chapterLabel: 'Chapter 2: Gokarna Homestay',
    iconKey: 'keepsake_carrom_striker',
    tagline: 'Zero Friction, Negative Mercy',
    description:
      'Powdered to perfection and allegedly cursed against beer-fueled overconfidence. She still insists she was "just warming up."'
  },
  {
    id: 'water_bottles',
    name: 'Two Empty Water Bottles',
    chapterId: 'ch3',
    chapterLabel: 'Chapter 3: Kudle Beach',
    iconKey: 'keepsake_water_bottles',
    tagline: 'Emergency Sand-Removal Kit',
    description:
      'Two 1-liter plastic heroes that fought an entire Gokarna beach worth of sand in a tiny shack shower. Never forget their sacrifice.'
  },
  {
    id: 'bus_ticket',
    name: 'Marathahalli Bus Ticket',
    chapterId: 'ch4',
    chapterLabel: 'Chapter 4: Overnight Bus',
    iconKey: 'keepsake_bus_ticket',
    tagline: 'One Stop Early, Zero Regrets',
    description:
      'Crumpled, slightly ink-smudged proof that getting off at Marathahalli to beat your own brain in a boss fight was the smartest move ever.'
  },
  {
    id: 'nerf_gun',
    name: 'Knockoff Nerf Gun',
    chapterId: 'ch5',
    chapterLabel: 'Chapter 5: The First Date',
    iconKey: 'keepsake_nerf_gun',
    tagline: 'Legendary Arcade Loot',
    description:
      'Bright orange, questionably accurate, and paid for with questionable bowling form. The proud crown jewel of our very first official date.'
  }
];

export function getKeepsakeById(id: string): KeepsakeMeta | undefined {
  return KEEPSAKES.find((k) => k.id === id);
}
