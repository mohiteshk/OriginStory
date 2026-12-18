export interface ChapterMeta {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  sceneKey: string;
  keepsakeId: string;
  photoKey: string;
  thumbKey: string;
  location: string;
  polaroidCaption: string;
  photoNote: string;
  altPhotoNote: string;
  accentColor: string;
}

export interface DlcTeaserMeta {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  teaserNote: string;
}

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 'ch1',
    number: 1,
    title: 'The Water-Type & The Passenger',
    subtitle: 'Gokarna River Rafting',
    sceneKey: 'Chapter1RaftingScene',
    keepsakeId: 'raft_paddle',
    photoKey: 'photo_ch1',
    thumbKey: 'thumb_ch1',
    location: 'Kali River Rapids',
    polaroidCaption: 'Ch. 1 - "Sit in front & chill!"',
    photoNote:
      'Turns out "just sit in front and chill" translates to eating 40 gallons of river water while I lived my best Squirtle life in the back.',
    altPhotoNote:
      'We dodged half the splashes, hit three boulders sideways, and somehow still laughed the entire river down. Peak rafting form.',
    accentColor: '#3b82f6'
  },
  {
    id: 'ch2',
    number: 2,
    title: 'The Carrom Shark',
    subtitle: 'Homestay Table Showdown',
    sceneKey: 'Chapter2CarromScene',
    keepsakeId: 'carrom_striker',
    photoKey: 'photo_ch2',
    thumbKey: 'thumb_ch2',
    location: 'Gokarna Homestay',
    polaroidCaption: 'Ch. 2 - Zero Mercy on the Board',
    photoNote:
      'Note to future self: Never underestimate the quiet one at the carrom board—especially after three sips of beer.',
    altPhotoNote:
      'Against all odds (and physics), I somehow sank a shot while the room wobbled. She still claims she went easy on me.',
    accentColor: '#d97706'
  },
  {
    id: 'ch3',
    number: 3,
    title: 'Peak Fitness vs. No Glasses',
    subtitle: 'Waterfall, Beach & 2 Bottles',
    sceneKey: 'Chapter3BeachScene',
    keepsakeId: 'water_bottles',
    photoKey: 'photo_ch3',
    thumbKey: 'thumb_ch3',
    location: 'Kudle Beach & Waterfall',
    polaroidCaption: 'Ch. 3 - 4 Pixels of Pure Fitness',
    photoNote:
      'I jumped off a waterfall and flexed on the beach in full HD. Without her glasses, I was apparently a majestic beige smudge.',
    altPhotoNote:
      'Half-exfoliated by Gokarna sand, out of bottled water, and still blurry without her specs—yet somehow that made it unforgettable.',
    accentColor: '#10b981'
  },
  {
    id: 'ch4',
    number: 4,
    title: 'The Marathahalli Gambit',
    subtitle: 'Overnight Bus Boss Fight',
    sceneKey: 'Chapter4BusScene',
    keepsakeId: 'bus_ticket',
    photoKey: 'photo_ch4',
    thumbKey: 'thumb_ch4',
    location: 'NH48 -> Marathahalli',
    polaroidCaption: 'Ch. 4 - One Stop Early',
    photoNote:
      'Defeated my own overthinking one stop before Bangalore. Best impulse exit off an overnight sleeper bus in history.',
    altPhotoNote:
      'Panic-confidence still counts as confidence! Asked her out at Marathahalli and got the best "YES" of my life.',
    accentColor: '#8b5cf6'
  },
  {
    id: 'ch5',
    number: 5,
    title: 'The First Date',
    subtitle: 'Arcade Ticket Hustle',
    sceneKey: 'Chapter5ArcadeScene',
    keepsakeId: 'nerf_gun',
    photoKey: 'photo_ch5',
    thumbKey: 'thumb_ch5',
    location: 'Bangalore Arcade',
    polaroidCaption: 'Ch. 5 - Legendary Prize Acquired',
    photoNote:
      'Official First Date status: Locked in. Arcade tickets cashed out. One glorious knockoff Nerf gun to guard our living room forever.',
    altPhotoNote:
      'Even with the "First Date Discount" from the arcade clerk, we walked out champions with the finest plastic blaster money could buy.',
    accentColor: '#ec4899'
  }
];

export const DLC_TEASER: DlcTeaserMeta = {
  id: 'vol2_udaipur',
  title: 'Volume 2: Udaipur',
  subtitle: 'Lakes, Palaces & Chaos',
  tag: 'COMING SOON',
  teaserNote:
    'Volume 2: Udaipur DLC is currently brewing! Expect rooftop chai, questionable navigation around Lake Pichola, and way too many candid photos.'
};

export function getChapterById(id: string): ChapterMeta | undefined {
  return CHAPTERS.find((c) => c.id === id);
}
