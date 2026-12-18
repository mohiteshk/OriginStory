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
    text: 'Okay, quick question. How deep is this river? And why does that waterfall sound angry?'
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: "Relax! I am basically a Water-Type Pokémon. Just sit in the front and chill. I've got the steering."
  },
  {
    speaker: 'gf',
    expr: 'squint',
    text: "That sentence did not make me feel better. Wait—you're wearing a life jacket too, right?"
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: "Details, details. Look at those rapids! That's the fun lane."
  },
  {
    speaker: 'gf',
    expr: 'terrified',
    text: 'DO NOT steer into the fun lane. Please steer into the boring dry lane.'
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'No promises! Hold onto the rope!'
  }
];

export const CH1_BANTER = {
  splash1: {
    speaker: 'gf',
    expr: 'terrified',
    text: 'MY SOUL JUST LEFT MY BODY!'
  } as DialogueLine,
  splash2: {
    speaker: 'me',
    expr: 'happy',
    text: "WOOO! Bonus points! You're doing great up front!"
  } as DialogueLine,
  waterfall: {
    speaker: 'gf',
    expr: 'terrified',
    text: 'I SPECIFICALLY SAID NOT THE WATERFALL!!'
  } as DialogueLine,
  dodge: {
    speaker: 'gf',
    expr: 'squint',
    text: "Why are you smiling like that? You're a menace."
  } as DialogueLine,
  zorbing: {
    speaker: 'me',
    expr: 'smirk',
    text: 'Next up: zorbing! Basically rafting inside a giant hamster ball.'
  } as DialogueLine
};

export const CH1_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'terrified',
    text: 'I survived. Barely. I think half the river is currently in my ears.'
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'See? Totally fine! Told you I had steering handled.'
  },
  {
    speaker: 'gf',
    expr: 'squint',
    text: 'You literally pointed us straight into every single drop.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: "...Wait. You were actually terrified, weren't you?"
  },
  {
    speaker: 'gf',
    expr: 'smirk',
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
    expr: 'smirk',
    text: 'Too easy. Next.'
  } as DialogueLine,
  beerSip: {
    speaker: 'me',
    expr: 'dizzy',
    text: 'Group stories are peak tonight... why is the board gently tilting?'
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
    expr: 'smirk',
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
    expr: 'smirk',
    text: 'Good game! Maybe practice on a flat table next time.'
  },
  {
    speaker: 'me',
    expr: 'dizzy',
    text: "In my defense... you're terrifyingly good at this. And the beers helped. Or hurt. Unclear."
  },
  {
    speaker: 'gf',
    expr: 'happy',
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
    text: "I'll guard the bags! You go ahead and do your dramatic cliff thing."
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: "Watch and learn. Remember, I'm a Water-Type."
  }
];

export const CH3_WATERFALL_AFTER: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'happy',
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

export const CH3_BEACH_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'Then came the Gokarna beach trek. Sun out, waves rolling in—that’s when it hit me: I was seriously attracted to her.'
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: 'Peak fitness era. Sunglasses on. Shirt off. Time to turn on the charm.'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "I'm just gonna stay right here where the ocean can't touch my knees."
  }
];

export const CH3_BEACH_BANTER = {
  flex: {
    speaker: 'me',
    expr: 'smirk',
    text: 'Casual stretch. Definitely not flexing.'
  } as DialogueLine,
  pov: {
    speaker: 'gf',
    expr: 'squint',
    text: 'Wait... is that you waving? Or a very determined blurry palm tree?'
  } as DialogueLine
};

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
    text: 'After sunset, beers, and actually opening up at the beach shack, came the real Gokarna survival test.'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: 'Okay, shower time! Wait... why did they hand us TWO water bottles?'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'This is new territory for all of us. Scrub fast, conserve every drop!'
  }
];

export const CH3_SHOWER_BANTER = {
  halfWater: {
    speaker: 'gf',
    expr: 'terrified',
    text: 'Save some for my feet! Sand is literally everywhere!'
  } as DialogueLine,
  lowWater: {
    speaker: 'me',
    expr: 'nervous',
    text: 'Droplets remaining! Ration mode!'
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
    text: "The overnight bus back to Bangalore. Trip's ending. Clock's ticking. One massive internal crisis incoming."
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'Okay, brain. Should I just ask her out right now on the bus?'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: 'That sunset photo turned out so nice! Thanks again for steering us alive.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: "DON'T DO IT! If she says no, the entire ride back to Bangalore gets painfully awkward and ruins her trip."
  },
  {
    speaker: 'narrator',
    text: 'Dinner stop came and went. Still debating. Still sweating. Welcome to the boss fight.'
  }
];

export const CH4_ENEMY_THOUGHTS = [
  '"What if she says no and the next 6 hours are dead silence?"',
  '"Wait until the dinner stop! ...Oh wait, you already skipped dinner."',
  '"Maybe just text her next week? No, that feels cowardly."'
];

export const CH4_MARATHAHALLI_CALLOUT: DialogueLine = {
  speaker: 'narrator',
  text: "Conductor shouts: 'Next stop — MARATHAHALLI!' That's one stop BEFORE my actual drop!"
};

export const CH4_GET_OFF_LINE: DialogueLine = {
  speaker: 'me',
  expr: 'nervous',
  text: "Wait... I'm actually getting off at Marathahalli. Here goes nothing."
};

export const CH4_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'Hey—before I get down... do you want to go out sometime? Like, just the two of us?'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "Yeah! I'd love that. Wait—isn't your stop further ahead?"
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'Worth every extra kilometer.'
  },
  {
    speaker: 'me',
    expr: 'dizzy',
    text: 'She said yes. She actually said YES. I am grinning like an idiot on the side of the road.'
  },
  {
    speaker: 'narrator',
    text: 'Best early bus exit in Bangalore history.'
  }
];

// ==========================================
// CHAPTER 5: THE FIRST DATE (THE ARCADE)
// ==========================================
export const CH5_SETUP: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'First official date. No rivers. No 2-bottle showers. Just pure flashing lights and arcade chaos.'
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'So! What are we conquering first?'
  },
  {
    speaker: 'gf',
    expr: 'smirk',
    text: 'Everything with a high score. Hope you brought your carrom energy—wait, never mind.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'Ouch. Right out the gate.'
  }
];

export const CH5_SHOOTER_INTRO: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'smirk',
    text: "Cover my flank! Those pixel monsters don't stand a chance."
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: 'Try hitting the screen, Water-Type!'
  }
];

export const CH5_BOWLING_INTRO: DialogueLine[] = [
  {
    speaker: 'gf',
    expr: 'smirk',
    text: 'My domain. Watch the pins disappear.'
  },
  {
    speaker: 'me',
    expr: 'nervous',
    text: 'Please let me get at least one spare...'
  }
];

export const CH5_BALLTOSS_INTRO: DialogueLine[] = [
  {
    speaker: 'me',
    expr: 'happy',
    text: 'Alright, last shot for the tickets! Aim for the middle doll!'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "Ooh, that's enough for the prize counter!"
  }
];

export const CH5_DEBRIEF: DialogueLine[] = [
  {
    speaker: 'narrator',
    text: 'We counted up every single ticket and walked out victorious with the most prestigious relic in the mall.'
  },
  {
    speaker: 'me',
    expr: 'smirk',
    text: 'Behold: the Legendary Knockoff Nerf Gun.'
  },
  {
    speaker: 'gf',
    expr: 'happy',
    text: "Honestly? Still one of the best trophies I've ever won."
  },
  {
    speaker: 'me',
    expr: 'happy',
    text: 'Better than winning carrom?'
  },
  {
    speaker: 'gf',
    expr: 'smirk',
    text: "Let's not get crazy. Happy first date, Water-Type."
  },
  {
    speaker: 'narrator',
    text: 'End of Volume 1. Next up... Udaipur? Meeting the friends? Stay tuned for future updates!'
  }
];
