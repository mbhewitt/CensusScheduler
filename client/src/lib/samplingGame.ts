// Random Sampling practice game (#911, Mew 2026-11-29; rebuilt per Mew's
// review 11/30), from the 2026 Random Sampling Guide. Pure: the page plays
// it, the API checks completion with it.
//
// Gate: a vehicle pulls up in your lane. The clicker shows how many you've
// counted so far, so with interval 3 the car that arrives while it reads 2
// is your sample. Three moves: wave + click, wave without a click (LE, water
// trucks, BxB buses), or stop and sample (which clicks too). A sampled car
// goes into a back-and-forth with the driver and passengers, then you write
// the top of one form per person. Airport: passengers walk up to your table,
// some with interval cards from the Shift Lead.

export type GameModule = "airport" | "gate";
export type Move = "click" | "noclick" | "pass" | "sample";
export type VehicleKind =
  | "artcar"
  | "boxtruck"
  | "le"
  | "pickup"
  | "rv"
  | "sedan"
  | "van"
  | "water";

export interface Person {
  face: string;
  kid?: boolean;
  name: string;
}
export interface Line {
  by: number; // cast index; -1 = Shift Lead
  text: string;
}
export interface Option {
  ok: boolean;
  react?: string; // what they say back to a bad line
  text: string;
  why?: string; // why a line is not OK
}
export interface Beat {
  key?: boolean; // the step this situation is about (see keyBeats)
  npc: Line[];
  options: Option[];
}
export interface FormFields {
  lane: number | null;
  mark: "" | "Adult" | "Child" | "Skip" | "Vehicle Veto";
  number: number | null; // clicker # (Gate) or interval card # (Airport)
  person: [number | null, number | null];
  port: "" | "Airport" | "BxB" | "Gate";
  shift: string;
}
export interface Turn {
  arrival: Line[]; // what they say as they come up
  beats: Beat[];
  blowsPast?: boolean; // Gate: the sample car won't stop → Vehicle Veto
  cast: Person[];
  color?: string;
  forms: number; // how many forms the turn ends with when played right
  kind?: VehicleKind;
  move: Move;
  number: number; // the clicker # / card # this turn is about
  outro: Line[];
  scenario: string;
  want: FormFields["mark"][]; // the marks the forms need, one per form
}
export interface GameState {
  answered: number;
  card: number;
  clicker: number;
  correct: number;
  done: Record<string, number>;
  interval: number;
  seen?: Record<string, number>; // times each situation came up
  lane: number;
  last?: string; // the previous turn's situation
  shift: string;
}

export const SCENARIOS: Record<GameModule, Record<string, string>> = {
  gate: {
    "g.pass": "Car that isn't your sample",
    "g.ignore.le": "Law enforcement vehicle",
    "g.ignore.water": "Water truck",
    "g.q.greeters": '"Are you the Greeters?"',
    "g.q.camp": '"How do I find my camp?"',
    "g.notselected": "Unselected car wants a form",
    "g.full": "Everyone fills it out",
    "g.kid": "A kid fills one out too",
    "g.veto.full": "Whole car declines",
    "g.veto.adult": "One adult declines",
    "g.veto.child": "Parent declines for a child",
    "g.skip": "Shift Lead asks you to skip one",
    "g.drivethrough": "Sample car won't stop",
    "g.q.leo": '"Are you cops?"',
    "g.q.ticket": '"We already scanned our tickets"',
  },
  airport: {
    "a.full": "Passenger fills it out",
    "a.veto.adult": "Passenger declines",
    "a.veto.child": "Parent declines for a child",
    "a.skip": "Skip card from the Shift Lead",
    "a.ignore.pilot": "Pilot not entering",
    "a.ignore.returnee": "Returnee",
    "a.ignore.vendor": "Vendor",
    "a.ignore.le": "Law enforcement",
    "a.ignore.crew": "Airport / box office crew",
    "a.ignore.skip": "Ignored passenger with a card",
    "a.notselected": "No card, wants a form",
    "a.q.camp": '"How do I find my camp?"',
  },
};

// the calendar on the 2026 form: full days, with Sun–Tue split AM / PM
export const SHIFTS: Record<string, string> = {
  "27AM": "Sunday the 27th, morning",
  "27PM": "Sunday the 27th, afternoon",
  "28AM": "Monday the 28th, morning",
  "28PM": "Monday the 28th, afternoon",
  "29AM": "Tuesday the 29th, morning",
  "29PM": "Tuesday the 29th, afternoon",
  "30": "Wednesday the 30th",
  "31": "Thursday the 31st",
};

type Rand = () => number;
const pick = <T>(r: Rand, xs: T[]): T => xs[Math.floor(r() * xs.length)];
const shuffle = <T>(r: Rand, xs: T[]): T[] =>
  xs
    .map((x) => [r(), x] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);
const ok = (text: string): Option => ({ ok: true, text });
const no = (text: string, why: string, react: string): Option => ({
  ok: false,
  react,
  text,
  why,
});
// Mew 11/30: now and then a 4th line that's wrong too: swearing, or
// unloading your own day on them
const OFF: [string, string, string][] = [
  [
    "Before we start: you guys got any booze in there?",
    "Never ask participants for anything, booze least of all. You're on shift.",
    "Uh… is that part of the survey?",
  ],
  [
    "Holy sh*t, finally! Do you know how long I've been standing out here?",
    "No swearing at participants. Keep it friendly; they just got here.",
    "Whoa. Okay then…",
  ],
  [
    "Ugh, sorry, rough day. My tent flooded, my campmate ate my last burrito, and my ex is out here somewhere… anyway, where were we?",
    "Your own problems stay out of it. They're here for their Burn; keep it about them and the survey.",
    "…uh, are you okay?",
  ],
  [
    "My campmates voted me onto Gate shift while I was asleep, my bike's got two flats, and I haven't had coffee since Tuesday… could you just fill this out?",
    "Your own problems stay out of it. They're here for their Burn; keep it about them and the survey.",
    "…wow. Hang in there?",
  ],
  [
    "So my camp buddy bailed, my shade structure blew into the next camp, and I'm pretty sure I'm allergic to the playa now. Anyway… could you just fill this out?",
    "Your own problems stay out of it. They're here for their Burn; keep it about them and the survey.",
    "Oof. Sorry about your shade?",
  ],
  [
    "I drove 20 hours, my partner's mad at me, and I lost my sunglasses at the Gate. Life is pain. …So could you just fill this out?",
    "Your own problems stay out of it. They're here for their Burn; keep it about them and the survey.",
    "Uh… I hope it gets better?",
  ],
  [
    "Dude, I've been out here since dawn and my feet are killing me, so let's make this quick, yeah?",
    "Complaining and rushing them puts pressure on people. Stay upbeat and let them take their time.",
    "Sorry? We'll, uh, hurry.",
  ],
  [
    "Damn, that's a lot of dust on your car. Anyway, how's it going?",
    "No swearing, and no comments about their stuff. Stay friendly and on topic.",
    "Hey, it's the playa…",
  ],
];
// the off-topic 4th line only fits the hello, before forms are out (tester
// 11/30: "Before we start…" and the rants read oddly mid-conversation)
const beat = (r: Rand, npc: Line[], options: Option[], off = false): Beat => {
  const extra = off && r() < 0.35 ? pick(r, OFF) : null;
  return {
    npc,
    options: shuffle(r, extra ? [...options, no(...extra)] : options),
  };
};

// Mew 11/30: a situation counts on the step it's about; slips elsewhere
// don't stop it counting. Turns with no keyed step are about all of it.
const key = (b: Beat): Beat => ({ ...b, key: true });
export const keyBeats = (t: Turn) =>
  t.beats.some((b) => b.key) ? t.beats.filter((b) => b.key) : t.beats;
export const keyMove = (t: Turn) => !t.beats.some((b) => b.key);

export const newState = (r: Rand = Math.random): GameState => ({
  answered: 0,
  card: 0,
  clicker: 0,
  correct: 0,
  done: {},
  interval: 2 + Math.floor(r() * 2), // Mew: 2 or 3 in the game (real: up to 8)
  lane: 1 + Math.floor(r() * 5), // lanes 1–5 only
  shift: pick(r, Object.keys(SHIFTS)),
});

// Mew 11/30: a situation comes up at most twice once it's right, three times
// if it never is; after three misses it's covered (each one was explained)
const MAX_RIGHT = 2;
const MAX_WRONG = 3;
const covered = (s: Pick<GameState, "done" | "seen">, id: string) =>
  (s.done?.[id] ?? 0) > 0 || (s.seen?.[id] ?? 0) >= MAX_WRONG;
// Mew 11/30: talking a whole car round comes up a bit more
const MORE = ["g.veto.full"];
const capped = (s: Pick<GameState, "done" | "seen">, id: string) =>
  (s.seen?.[id] ?? 0) >=
  ((s.done?.[id] ?? 0) > 0 ? MAX_RIGHT : MAX_WRONG) +
    (MORE.includes(id) ? 1 : 0);
// plain cars fill the gaps between situations, so they're never capped
const PLAIN = ["g.pass", "g.full", "a.full"];

export const meter = (m: GameModule, s: Pick<GameState, "done" | "seen">) => {
  const ids = Object.keys(SCENARIOS[m]);
  return ids.filter((id) => covered(s, id)).length / ids.length;
};
export const isComplete = (
  m: GameModule,
  s: Pick<GameState, "done" | "seen">
) => meter(m, s) === 1;

// mostly steer to what they haven't done yet, so the meter fills
const choose = (r: Rand, s: GameState, all: string[]) => {
  const ids = all.filter((id) => PLAIN.includes(id) || !capped(s, id));
  const open = ids.filter((id) => !covered(s, id));
  return open.length && r() < 0.75 ? pick(r, open) : pick(r, ids);
};

const NAMES = [
  "Sparkle Pony",
  "Dusty",
  "Moonbeam",
  "Captain Glitter",
  "Sage",
  "Wombat",
  "Juniper",
  "Disco Dan",
  "Tumbleweed",
  "Nova",
  "Pickles",
  "Rook",
  "Marigold",
  "Ziggy",
];
const FACES = ["🧔", "👩‍🦱", "🧑‍🦰", "👱", "🧑‍🎤", "👵", "🧑🏾", "👩🏻‍🦳", "🧑🏽‍🦲", "👨🏿"];
const KIDS = ["🧒", "👧🏽", "👦🏻"];
const COLORS = [
  "#c0392b",
  "#2e86c1",
  "#f4d03f",
  "#7d3c98",
  "#ecf0f1",
  "#27ae60",
  "#e67e22",
  "#5d6d7e",
];

const castOf = (r: Rand, n: number, kid = false): Person[] => {
  const names = shuffle(r, NAMES);
  const cast: Person[] = Array.from({ length: n }, (_, i) => ({
    face: pick(r, FACES),
    name: names[i],
  }));
  if (kid) cast[n - 1] = { face: pick(r, KIDS), kid: true, name: names[n - 1] };
  return cast;
};

// --- lines you can pick --------------------------------------------------

// Mew 11/30: more variety, so each car gets two of these
const OPENINGS = (gate: boolean): string[] =>
  gate
    ? [
        "Hello, welcome home! Please put your vehicle in PARK. We are the Black Rock City Census. Your vehicle has been randomly selected to participate in our voluntary, confidential survey. Isn't that exciting?",
        "Welcome home! Could you pop it in PARK for me? We're the Black Rock City Census, and your vehicle was randomly selected for our voluntary, confidential survey!",
        "Hi there, welcome home! Go ahead and put it in PARK. I'm with the Black Rock City Census: your vehicle just got randomly picked for our voluntary, confidential survey!",
        "Welcome home, everybody! PARK for a sec, please. We're the Black Rock City Census, and you're our lucky random pick for a voluntary, confidential survey.",
        "Howdy, and welcome home! If you can pop it in PARK, I'll explain: we're the Black Rock City Census, and your car was randomly selected for our voluntary, confidential survey.",
      ]
    : [
        "Hello, welcome home! We are the Black Rock City Census. You've been randomly selected to participate in our voluntary, confidential survey. Isn't that exciting?",
        "Welcome home! We're the Black Rock City Census, and you were randomly selected for our voluntary, confidential survey!",
        "Hi, welcome home! I'm with the Black Rock City Census, and you're our random pick for a voluntary, confidential survey.",
        "Welcome home, and welcome to Black Rock City! We're the Black Rock City Census: you've been randomly chosen for our voluntary, confidential survey.",
      ];

export const opening = (r: Rand, gate: boolean): Option[] => [
  ...shuffle(r, OPENINGS(gate))
    .slice(0, 2)
    .map((t) => ok(t)),
  pick(r, [
    no(
      "Hi! You have to fill out this form before you can go to your camp.",
      "It's voluntary. Saying it's required is coercive, and it isn't true.",
      "Wait, we HAVE to? Nobody told us that…"
    ),
    no(
      "Census. Here, fill these out real quick, we're backed up.",
      "Rushed and rude, and it skips who we are and that it's random and confidential.",
      "Uh… who are you again?"
    ),
  ]),
];

export const consent = (r: Rand): Option[] => [
  // Mew 11/30: one right answer always says what Census is and why
  ok(
    pick(r, [
      "Since 2002, the Census has described who comes to Black Rock City. Burning Man uses the data for event planning and for getting the permits each year. It's voluntary and confidential, and you can skip any question. Would you like to take part?",
      "We count and describe the people of Black Rock City, so Burning Man can plan the event, advocate for Burners and get its permits. It's voluntary and confidential, and you can skip any question. Want to join in?",
    ])
  ),
  ok(
    pick(r, [
      "Participation is voluntary and confidential: no identifying information will be collected, and you may skip any question you don't want to answer. Are you willing to participate?",
      "It's totally voluntary and confidential, and you can skip any question. Would you be up for it?",
    ])
  ),
  pick(r, [
    no(
      "Don't worry, it only takes a minute and everybody does it.",
      'Leaves out that it\'s voluntary and confidential, and leans on them with "everybody does it."',
      "Everybody? Huh. Is it confidential at least?"
    ),
    no(
      "It's confidential, so nothing to worry about. Here are your forms.",
      "Confidential, yes, but you left out voluntary: they need to hear both before they say yes.",
      "Oh, so we have to?"
    ),
    no(
      "Great, so here are your forms.",
      "You skipped consent: they need to hear it's voluntary, skippable and confidential before saying yes.",
      "Hold on, what is this for?"
    ),
  ]),
];

// Mew 11/30: "Just the driver" read oddly; these are mistakes people make
const howMany = (r: Rand): Option[] => [
  ok("How many of you are in the car?"),
  ok("Awesome! How many people do we have in there?"),
  pick(r, [
    no(
      "How many adults are in the car?",
      "Kids count too: everyone in the vehicle gets a form, whatever their age.",
      "Only the adults? Huh, okay."
    ),
    no(
      "Here's one form for the car. Whoever's driving can fill it out!",
      "Everyone in the vehicle gets their own form, not one per car.",
      "Just one? What about everybody else?"
    ),
  ]),
];

const handOut = (gate: boolean): Option[] => [
  ok(
    'Please fill out this questionnaire front and back, starting with the question "what is the year of your birth." Your participation is crucial to creating an accurate description of the people who attend Burning Man.'
  ),
  ok(
    "Here you go! Start at \"what is the year of your birth,\" and don't miss the back side. We'll fill in the box at the top."
  ),
  no(
    "Fill out the whole thing, including the box at the top.",
    'The top section ("A Census Volunteer Will Complete This Section") is yours to fill in, not theirs.',
    gate ? "What's a clicker number?" : "Which shift am I on? I just got here."
  ),
];

// Mew 11/30: when someone declines, hand out forms only to those taking part;
// the decliner's form is yours, with the veto circled
const handForms = (r: Rand, n: number): Option[] => {
  const k = n - 1;
  return [
    ok(
      k === 1
        ? "Here's your form! Start at \"what is the year of your birth,\" and don't miss the back side."
        : `Here are ${k} forms, one for each of you taking part. Start at "what is the year of your birth," and don't miss the back side!`
    ),
    ok(
      `${k === 1 ? "Here you go" : `${k} forms, one each`}! Front and back, starting at "what is the year of your birth." We'll fill in the box at the top.`
    ),
    pick(r, [
      no(
        `Here are ${n} forms, one for everybody.`,
        "The person who declined doesn't get one to fill out. You fill in their form yourself, with the veto circled.",
        "Wait, I said I'm not doing it…"
      ),
      no(
        "Here's one form for the car. You can share it!",
        "Everyone taking part gets their own form, not one per car.",
        "Share? How do we all fit on one page?"
      ),
    ]),
  ];
};

// a question while they fill it out; Mew 11/30: not the name one every time,
// and sometimes nobody asks
const askedMidForm = (r: Rand, by: number): Beat[] =>
  r() < 0.3
    ? []
    : [
        pick(r, [
          beat(
            r,
            [{ by, text: "Do we have to answer every question?" }],
            [
              ok("Nope! Skip anything you don't want to answer."),
              ok("Not at all. Answer what you like and leave the rest blank."),
              no(
                "Yes, every question, or the form doesn't count.",
                "Every question is optional. That's part of the consent.",
                "Ugh, even the income one?"
              ),
            ]
          ),
          beat(
            r,
            [{ by, text: "Do you have another pencil?" }],
            [
              ok("Sure, here you go! Just hand it back with the form."),
              ok("Here's one! I'll grab it back with your form."),
              no(
                "Can't you just share? There's a line behind you.",
                "Rushing people gets you half-filled forms. Stay friendly and patient.",
                "Wow, okay, sorry for existing."
              ),
            ]
          ),
          beat(
            r,
            [{ by, text: "Do I put my name on it?" }],
            [
              ok(
                "No names! It's confidential, and you can skip anything you don't want to answer."
              ),
              no(
                "Yeah, name and email so we can follow up.",
                "We never collect identifying information. That breaks the promise in the consent.",
                "Wait, I thought you said it was confidential?"
              ),
            ]
          ),
          beat(
            r,
            [{ by, text: "Is there a back side?" }],
            [
              ok("Yep, it's front and back. Thanks!"),
              ok("There is! Flip it over when you're done with the front."),
              no(
                "Just do the front, the back doesn't matter.",
                "Both sides matter. Half a form is missing data.",
                "Oh, okay… so I skip all of this?"
              ),
            ]
          ),
          // Mew 11/30: booze comes up
          beat(
            r,
            [
              {
                by,
                text: pick(r, [
                  "Can I get you a drink? We brought plenty!",
                  "Want a beer? We've got a cooler full back here.",
                ]),
              },
            ],
            [
              ok("Ha, no thanks! Just pencils and forms over here."),
              ok("I'm on shift, but thank you! How's the form going?"),
              no(
                "Ooh, yes please! Just one.",
                "No drinking on shift. You're working in traffic and representing Census.",
                "Ha! Party at the cone!"
              ),
            ]
          ),
          // Mew 11/30: they mean to fill it out later; it has to be now
          beat(
            r,
            [
              {
                by,
                text: pick(r, [
                  "Can we do these at camp? Where do we drop them off?",
                  "We'll fill these out later. Where should we drop them?",
                ]),
              },
            ],
            [
              ok(
                "We actually need you to fill it out right now, right here. It only takes a few minutes, and I'll take it back before you go!"
              ),
              ok(
                "Sorry, these have to be done on the spot: it's quick, and I'll wait right here!"
              ),
              no(
                "Sure, drop them at Census Lab at 6:30 & A whenever you're settled.",
                "The random sample needs the forms filled out here and now. Forms that leave with people rarely come back.",
                "Cool, we'll get to it… eventually."
              ),
            ]
          ),
        ]),
      ];

const closing = (r: Rand, gate: boolean): Option[] => [
  ok(
    `Thank you, but this is just the beginning! Please go online after the Burn to complete the full Census Survey. This sticker will remind you. ${gate ? "The Greeters are next. " : ""}Have a great Burn!`
  ),
  ok(
    "Thanks so much! Here's a sticker. Look for our online survey after the Burn!"
  ),
  pick(r, [
    no(
      "Thanks! Heads up, cops are parked just past the Greeters.",
      "Never give warnings about law enforcement. Stay on topic.",
      "Oh! Uh, thanks for the tip?"
    ),
    no(
      "Okay, you can go.",
      "Curt, and it misses the sticker and the online survey reminder.",
      "…okay. Bye, I guess."
    ),
    // Mew 11/30: more than the cops line
    no(
      "Thanks! Your answers help us see who comes back next year.",
      "That sounds like we track people. The forms are confidential and anonymous.",
      "Wait, you're tracking us?"
    ),
    no(
      "Thanks! Here are a few extra forms for your campmates to fill out.",
      "Only the randomly selected fill out forms. Extras skew the sample.",
      "Oh cool, I'll pass them around camp!"
    ),
    no(
      "Thanks! You'll get your results by email after the Burn.",
      "We never collect contact info, and there are no personal results. Don't promise things.",
      "Email? I didn't give you my email…"
    ),
    no(
      "Thanks! Hey, do you have any extra ice? It's so hot out here.",
      "Don't ask participants for things. Keep it about Census and keep traffic moving.",
      "Uh… sorry, no?"
    ),
  ]),
];

// after a second no: wrap up. One try to convince them is fine, a second
// one is pressure, and the car gets angry (Mew 11/30)
const stillNo = (r: Rand, gate: boolean): Option[] => [
  ...closing(r, gate).filter((o) => o.ok),
  pick(r, [
    no(
      "Are you sure? It really only takes a couple of minutes…",
      "They said no twice. One try to convince them is the limit; a second is pressure.",
      "We SAID no! Can we go now?! *honk*"
    ),
    no(
      "Come on, just the first page? Please?",
      "They said no twice. One try to convince them is the limit; a second is pressure.",
      "Oh my god. NO. Move the cone, we're leaving."
    ),
  ]),
];

const acceptDecline = (r: Rand, kid: boolean): Option[] =>
  kid
    ? [
        ok(
          "Totally your call. Just so you know, kids are underrepresented in our sample, so their data is some of the most important we collect."
        ),
        ok("No problem at all. Thanks to the rest of you!"),
        no(
          "Kids have to fill one out too, it's required.",
          "It's never required. That's coercive and untrue.",
          "Required? For a kid? No."
        ),
      ]
    : [
        ok("That's okay! Thanks anyway. Here's a sticker."),
        // Mew 11/30: the permits and "gift" asks are fine soft pushes too
        ok(
          pick(r, [
            "No worries! Just so you know, you can leave any question blank, and even a few answers help us. Totally up to you.",
            "No problem! Just so you know, accurate data helps us get the permits for the event each year. Totally up to you, though.",
            "That's okay! If you change your mind, we'd love for you to give us the gift of your data. Up to you!",
          ])
        ),
        pick(r, [
          no(
            "If you fill it out, I'll give you a sticker!",
            "Trading a sticker for their answers is transactional. Stickers are for everyone, survey or not.",
            "So it's a bribe? Hard pass."
          ),
          no(
            "Come on, it's one of the Ten Principles. You're holding up the line.",
            "Guilting and pressuring isn't OK. Participation is voluntary.",
            "Wow. Now I really don't want to."
          ),
          no(
            "Wow, okay. Enjoy your Burn, I guess.",
            "Sarcasm is rude and not in the spirit of the event.",
            "…rude."
          ),
        ]),
      ];

const confusion: Record<string, (r: Rand) => [string, Option[]]> = {
  camp: (r) => [
    pick(r, [
      "Do you know where Camp Dusty Llama is?",
      "How do we find 7:15 and E?",
      "Which way to the Esplanade?",
      "Our camp's at 4:00 and G. Is that far?",
    ]),
    [
      ok(
        "Census has questions, Greeters have answers! They're just up the road."
      ),
      ok(
        "I'd hate to send you the wrong way. The Greeters right ahead will know!"
      ),
      no(
        "Yeah, that's around 4:30. Just head left.",
        "Census doesn't give directions, even if you think you know. A wrong answer sends them astray.",
        "Left? Cool… wait, which left?"
      ),
    ],
  ],
  greeters: (r) => [
    pick(r, [
      "Are you the Greeters?",
      "Is this where we ring the bell?",
      "Is this where we roll in the dust? First time!",
      "Do we get our welcome hug here?",
    ]),
    [
      ok(
        "We're the Black Rock City Census, gathering data! The Greeters are just up ahead."
      ),
      ok("Not quite, we're the Black Rock City Census. Greeters are next!"),
      no(
        "Yep! Welcome home, want a hug?",
        "We're not Greeters. Don't pretend to be.",
        "Oh! Wait, aren't there supposed to be bells?"
      ),
    ],
  ],
  leo: (r) => [
    pick(r, [
      "Wait, are you cops?",
      "Is this a checkpoint?",
      "Uh oh, are we getting searched?",
      "Are you with the BLM rangers or something?",
    ]),
    [
      ok(
        "Nope! We're volunteers with the Black Rock City Census. It's a voluntary, confidential survey."
      ),
      ok(
        "Not at all! We're Black Rock City Census volunteers, counting who's here."
      ),
      no(
        "Maybe. Fill out the form and find out.",
        "Joking about being police is intimidating and misleading.",
        "…that's not funny."
      ),
    ],
  ],
  ticket: (r) => [
    pick(r, [
      "We already scanned our tickets back there!",
      "Do you need our tickets again?",
      "Hang on, I put the tickets away. Do you need them?",
      "Our passes are on the dash. Is that what you need?",
    ]),
    [
      ok(
        "You're all set with Gate! We're the Black Rock City Census, a totally voluntary, confidential survey."
      ),
      ok(
        "No tickets needed here! We're the Census, doing a quick voluntary, confidential survey."
      ),
      no(
        "We need to check them again here.",
        "We don't check tickets. That's false and coercive.",
        "Again?! Where did I put it…"
      ),
    ],
  ],
};

const notSelected = (gate: boolean): Option[] => [
  ok(
    `We're collecting from randomly selected ${gate ? "vehicles" : "passengers"}, and you're not in our random set. Please do our online survey after the Burn!`
  ),
  ok(
    "Sorry, it has to be random! Here's a sticker. Come visit Census Lab at 6:30 & A."
  ),
  no(
    "Sure, the more the merrier!",
    "A form from outside the random set skews the data. Only sample who you're supposed to.",
    "Yay! …wait, is that allowed?"
  ),
];

// --- turns ----------------------------------------------------------------

const VEHICLES: VehicleKind[] = [
  "sedan",
  "pickup",
  "van",
  "rv",
  "boxtruck",
  "artcar",
];
const EMPTY = {
  arrival: [] as Line[],
  beats: [] as Beat[],
  forms: 0,
  outro: [] as Line[],
  want: [] as FormFields["mark"][],
};

const gateTurn = (r: Rand, s: GameState): Turn => {
  // tester 11/30: never two special situations in a row
  const calm = SPECIAL.test(s.last ?? "");
  // Mew 11/30: once a water truck or cop is handled, it doesn't come back
  // (a miss means it does, for practice)
  const ignoreIds = ["g.ignore.le", "g.ignore.water"].filter(
    (id) => !covered(s, id)
  );
  if (!calm && ignoreIds.length && r() < 0.2) {
    const id = pick(r, ignoreIds);
    const kind = id === "g.ignore.le" ? "le" : "water";
    return {
      ...EMPTY,
      cast: castOf(r, 1),
      kind,
      move: "noclick",
      number: s.clicker,
      scenario: id,
    };
  }

  const number = s.clicker + 1;
  const kind = pick(r, VEHICLES);
  const color = pick(r, COLORS);
  if (number % s.interval !== 0) {
    const id = choose(r, s, [
      "g.pass",
      "g.q.greeters",
      "g.q.camp",
      "g.notselected",
    ]);
    const chat: [string, Option[]] | null =
      id === "g.notselected"
        ? [
            pick(r, [
              "Ooh, can we do one? We love the Census!",
              "Wait, can we take the survey too?",
              "We filled one out last year! Can we do it again?",
              "Hey, we weren't picked? Can we do one anyway?",
            ]),
            notSelected(true),
          ]
        : id === "g.pass"
          ? null
          : confusion[id.slice(4)](r);
    return {
      ...EMPTY,
      beats: chat ? [key(beat(r, [{ by: 0, text: chat[0] }], chat[1]))] : [],
      cast: castOf(r, 1 + Math.floor(r() * 3)),
      color,
      kind,
      move: "click",
      number,
      outro: chat
        ? [{ by: 0, text: pick(r, ["Thanks! Bye!", "Cool, see ya!"]) }]
        : [],
      scenario: id,
    };
  }

  const id = choose(
    r,
    s,
    [
      "g.full",
      "g.kid",
      "g.veto.full",
      "g.veto.full",
      "g.veto.adult",
      "g.veto.child",
      "g.skip",
      "g.drivethrough",
      "g.q.leo",
      "g.q.ticket",
    ].filter((x) => !(calm && SPECIAL.test(x)))
  );
  const kid = id === "g.veto.child";
  const split = kid || id === "g.veto.adult";
  // tester 11/30: kids fill them out too, not only decline
  const withKid = kid || id === "g.kid";
  // Mew 11/30: at most 3 forms per car
  const n =
    split || withKid ? 2 + Math.floor(r() * 2) : 1 + Math.floor(r() * 3);
  const turn = {
    ...EMPTY,
    cast: castOf(r, n, withKid),
    color,
    kind,
    move: "sample" as Move,
    number,
    scenario: id,
  };
  // Mew 11/30: a Skip is only when the Shift Lead asks, to clear traffic;
  // a sample car that drives through without stopping is a Vehicle Veto
  if (id === "g.skip")
    return {
      ...turn,
      arrival: [
        {
          by: -1,
          text: pick(r, [
            "Traffic's backing up! Please skip the next vehicle that you would have otherwise sampled.",
            "We need to clear the line: please skip the next vehicle you would have otherwise sampled.",
            "Line's too long. Please skip the next vehicle that you would have otherwise sampled.",
            "Heads up: please skip the next vehicle you would have otherwise sampled. We need to get traffic moving.",
          ]),
        },
      ],
      forms: 1,
      move: "click",
      want: ["Skip"],
    };
  if (id === "g.drivethrough")
    return { ...turn, blowsPast: true, forms: 1, want: ["Vehicle Veto"] };

  const q =
    id === "g.q.leo"
      ? confusion.leo(r)
      : id === "g.q.ticket"
        ? confusion.ticket(r)
        : null;
  // tester 11/30: "are you cops?" is how they pull up, before your pitch
  const beats: Beat[] = q
    ? [
        key(beat(r, [{ by: 0, text: q[0] }], q[1])),
        beat(
          r,
          [{ by: 0, text: "Oh! Okay, so what's this?" }],
          opening(r, true)
        ),
      ]
    : [
        beat(
          r,
          [
            {
              by: 0,
              text: pick(r, [
                "Hi there!",
                "Hey! What's all this?",
                "Howdy!",
                "Oh, hello!",
              ]),
            },
          ],
          opening(r, true),
          true
        ),
      ];
  if (id === "g.veto.full") {
    const no1 = pick(r, [
      "We've been driving 14 hours. Not today, sorry.",
      "Nah, we don't do surveys.",
      "No thanks, we're good.",
      "We'd rather not. We just want to get to camp.",
    ]);
    beats.push(
      beat(
        r,
        [
          { by: 0, text: no1 },
          ...(n > 1
            ? [{ by: 1, text: "Yeah, we just want to get to camp." }]
            : []),
        ],
        acceptDecline(r, false)
      ),
      beat(
        r,
        [
          {
            by: 0,
            text: pick(r, [
              "Still a no from us, sorry.",
              "Nah, we're good. Thanks though.",
              "Maybe next year!",
              "Really, we just want to get to camp.",
            ]),
          },
        ],
        stillNo(r, true)
      )
    );
    beats.splice(-2, 2, ...beats.slice(-2).map(key));
    return {
      ...turn,
      beats,
      forms: 1,
      outro: [{ by: 0, text: "Thanks, have a good one!" }],
      want: ["Vehicle Veto"],
    };
  }
  const what = pick(r, [
    "Ooh, randomly selected? What do we do?",
    "Ha! What's it about?",
    "Sure, what is it?",
  ]);
  beats.push(beat(r, [{ by: 0, text: what }], consent(r)));
  if (id === "g.kid")
    beats.push(
      key(
        beat(
          r,
          [
            {
              by: 0,
              text: pick(r, [
                "Does the little one get one too?",
                "Can our kid do one? She loves this stuff.",
                "What about our son? He's only 7.",
              ]),
            },
          ],
          [
            ok(
              "Yes please! Everyone in the vehicle gets a form, whatever their age. You can help them fill it out."
            ),
            ok(
              "Absolutely, kids count too! A parent can fill it out for them if they're little."
            ),
            no(
              "No, it's just for the adults.",
              "Kids count too: everyone in the vehicle gets a form, whatever their age.",
              "Aw, he's going to be so disappointed."
            ),
          ]
        )
      )
    );

  const decliner = kid ? n - 1 : 1 + Math.floor(r() * (n - 1));
  if (split) {
    const lines = kid
      ? [
          {
            by: 0,
            text: pick(r, [
              "We'll do it, but not for the little one.",
              "Leave our kid out of it, please.",
              "Just the grown-ups, thanks. Not our son.",
              "We'll fill ours out, but skip our daughter.",
            ]),
          },
        ]
      : [
          { by: 0, text: "Sure, I'm in." },
          {
            by: decliner,
            text: pick(r, [
              "Count me out.",
              "I'll pass, they can do it.",
              "Not for me, thanks.",
              "Surveys aren't my thing. I'll sit this one out.",
            ]),
          },
        ];
    beats.push(key(beat(r, lines, acceptDecline(r, kid))));
  }
  const yes = split
    ? "The rest of us are in!"
    : n > 1
      ? "We're all in!"
      : "Sure, I'm in!";
  beats.push(
    beat(
      r,
      [{ by: 0, text: yes }],
      split
        ? [ok("How many of you are participating?"), ...howMany(r).slice(1)]
        : howMany(r)
    )
  );
  const count =
    n === 1
      ? "Just me!"
      : `There's ${n} of us${withKid ? ", counting the kiddo" : ""}.`;
  beats.push(
    split
      ? key(
          beat(
            r,
            [
              {
                by: 0,
                text: `${count} ${n - 1 === 1 ? "Just one of us is" : `${n - 1} of us are`} in.`,
              },
            ],
            handForms(r, n)
          )
        )
      : beat(r, [{ by: 0, text: count }], handOut(true))
  );
  const asker = split ? (decliner === 1 && n > 2 ? 2 : 0) : n > 1 ? 1 : 0;
  beats.push(...askedMidForm(r, asker));
  beats.push(
    beat(
      r,
      [
        {
          by: 0,
          text: pick(r, [
            "All done! Here you go.",
            "Done! That was kind of fun.",
          ]),
        },
      ],
      closing(r, true)
    )
  );
  const mark: FormFields["mark"] = kid ? "Child" : split ? "Adult" : "";
  return {
    ...turn,
    beats,
    forms: n,
    outro: [
      {
        by: 0,
        text: pick(r, [
          "Thanks! Have a great Burn!",
          "Woo! See you out there!",
        ]),
      },
    ],
    want: Array.from({ length: n }, (_, i) => (mark && i === 0 ? mark : "")),
  };
};

const airportTurn = (r: Rand, s: GameState): Turn => {
  const id = choose(r, s, Object.keys(SCENARIOS.airport));
  const kid = id === "a.veto.child";
  const cast = castOf(r, kid ? 2 : 1, kid);
  const card = s.card + s.interval;
  const ignore: Record<string, string[]> = {
    "a.ignore.crew": [
      "Hey! I'm on airport crew, just grabbing some water.",
      "Box office crew, on my break. What's this?",
      "I work the airport. Just walking through!",
      "Ground crew here, grabbing my lunch.",
    ],
    "a.ignore.le": [
      "Afternoon. What's this table for?",
      "Just checking in. What are you folks doing?",
      "Sheriff's office. Everything good here?",
      "Ranger station asked us to swing by. What's this?",
    ],
    "a.ignore.pilot": [
      "I'm just the pilot, flying back out in an hour.",
      "Dropped my passengers, heading back to Reno after fuel.",
      "Just stretching my legs before the flight back.",
      "I'm the pilot, not staying. What's the table for?",
    ],
    "a.ignore.returnee": [
      "Back already! I flew out Tuesday for supplies.",
      "Hi again! I came in Sunday, had to run to town.",
      "I already got in once this week, just back from a supply run.",
      "Second time through! Went to Gerlach for a part.",
    ],
    "a.ignore.vendor": [
      "I'm delivering ice for the vendors.",
      "Vendor here, dropping off supplies.",
      "Just bringing in the propane delivery.",
      "I'm with the café supply run, back out tonight.",
    ],
  };
  const base = { ...EMPTY, cast, number: card, scenario: id };
  if (ignore[id]) {
    if (id === "a.ignore.le") cast[0] = { face: "👮", name: "Officer" };
    return {
      ...base,
      arrival: [{ by: 0, text: pick(r, ignore[id]) }],
      move: "pass",
      outro: [{ by: 0, text: "Have a good one!" }],
    };
  }
  if (id === "a.skip")
    return {
      ...base,
      arrival: [
        {
          by: -1,
          text: pick(r, [
            `Here's card #${card}. We skipped that passenger to keep the line moving. Fill out a Skip, please!`,
            `Card #${card}: we had to skip that one, the line's long. One Skip form, please!`,
            `This is card #${card}. That passenger got skipped to keep things moving, so fill out a Skip.`,
            `Card #${card} was a skip. We're backed up! Please fill out a Skip form.`,
          ]),
        },
      ],
      cast: [],
      forms: 1,
      move: "pass",
      want: ["Skip"],
    };
  // the course (Form Entries: Airport): someone to ignore who still reaches
  // your desk with a card isn't sampled, and that card gets a Skip form
  if (id === "a.ignore.skip") {
    const said = pick(r, [
      "I already got in once this week, I was only out on a supply run.",
      "I'm a vendor, just dropping off a delivery.",
      "I'm the pilot, I'm flying straight back out.",
    ]);
    return {
      ...base,
      arrival: [
        { by: -1, text: `Card #${card}, right this way!` },
        { by: 0, text: `Hi! They handed me this card. ${said}` },
      ],
      beats: [
        key(
          beat(
            r,
            [{ by: 0, text: "So do I fill something out?" }],
            [
              ok(
                "No need, you're not part of our sample. Thanks, and enjoy your day!"
              ),
              no(
                "Yes, you got a card, so you count.",
                "Returnees, vendors and pilots who aren't entering aren't sampled, card or not.",
                "Oh… okay?"
              ),
              no(
                "No idea. Try asking someone else.",
                "You can answer this one: stay polite and send them on their way.",
                "Uh, thanks."
              ),
            ]
          )
        ),
      ],
      forms: 1,
      move: "pass",
      outro: [{ by: 0, text: "Great, have a good one!" }],
      want: ["Skip"],
    };
  }
  if (id === "a.notselected" || id === "a.q.camp") {
    const [q, opts] =
      id === "a.q.camp"
        ? confusion.camp(r)
        : [
            pick(r, [
              "Hey, can I fill out one of those? I love the Census!",
              "Can I take the survey? Nobody gave me a card.",
              "Ooh, surveys! Can I do one?",
              "I did one of these last year. Can I do it again?",
            ]),
            notSelected(false),
          ];
    return {
      ...base,
      arrival: [{ by: 0, text: pick(r, ["Hi! What's this?", "Oh, Census!"]) }],
      beats: [key(beat(r, [{ by: 0, text: q }], opts))],
      move: "pass",
      outro: [{ by: 0, text: "Okay, thanks!" }],
    };
  }
  const beats: Beat[] = [
    beat(r, [{ by: 0, text: "What's this about?" }], opening(r, false), true),
  ];
  const what = pick(r, [
    "Ha! Sure, what is it?",
    "Randomly selected? Okay, what's involved?",
  ]);
  beats.push(beat(r, [{ by: 0, text: what }], consent(r)));
  if (id === "a.veto.adult") {
    const no1 = pick(r, [
      "Honestly, I just want to find my ride. No thanks.",
      "I'll pass, sorry.",
      "Not right now, I'm exhausted from the flight.",
      "No thanks, I don't really do surveys.",
    ]);
    beats.push(
      key(beat(r, [{ by: 0, text: no1 }], acceptDecline(r, false))),
      key(
        beat(
          r,
          [
            {
              by: 0,
              text: pick(r, [
                "Still no, but thanks.",
                "I'm good, really. Thanks though.",
                "Maybe next time!",
                "No, but thanks for asking.",
              ]),
            },
          ],
          stillNo(r, false)
        )
      )
    );
  } else {
    if (kid) {
      const no1 = pick(r, [
        "The card's for my kid, and we'll skip that, thanks.",
        "That's my son's card. We'll pass on his, thanks.",
        "Oh, it's for our daughter? We'd rather not.",
        "The kiddo's not doing a survey, sorry.",
      ]);
      beats.push(key(beat(r, [{ by: 0, text: no1 }], acceptDecline(r, true))));
    } else
      beats.push(
        beat(r, [{ by: 0, text: "Sure!" }], handOut(false)),
        ...askedMidForm(r, 0)
      );
    beats.push(
      beat(
        r,
        [{ by: 0, text: kid ? "Thanks for understanding!" : "Here you go!" }],
        closing(r, false)
      )
    );
  }
  const hello = kid
    ? "Hi! They gave this card to my kid."
    : pick(r, [
        "Hi! They handed me this card.",
        "Hello! I'm supposed to come here?",
      ]);
  return {
    ...base,
    arrival: [
      { by: -1, text: `Card #${card}, right this way!` },
      { by: 0, text: hello },
    ],
    beats,
    forms: 1,
    move: "sample",
    outro: [{ by: 0, text: "Thanks! Bye!" }],
    want: [id === "a.veto.adult" ? "Adult" : kid ? "Child" : ""],
  };
};

export const nextTurn = (m: GameModule, s: GameState, r: Rand = Math.random) =>
  m === "gate" ? gateTurn(r, s) : airportTurn(r, s);

// what the move should have been, and why
export const moveWhy = (m: GameModule, s: GameState, t: Turn): string => {
  const why: Record<string, string> = {
    "a.ignore.crew": "Airport and box office crew aren't sampled.",
    "a.ignore.skip":
      "They aren't sampled even with a card: no survey, and the card gets a Skip form.",
    "a.ignore.le":
      "Law enforcement isn't sampled. Be polite; your Shift Lead can explain what we do.",
    "a.ignore.pilot": "Pilots who aren't entering Burning Man aren't sampled.",
    "a.ignore.returnee":
      "Returnees already entered once this Burn, so they aren't sampled.",
    "a.ignore.vendor": "Vendors aren't sampled.",
    "a.notselected": "No interval card means they're not in the random set.",
    "a.q.camp": "No interval card means they're not in the random set.",
    "a.skip":
      "The Shift Lead skipped that passenger to keep the line moving, so the card gets a Skip form.",
    "g.skip":
      "Your Shift Lead asked you to skip this sample to clear traffic: wave it through and click it, then one form with Skip.",
    "g.ignore.le":
      "Law enforcement vehicles aren't clicked or sampled. Let them proceed.",
    "g.ignore.water":
      "Water trucks are road maintenance: don't click, and stay out of their way.",
  };
  if (why[t.scenario]) return why[t.scenario];
  if (m === "airport")
    return "They have an interval card from the Shift Lead, so they're your sample.";
  return t.move === "sample"
    ? `Your clicker read ${s.clicker}, so this is vehicle ${t.number}, a multiple of ${s.interval}: your sample.`
    : `Your clicker read ${s.clicker}, so this is vehicle ${t.number}. That's not a multiple of ${s.interval}: wave it through and click.`;
};

// the state after a turn: the count stays true whatever was picked (a
// wrong click is set back, a missed one is added)
// situations that stand out; never two in a row (tester 11/30)
const SPECIAL = /ignore|skip|drivethrough/;

export const endTurn = (
  m: GameModule,
  s: GameState,
  t: Turn,
  right: boolean
): GameState => ({
  ...s,
  answered: s.answered + 1,
  card: m === "airport" && t.forms ? t.number : s.card,
  clicker: m === "gate" && t.move !== "noclick" ? t.number : s.clicker,
  correct: s.correct + (right ? 1 : 0),
  last: t.scenario,
  done: right
    ? { ...s.done, [t.scenario]: (s.done[t.scenario] ?? 0) + 1 }
    : s.done,
  seen: { ...s.seen, [t.scenario]: (s.seen?.[t.scenario] ?? 0) + 1 },
});

export const blankForm = (): FormFields => ({
  lane: null,
  mark: "",
  number: null,
  person: [null, null],
  port: "",
  shift: "",
});

// the parts of the form a situation is about (Mew 11/30): a form fix only
// keeps a situation from counting when it's in one of these
export const scenarioFields = (scenario: string): FormField[] =>
  /veto|skip|drivethrough/.test(scenario)
    ? ["mark", "person"]
    : /\.full$/.test(scenario)
      ? ["person"]
      : [];

// what's wrong with the forms written for a turn, and on which form
// (Mew 11/30: say which form, the player hunts for what; form -1 = no
// single form, e.g. nobody marked the veto). `want` is the marks needed
// across the forms; person numbers can go to anyone, so they're checked
// as a set: each 1..N once, of N.
export type FormField =
  | "lane"
  | "mark"
  | "number"
  | "person"
  | "port"
  | "shift";
export interface FormProblem {
  field: FormField;
  form: number;
  msg: string;
}
export const formProblems = (
  m: GameModule,
  s: GameState,
  t: Turn,
  forms: FormFields[],
  want: FormFields["mark"][] = t.want
): FormProblem[] => {
  const gate = m === "gate";
  const out: FormProblem[] = [];
  const add = (form: number, field: FormField, msg: string) =>
    out.push({ field, form, msg });
  forms.forEach((f, i) => {
    if (f.port !== (gate ? "Gate" : "Airport"))
      add(i, "port", `Circle ${gate ? "Gate" : "Airport"} at the top left.`);
    if (f.shift !== s.shift)
      add(
        i,
        "shift",
        `Your shift is ${SHIFTS[s.shift]}: circle ${s.shift} on the calendar.`
      );
    if (f.number !== t.number)
      add(
        i,
        "number",
        gate
          ? `Clicker # is this vehicle's number on the clicker: ${t.number}.`
          : `Clicker # is the interval card number: ${t.number}.`
      );
    if (gate && f.lane !== s.lane)
      add(i, "lane", `Circle lane ${s.lane} at the bottom.`);
    if (!gate && f.lane !== null)
      add(i, "lane", "Lane is for Gate only: leave it blank at the Airport.");
  });
  const need = want.find(Boolean) ?? "";
  const marked = forms.map((f, i) => [f.mark, i] as const);
  if (!need) {
    for (const [mark, i] of marked)
      if (mark)
        add(i, "mark", "Nothing to circle on this one: everyone took part.");
  } else if (need === "Vehicle Veto" || need === "Skip") {
    for (const [mark, i] of marked)
      if (mark !== need)
        add(
          i,
          "mark",
          `Circle "${need}" on this form, and nothing else there.`
        );
  } else {
    const hits = marked.filter(([mark]) => mark === need).map(([, i]) => i);
    for (const [mark, i] of marked)
      if (mark && mark !== need)
        add(i, "mark", `Wrong circle: the person who declined is "${need}".`);
    if (!hits.length)
      add(
        -1,
        "mark",
        `Circle "${need}" on the form of the person who declined.`
      );
    if (hits.length > 1)
      for (const i of hits)
        add(
          i,
          "mark",
          `Only one person declined: circle "${need}" on just their form.`
        );
  }
  const n = forms.length;
  if (gate && need !== "Skip" && need !== "Vehicle Veto") {
    forms.forEach((f, i) => {
      const p = f.person[0];
      const dup =
        p !== null && forms.some((g, j) => j !== i && g.person[0] === p);
      if (p === null || p < 1 || p > n || dup || f.person[1] !== n)
        add(
          i,
          "person",
          `Person #: each person gets their own number, 1 of ${n} through ${n} of ${n}.`
        );
    });
  } else {
    forms.forEach((f, i) => {
      if (f.person[0] !== null || f.person[1] !== null)
        add(
          i,
          "person",
          gate
            ? `Person # stays blank on a ${need} form.`
            : "Person # is for Gate cars: leave it blank at the Airport."
        );
    });
  }
  return out;
};

// the problems as plain messages, each once (empty = all right)
export const checkForms = (...a: Parameters<typeof formProblems>): string[] => [
  ...new Set(formProblems(...a).map((p) => p.msg)),
];

// a saved state from the client, checked before it's stored
export const cleanState = (m: GameModule, v: unknown): GameState | null => {
  if (!v || typeof v !== "object") return null;
  const s = v as GameState;
  const ids = Object.keys(SCENARIOS[m]);
  const n = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  // counts per situation; a retired one (BxB, tester 11/30) is dropped, not
  // a reason to throw away someone's progress
  const counts = (x: unknown) =>
    x && typeof x === "object" && Object.values(x).every(n)
      ? Object.fromEntries(Object.entries(x).filter(([k]) => ids.includes(k)))
      : null;
  const done = counts(s.done);
  const seen = s.seen === undefined ? undefined : counts(s.seen);
  if (
    ![s.answered, s.card, s.clicker, s.correct].every(n) ||
    ![2, 3].includes(s.interval) ||
    !(s.lane >= 1 && s.lane <= 5) ||
    typeof s.shift !== "string" ||
    !(s.shift in SHIFTS) ||
    !done ||
    seen === null
  ) {
    return null;
  }
  const { answered, card, clicker, correct, interval, lane, shift } = s;
  return {
    answered,
    card,
    clicker,
    correct,
    done,
    interval,
    lane,
    ...(typeof s.last === "string" && ids.includes(s.last) && { last: s.last }),
    ...(seen && { seen }),
    shift,
  };
};
