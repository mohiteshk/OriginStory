import type { DialogueLine } from '../ui/DialogueSystem';

// ==========================================
// CHAPTER 1: THE WATER-TYPE & THE PASSENGER
// ==========================================
export const CH1_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: "Gokarna trip. Morning one. Neither of us knows we're about to become a whole story yet."
  },
  {
    speaker: 'gf',
    expr: 'terrified',
    portrait: 'gf_ch1_terrified',
    text: 'Okay, quick question. How deep is this river? And why does that waterfall sound angry?'
  },
  {
    speaker: 'me',
    expr: 'happy',
    portrait: 'me_ch1_happy',
    text: "Relax! I am basically a Water-Type Pokémon. Just sit in the front and chill. I've got the steering."
  },
  {
    speaker: 'gf',
    expr: 'squint',
    portrait: 'gf_ch1_squint',
    text: "That sentence did not make me feel better. Wait—you're wearing a life jacket too, right?"
  },
  {
    speaker: 'me',
    expr: 'smirk',
    portrait: 'me_ch1_smirk',
    text: "Details, details. Look at those rapids! That's the fun lane."
  },
  {
    speaker: 'gf',
    expr: 'terrified',
    portrait: 'gf_ch1_terrified',
    text: 'DO NOT steer into the fun lane. Please steer into the boring dry lane.'
  },
  {
    speaker: 'me',
    expr: 'happy',
    portrait: 'me_ch1_happy',
    text: 'No promises! Hold onto the rope!'
  }
];

export const CH1_BANTER = {
  splash1: {
    speaker: 'gf',
    expr: 'uneasy',
    portrait: 'gf_ch1_uneasy',
    text: 'MY SOUL JUST LEFT MY BODY!'
  } as DialogueLine,
  splash2: {
    speaker: 'me',
    expr: 'happy',
    portrait: 'me_ch1_happy',
    text: "WOOO! Bonus points! You're doing great up front!"
  } as DialogueLine,
  waterfall: {
    speaker: 'gf',
    expr: 'scared',
    portrait: 'gf_ch1_scared',
    text: 'I SPECIFICALLY SAID NOT THE WATERFALL!!'
  } as DialogueLine,
  dodge: {
    speaker: 'gf',
    expr: 'squint',
    portrait: 'gf_ch1_squint',
    text: "Why are you smiling like that? You're a menace."
  } as DialogueLine,
  zorbing: {
    speaker: 'me',
    expr: 'smirk',
    portrait: 'me_ch1_smirk',
    text: 'Next up: zorbing! Basically rafting inside a giant hamster ball.'
  } as DialogueLine
};

export interface Ch1CatchPhrase {
  category: 'hit' | 'waterfall' | 'dodge' | 'tease';
  line: DialogueLine;
}

export const CH1_CATCHPHRASES: Ch1CatchPhrase[] = [
  {
    category: 'waterfall',
    line: { speaker: 'gf', expr: 'max_panic', portrait: 'gf_ch1_max_panic', text: "OH GOD WE'RE GOING VERTICAL!" }
  },
  {
    category: 'hit',
    line: { speaker: 'gf', expr: 'scared', portrait: 'gf_ch1_scared', text: "IS THIS STILL CONSIDERED 'CHILL'?!" }
  },
  {
    category: 'hit',
    line: { speaker: 'gf', expr: 'terrified', portrait: 'gf_ch1_terrified', text: 'I AM NEVER TRUSTING A WATER-TYPE AGAIN!' }
  },
  {
    category: 'waterfall',
    line: { speaker: 'gf', expr: 'max_panic', portrait: 'gf_ch1_max_panic', text: 'MY LIFE JUST FLASHED—AND IT WAS ALL WET!' }
  },
  {
    category: 'hit',
    line: { speaker: 'me', expr: 'happy', portrait: 'me_ch1_happy', text: 'WOOO! Free roller coaster!' }
  },
  {
    category: 'tease',
    line: { speaker: 'me', expr: 'smirk', portrait: 'me_ch1_smirk', text: "Just lean forward, you're basically the hood ornament!" }
  },
  {
    category: 'dodge',
    line: { speaker: 'gf', expr: 'scared', portrait: 'gf_ch1_scared', text: 'Why are you steering WITH your eyes closed??' }
  },
  {
    category: 'hit',
    line: { speaker: 'gf', expr: 'uneasy', portrait: 'gf_ch1_uneasy', text: 'Okay, my shoes are officially aquariums now.' }
  },
  {
    category: 'waterfall',
    line: { speaker: 'me', expr: 'smirk', portrait: 'me_ch1_smirk', text: 'Look Ma, no brakes! Straight into the foam!' }
  },
  {
    category: 'dodge',
    line: { speaker: 'gf', expr: 'squint', portrait: 'gf_ch1_squint', text: 'Did we just bounce off a boulder sideways?!' }
  },
  {
    category: 'tease',
    line: { speaker: 'me', expr: 'happy', portrait: 'me_ch1_happy', text: 'Free river facial! Skincare routine unlocked!' }
  },
  {
    category: 'hit',
    line: { speaker: 'gf', expr: 'terrified', portrait: 'gf_ch1_terrified', text: 'MY GLASSES HAVE WINDSHIELD WIPERS IN MY DREAMS NOW!' }
  },
  {
    category: 'tease',
    line: { speaker: 'gf', expr: 'uneasy', portrait: 'gf_ch1_uneasy', text: "If we flip, I'm telling everyone you pushed me!" }
  },
  {
    category: 'waterfall',
    line: { speaker: 'me', expr: 'happy', portrait: 'me_ch1_happy', text: 'Squirtle used Hydro Pump! Super effective on passenger!' }
  }
];

export const CH1_FINALE_CREST_ME: DialogueLine = {
  speaker: 'me',
  expr: 'smirk',
  portrait: 'me_ch1_smirk',
  text: 'Oh hey, the river gets really quiet up here!'
};

export const CH1_FINALE_CREST_GF: DialogueLine = {
  speaker: 'gf',
  expr: 'max_panic',
  portrait: 'gf_ch1_max_panic',
  text: 'WHERE DID THE REST OF THE RIVER GO?!'
};

export const CH1_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'drenched',
    portrait: 'gf_ch1_drenched',
    text: 'I survived. Barely. I think half the river is currently in my ears.'
  },
  {
    speaker: 'me',
    expr: 'waterfall_wet',
    portrait: 'me_ch1_happy',
    text: 'See? Totally fine! Told you I had steering handled.'
  },
  {
    speaker: 'gf',
    expr: 'drenched',
    portrait: 'gf_ch1_drenched',
    text: 'You literally pointed us straight into every single drop.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    portrait: 'me_ch1_terrified',
    text: "...Wait. You were actually terrified, weren't you?"
  },
  {
    speaker: 'gf',
    expr: 'smirk',
    portrait: 'gf_ch1_smirk',
    text: 'Oh, NOW he realizes. You owe me a drink tonight.'
  },
  {
    speaker: 'narrator',
    text: 'And honestly, somehow we still did zorbing and the rest of the water activities that morning.'
  }
];

// ==========================================
// CHAPTER 2: THE CARROM SHARK
// ==========================================
export const CH2_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'Evening. Beers out, group stories going around, and a slightly dusty carrom board in the corner.'
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: "So... fancy a quick game? I should warn you, I've played a fair bit."
  },
  {
    speaker: 'gf',
    expr: 'smirk',
    text: "Sure. Just don't blame the beer when you lose."
  },
  {
    speaker: 'narrator',
    text: 'Two minutes into the match, I noticed three things about her.'
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'One: she plays carrom like she owns the board. Two: no restrictions, no weird expectations, zero drama.'
  },
  {
    speaker: 'me',
    expr: 'dizzy',
    text: 'Three: she can seriously hold her own with a beer in one hand and a striker in the other.'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: 'Your turn! Unless you need a second to admire that shot.'
  }
];

export const CH2_BANTER = {
  aiPocket: {
    speaker: 'gf',
    expr: 'carrom_focused',
    text: 'Too easy. Next.'
  } as DialogueLine,
  beerSip: {
    speaker: 'me',
    expr: 'drunk_mid',
    text: 'Group stories are peak tonight... why is the board gently tilting?'
  } as DialogueLine,
  beerSipHeavy: {
    speaker: 'me',
    expr: 'drunk_max',
    text: 'I see THREE strikers! Aiming for the middle one, wish me luck!'
  } as DialogueLine,
  gfTipsy: {
    speaker: 'gf',
    expr: 'tipsy',
    text: 'Hehe, cheers! Watch me sink this anyway.'
  } as DialogueLine,
  gfDrunkMid: {
    speaker: 'gf',
    expr: 'drunk_mid',
    text: 'Wait this beer is actually great—still beating you though!'
  } as DialogueLine,
  gfDrunkMax: {
    speaker: 'gf',
    expr: 'drunk_max',
    text: '*Hic* Wait which pocket did I call? Doesn’t matter, it went in!'
  } as DialogueLine,
  queenPocket: {
    speaker: 'gf',
    expr: 'carrom_focused',
    text: 'RED QUEEN! Now sink a cover coin to lock those points in!'
  } as DialogueLine,
  queenCovered: {
    speaker: 'gf',
    expr: 'carrom_focused',
    text: 'COVERED! Red Queen locked—zero mercy on the board!'
  } as DialogueLine,
  queenReturned: {
    speaker: 'gf',
    expr: 'smirk',
    text: 'No cover! Queen goes right back to the center!'
  } as DialogueLine,
  scratch: {
    speaker: 'gf',
    expr: 'smirk',
    text: 'Did you just pocket your own striker? Legendary.'
  } as DialogueLine,
  playerMiss: {
    speaker: 'gf',
    expr: 'happy',
    text: 'Aw, was the wind too strong indoors?'
  } as DialogueLine,
  playerHitMe: {
    speaker: 'me',
    expr: 'smirk',
    text: 'Boom! Still got it!'
  } as DialogueLine,
  playerHitGf: {
    speaker: 'gf',
    expr: 'carrom_focused',
    text: 'Cute. Watch this.'
  } as DialogueLine,
  lateMatch: {
    speaker: 'narrator',
    text: 'Somewhere between the stories and the laughter, I realized I really liked her.'
  } as DialogueLine
};

export const CH2_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'drunk_mid',
    text: 'Good game! Maybe practice on a flat table next time.'
  },
  {
    speaker: 'me',
    expr: 'drunk_max',
    text: "In my defense... you're terrifyingly good at this. And the beers helped. Or hurt. Unclear."
  },
  {
    speaker: 'gf',
    expr: 'tipsy',
    text: 'Honestly, this has been a really fun night.'
  },
  {
    speaker: 'me',
    expr: 'dizzy',
    text: "Best group night in a while. Definitely didn't expect to get this thoroughly humbled."
  },
  {
    speaker: 'narrator',
    text: 'Note to self: strong-willed, effortless aim, dangerous at carrom. 10/10.'
  }
];

// ==========================================
// CHAPTER 3: PEAK FITNESS VS. NO GLASSES
// ==========================================
export const CH3_WATERFALL_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'Next morning. First stop: a waterfall. Predictably, one of us stayed firmly on dry land.'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "I'm claiming this dry boulder! Zero water touching my shoes today."
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: "Oh, the dry boulder? That sounds like a personal challenge for a Water-Type."
  }
];

export const CH3_WATERFALL_SPLASH_HIT_REACTIONS: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'uneasy',
    text: 'HEY! I specifically picked the dry boulder!!'
  },
  {
    speaker: 'gf',
    expr: 'scared',
    text: 'STOP SPLASHING! My glasses are getting river-fogged!'
  },
  {
    speaker: 'gf',
    expr: 'drenched',
    text: "OKAY THAT'S IT! Go jump off that cliff before I push you in!"
  }
];

export const CH3_WATERFALL_BEFORE_JUMP: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'drenched',
    text: 'Since you have SO much energy—go climb those rocks and show me this legendary cliff jump.'
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: 'Watch and learn. Climbing the slippery rocks in 3... 2...'
  }
];

export const CH3_WATERFALL_AFTER: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'waterfall_wet',
    text: 'OH YEAH! Did you see the airtime on that?!'
  },
  {
    speaker: 'gf',
    expr: 'squint',
    text: 'Yeah... totally. Very high.'
  },
  {
    speaker: 'narrator',
    text: "Did she think it was impressive? Or just 'stupid boys'? Honestly, I never asked—and I don't want to find out."
  }
];

export const CH3_BUS_TRANSIT: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'After the waterfall... next stop: Gokarna Beach!'
  },
  {
    speaker: 'gf',
    expr: 'squint',
    text: 'Wait—are you already taking your shirt off inside the bus?!'
  },
  {
    speaker: 'me',
    expr: 'beach_flex',
    text: 'Peak fitness window is open! Sun is out, sunglasses on, zero shame!'
  }
];

export const CH3_BEACH_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'Then came the Gokarna beach trek. Sun out, coastal trail winding down to the waves.'
  },
  {
    speaker: 'me',
    expr: 'beach_flex',
    text: 'Peak fitness era. Sunglasses on. Shirt off. Time to walk down together.'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "Lead the way! Just don't expect me to go anywhere near deep ocean water."
  }
];

export const CH3_BEACH_TREK_STOPS: DialogueLine[][] = [
  [
    {
      speaker: 'gf',
      expr: 'happy',
      text: 'Okay, this cliff view over the bay is actually unreal.'
    },
    {
      speaker: 'me',
      expr: 'smirk',
      text: 'Right? Almost as good as my waterfall dive earlier.'
    }
  ],
  [
    {
      speaker: 'narrator',
      text: 'Walking down the wooden steps with the ocean breeze—that was the exact moment it hit me: I was seriously attracted to her.'
    },
    {
      speaker: 'me',
      expr: 'happy',
      text: 'Careful on the sand stairs! Here, watch the drop.'
    }
  ],
  [
    {
      speaker: 'gf',
      expr: 'happy',
      text: "I'm stopping right here on the dry sand! Ankle-deep is my absolute legal limit."
    },
    {
      speaker: 'me',
      expr: 'beach_flex',
      text: 'Cool, watch me hit a quick casual beach pose by the waves.'
    }
  ]
];

export const CH3_BEACH_BANTER = {
  flex: {
    speaker: 'me',
    expr: 'beach_exertion',
    text: 'Casual stretch... HNNNGH—definitely not flexing!'
  } as DialogueLine,
  flex2: {
    speaker: 'me',
    expr: 'beach_exertion',
    text: 'Sun hit the shoulders just right! PEAK PUMP #2!'
  } as DialogueLine,
  flex3: {
    speaker: 'me',
    expr: 'beach_exertion',
    text: '3-flex charm streak! Surely she is totally mesmerized right now!'
  } as DialogueLine,
  pov: {
    speaker: 'gf',
    expr: 'squint',
    text: 'Wait... is that you waving? Or a very determined blurry palm tree?'
  } as DialogueLine
};

export interface ShackStoryTopic {
  id: string;
  title: string;
  lines: DialogueLine[];
}

export const CH3_SHACK_INTRO: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'Sunset at the beach shack. Cold beers, seafood platter, fairy lights—and hours of actual conversation.'
  },
  {
    speaker: 'gf',
    expr: 'smirk',
    text: 'Alright, golden hour table is ours. What are we talking about first?'
  }
];

export const CH3_SHACK_TOPICS: ShackStoryTopic[] = [
  {
    id: 'river',
    title: 'The River Incident',
    lines: [
      {
        speaker: 'gf',
        expr: 'drenched',
        text: 'You looked me dead in the eyes and said "sit in front and chill" before steering into EVERY rapid.'
      },
      {
        speaker: 'me',
        expr: 'happy',
        text: 'Hey, you got the authentic front-row Gokarna Splash Mountain experience!'
      }
    ]
  },
  {
    id: 'carrom',
    title: 'Carrom Queen Secrets',
    lines: [
      {
        speaker: 'me',
        expr: 'dizzy',
        text: 'Still trying to figure out how your aim got BETTER with every beer while the board spun for me.'
      },
      {
        speaker: 'gf',
        expr: 'carrom_focused',
        text: 'Years of quiet practice. Never challenge someone who holds a beer and still pockets the Queen.'
      }
    ]
  },
  {
    id: 'jump',
    title: 'Why I Jumped',
    lines: [
      {
        speaker: 'gf',
        expr: 'smirk',
        text: 'Be honest. Did you jump off that waterfall just to show off?'
      },
      {
        speaker: 'me',
        expr: 'nervous',
        text: 'Look... it was 40% Water-Type instincts and 60% hoping you were watching. Wait—were you even wearing glasses?'
      }
    ]
  },
  {
    id: 'impressions',
    title: 'First Impressions',
    lines: [
      {
        speaker: 'gf',
        expr: 'happy',
        text: 'Honestly? Between the goofy confidence and zero drama, this trip turned out way better than I expected.'
      },
      {
        speaker: 'me',
        expr: 'happy',
        text: 'Same. Best sunset of the whole trip, right here.'
      }
    ]
  }
];

export const CH3_BEACH_AFTER: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'nervous',
    text: "Problem #1: she hates water, so she won't come near me. Problem #2: she can't see anything without her glasses!"
  },
  {
    speaker: 'gf',
    expr: 'squint',
    text: 'Did you just say something, smudge?'
  }
];

export const CH3_SHOWER_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'After sunset, we were completely sticky and salty from bathing in the water—and the overnight bus ride back was already intimidating.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'We badly need a proper bath before boarding that bus... wait, why is the beachside bathroom tap dry?!'
  },
  {
    speaker: 'gf',
    expr: 'uneasy',
    text: 'Bathroom water is completely out! So we bought TWO Bisleri bottles. Emergency bottle shower time!'
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: 'Pour carefully on sticky salt patches, scrub fast, and save every drop!'
  }
];

export const CH3_SHOWER_BANTER = {
  bottleTwo: {
    speaker: 'gf',
    expr: 'uneasy',
    text: 'Bottle #1 empty! Cracking open the last Bisleri bottle—make it count!'
  } as DialogueLine,
  halfWater: {
    speaker: 'gf',
    expr: 'terrified',
    text: 'Save some for my feet! Salt and sand are literally everywhere!'
  } as DialogueLine,
  lowWater: {
    speaker: 'me',
    expr: 'nervous',
    text: 'Final droplets remaining! Ration mode!'
  } as DialogueLine
};

export const CH3_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'happy',
    text: 'We really just showered out of two drinking bottles and called it a day.'
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'Gokarna core memory unlocked. Sunset was pretty great too, though.'
  },
  {
    speaker: 'gf',
    expr: 'smirk',
    text: "True. Even if I couldn't see half your beach performance."
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'You know what, maybe that worked in my favor.'
  }
];

// ==========================================
// CHAPTER 4: THE MARATHAHALLI GAMBIT
// ==========================================
export const CH4_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: "Overnight sleeper bus back to Bangalore. Everyone else in the dark cabin starts swapping horror stories..."
  },
  {
    speaker: 'narrator',
    text: 'Chudail sightings on lonely highways. Then a creepy story about a guy who committed suicide in a hostel over JEE pressure.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: "(Great. I HATE horror stories. And she doesn't even know that about me yet...)"
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "You're super quiet over there. Everything good?"
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: "(Plus I want to ask her out before Bangalore morning arrives. Welcome to the double boss fight.)"
  }
];

export const CH4_ENEMY_THOUGHTS = [
  '"What if she says no and the next 4 hours are awkward silence?"',
  '"That chudail story was WAY too detailed... don\'t look out the window!"',
  '"JEE hostel ghost + asking someone out = 180 BPM heart rate!"',
  '"Maybe wait for morning? Wait—morning is almost here!"'
];

export const CH4_MARATHAHALLI_CALLOUT: DialogueLine = {
  speaker: 'narrator',
  text: "Morning light hits the windows! Conductor shouts: 'Next stop — MARATHAHALLI!' (One stop BEFORE my actual drop!)"
};

export const CH4_GET_OFF_LINE: DialogueLine = {
  speaker: 'me',
  expr: 'nervous',
  text: "Morning already... I'm getting down right here at Marathahalli. Here goes nothing!"
};

export const CH4_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'Hey—before I get down... do you want to go out sometime?'
  },
  {
    speaker: 'gf',
    expr: 'shy_surprised',
    text: 'Sure.'
  },
  {
    speaker: 'me',
    expr: 'shocked_happy',
    text: 'Really?!'
  },
  {
    speaker: 'gf',
    expr: 'laugh',
    text: 'Yes, sure.'
  },
  {
    speaker: 'me',
    expr: 'beaming',
    text: 'Then I will call you.'
  },
  {
    speaker: 'narrator',
    text: 'She waved goodbye from the bus, assuming I lived right at Marathahalli. As the bus pulled away in morning traffic, I quietly checked for an auto—because my actual stop was still way ahead.'
  },
  {
    speaker: 'me',
    expr: 'beaming',
    text: 'Worth every extra kilometer.'
  }
];

// ==========================================
// CHAPTER 5: THE FIRST DATE (THE ARCADE)
// ==========================================
export const CH5_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'First official date! Bangalore mall arcade. Flashing neon lights, basketball hoops, and zero 2-bottle showers.'
  },
  {
    speaker: 'gf',
    expr: 'arcade_smirk',
    text: 'Wait—before we play anything. Why WERE you still standing at the Marathahalli bus stop waiting for an auto after my bus left?!'
  },
  {
    speaker: 'me',
    expr: 'arcade_nervous',
    text: 'Okay, busted! My actual stop was further ahead. I just panicked and got off early so I could ask you out!'
  },
  {
    speaker: 'gf',
    expr: 'arcade_amused',
    text: "Haha, okay, that's actually sweet. Now let's see if you're better at arcade games than bus geography!"
  },
  {
    speaker: 'me',
    expr: 'arcade_happy',
    text: 'Oh, it is ON. Pick a booth!'
  }
];

export const CH5_SHOOTER_INTRO: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'arcade_smirk',
    text: "Cover my flank! Those pixel monsters don't stand a chance."
  },
  {
    speaker: 'gf',
    expr: 'arcade_amused',
    text: 'Try hitting the screen, Water-Type!'
  }
];

export const CH5_BOWLING_INTRO: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'arcade_smirk',
    text: 'My domain. Watch the pins disappear.'
  },
  {
    speaker: 'me',
    expr: 'arcade_nervous',
    text: 'Please let me get at least one spare...'
  }
];

export const CH5_BALLTOSS_INTRO: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'arcade_happy',
    text: 'Alright, last shot for the tickets! Aim for the middle doll!'
  },
  {
    speaker: 'gf',
    expr: 'arcade_excited',
    text: "Ooh, that's enough for the prize counter!"
  }
];

export const CH5_BANTER = {
  strike: {
    speaker: 'gf',
    expr: 'arcade_excited',
    text: 'STRIKE!! Ticket jackpot incoming!'
  } as DialogueLine,
  spare: {
    speaker: 'gf',
    expr: 'arcade_happy',
    text: 'CLEAN SPARE! Okay, maybe you actually practiced!'
  } as DialogueLine,
  gutter: {
    speaker: 'gf',
    expr: 'arcade_amused',
    text: 'Bold strategy aiming for the gutter, Water-Type.'
  } as DialogueLine,
  redMonster: {
    speaker: 'gf',
    expr: 'arcade_amused',
    text: 'Wrong color, sharpshooter! Stop zapping the red bombs!'
  } as DialogueLine,
  crash: {
    speaker: 'me',
    expr: 'arcade_proud',
    text: 'BOOM! Knocked the whole pyramid flat!'
  } as DialogueLine
};

export const CH5_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'We counted up every single ticket and walked out victorious with the most prestigious relic in the mall.'
  },
  {
    speaker: 'me',
    expr: 'arcade_proud',
    text: 'Behold: the Legendary Knockoff Nerf Gun.'
  },
  {
    speaker: 'gf',
    expr: 'arcade_excited',
    text: "Honestly? Still one of the best trophies I've ever won."
  },
  {
    speaker: 'me',
    expr: 'arcade_happy',
    text: 'Better than winning carrom?'
  },
  {
    speaker: 'gf',
    expr: 'arcade_amused',
    text: "Let's not get crazy. Happy first date, Water-Type."
  },
  {
    speaker: 'narrator',
    text: 'End of Volume 1. Next up... Udaipur? Meeting the friends? Stay tuned for future updates!'
  }
];
