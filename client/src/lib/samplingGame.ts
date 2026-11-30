// Random Sampling practice game (#911, Mew 2026-11-29), from the 2026 Random
// Sampling Guide. Pure: the page plays it, the API checks completion with it.
// A turn is one vehicle (Gate) or one passenger (Airport): a few steps, each
// a multiple choice (several answers can be fine, at least one isn't) or the
// top of the form. A turn with every step right counts its scenario done;
// the module is complete when every scenario is done once.

export type GameModule = "airport" | "gate";

export interface Choice {
  ok: boolean;
  text: string;
  why: string;
}

export interface FormFields {
  lane: number | null;
  mark: "" | "Adult" | "Child" | "Skip" | "Vehicle Veto";
  number: number | null; // clicker # (Gate) or interval card # (Airport)
  person: [number, number] | null; // person x of N (Gate only)
  port: "" | "Airport" | "BxB" | "Gate";
  shift: string;
}

export type Step =
  | { choices: Choice[]; kind: "choice"; prompt: string; say?: string }
  | { expect: FormFields; kind: "form"; prompt: string; say?: string };

export interface Turn {
  counted: boolean; // Gate: this vehicle goes on the clicker
  scene: string;
  scenario: string;
  steps: Step[];
}

export interface GameState {
  answered: number;
  card: number;
  clicker: number;
  correct: number;
  done: Record<string, number>;
  interval: number;
  lane: number;
  shift: string;
}

export const SCENARIOS: Record<GameModule, Record<string, string>> = {
  gate: {
    "g.ignore.le": "Law enforcement vehicle",
    "g.ignore.water": "Water truck",
    "g.ignore.bxb": "Burner Express bus",
    "g.pass": "Car that isn't your sample",
    "g.q.greeters": '"Are you the Greeters?"',
    "g.q.camp": '"How do I find my camp?"',
    "g.notselected": "Unselected car asks for a form",
    "g.full": "Everyone fills it out",
    "g.veto.full": "Whole car declines",
    "g.veto.adult": "One adult declines",
    "g.veto.child": "Parent declines for a child",
    "g.skip": "Car you can't stop",
    "g.q.leo": '"Are you cops?"',
    "g.q.ticket": '"I already scanned my ticket"',
  },
  airport: {
    "a.ignore.pilot": "Pilot not entering",
    "a.ignore.returnee": "Returnee",
    "a.ignore.vendor": "Vendor",
    "a.ignore.le": "Law enforcement",
    "a.ignore.crew": "Airport / box office crew",
    "a.full": "Passenger fills it out",
    "a.veto.adult": "Adult declines",
    "a.veto.child": "Parent declines for a child",
    "a.skip": "Skip card from the Shift Lead",
    "a.notselected": "Passenger with no card asks for a form",
    "a.q.camp": '"How do I find my camp?"',
  },
};

export const SHIFTS = ["Sat AM", "Sun PM", "Mon AM", "Mon PM", "Tue AM"];
export const MARKS: FormFields["mark"][] = [
  "",
  "Vehicle Veto",
  "Skip",
  "Adult",
  "Child",
];

type Rand = () => number;
const pick = <T>(r: Rand, xs: T[]): T => xs[Math.floor(r() * xs.length)];
const shuffle = <T>(r: Rand, xs: T[]): T[] =>
  xs
    .map((x) => [r(), x] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, x]) => x);
const ch = (
  r: Rand,
  prompt: string,
  choices: Choice[],
  say?: string
): Step => ({
  choices: shuffle(r, choices),
  kind: "choice",
  prompt,
  say,
});
const ok = (text: string, why: string): Choice => ({ ok: true, text, why });
const no = (text: string, why: string): Choice => ({ ok: false, text, why });

export const newState = (r: Rand = Math.random): GameState => ({
  answered: 0,
  card: 0,
  clicker: 0,
  correct: 0,
  done: {},
  interval: 2 + Math.floor(r() * 2), // Mew: 2 or 3 in the game (real: up to 8)
  lane: 1 + Math.floor(r() * 5), // lanes 1–5 only
  shift: pick(r, SHIFTS),
});

export const meter = (m: GameModule, s: Pick<GameState, "done">) => {
  const ids = Object.keys(SCENARIOS[m]);
  return ids.filter((id) => (s.done?.[id] ?? 0) > 0).length / ids.length;
};
export const isComplete = (m: GameModule, s: Pick<GameState, "done">) =>
  meter(m, s) === 1;

// mostly steer to what they haven't done yet, so 100% comes in reasonable time
const choose = (r: Rand, s: GameState, ids: string[]) => {
  const open = ids.filter((id) => !s.done[id]);
  return open.length && r() < 0.75 ? pick(r, open) : pick(r, ids);
};

const CARS = [
  "a dusty minivan",
  "a pickup with bikes on the back",
  "a rental RV",
  "a hatchback packed to the roof",
  "a box truck",
  "an SUV towing a trailer",
  "an art car on a flatbed",
];
const BIG_TALK = [
  "Hello, welcome home! Please put your vehicle in PARK. We are the Black Rock City Census. Your vehicle has been randomly selected to participate in our confidential survey. Isn't that exciting?",
  "Welcome home! Can you put it in PARK for me? We're the Black Rock City Census, and your vehicle was randomly selected for our confidential survey!",
];

const script = (r: Rand, m: GameModule): Step =>
  ch(r, "What do you say first?", [
    m === "gate"
      ? ok(
          pick(r, BIG_TALK),
          "That's the script: welcome, PARK, who we are, randomly selected, confidential."
        )
      : ok(
          "Hello, welcome home! We are the Black Rock City Census. You've been randomly selected to participate in our confidential survey. Isn't that exciting?",
          "That's the script, minus the PARK line: nobody's driving at the Airport."
        ),
    no(
      "Hi! You have to fill out this form before you can go to your camp.",
      "Participation is voluntary. Saying it's required is coercive, and it isn't true."
    ),
    no(
      "Census. Here, fill these out real quick, we're backed up.",
      "Rushed and unfriendly. Say who we are, that they were randomly selected, and that it's confidential."
    ),
  ]);

const consent = (r: Rand): Step =>
  ch(
    r,
    "They look unsure. What next?",
    [
      ok(
        "Participation is voluntary, and you can skip any question you don't want to answer. No identifying information is collected. Are you willing to participate?",
        "That's the next part of the script: voluntary, skip anything, nothing identifying."
      ),
      ok(
        "It's totally voluntary and anonymous, and you can skip any question. Want to help us out?",
        "Fine: voluntary, skip any question, anonymous."
      ),
      no(
        "Don't worry, it only takes a minute and everybody does it.",
        "Leaves out that it's voluntary and confidential, and leans on them."
      ),
    ],
    pick(r, ['"Uh, what kind of survey?"', '"Is this going to take long?"'])
  );

const formHelp = (r: Rand): Step =>
  ch(
    r,
    "While filling it out, someone asks:",
    [
      ok(
        'Start with "what is the year of your birth," and do the front and back. We fill in the top part.',
        "Right: they start at question 1, both sides, and leave the volunteer section to you."
      ),
      ok(
        "Skip the top box, that's ours. Begin at year of birth, and don't miss the back.",
        "Right: the top section is for the sampler."
      ),
      no(
        "Fill in everything, the top part too.",
        'The top section ("A Census Volunteer Will Complete This Section") is yours to fill in.'
      ),
    ],
    pick(r, ['"Do we start at the top?"', '"Is it just the front?"'])
  );

const declineCar = (r: Rand): Step =>
  ch(
    r,
    "Everyone in the car says no. What do you say?",
    [
      ok(
        "No problem, thanks for your time! Here's a sticker. Please do the online survey after the Burn.",
        "Thank them and let them go; a sticker and a nudge toward the online survey is fine."
      ),
      ok(
        "Totally fine. Some data is better than none, and you can leave any question blank, but no pressure!",
        "OK once, if they seem receptive: a gentle reminder, then respect the no."
      ),
      no(
        "Come on, it's one of the Ten Principles. You're holding up the whole line.",
        "Guilting and pressuring isn't OK. Participation is voluntary."
      ),
      no(
        "Wow, okay. Enjoy your burn, I guess.",
        "Sarcasm is rude and not in the spirit of the event. Thank them and let them pass."
      ),
    ],
    pick(r, [
      '"We\'ve been driving 14 hours. Not today, sorry."',
      '"Nah, we don\'t do surveys."',
      '"No thanks, we\'re good."',
    ])
  );

const declineAdult = (r: Rand): Step =>
  ch(
    r,
    "An adult doesn't want to fill it out. What do you say?",
    [
      ok(
        "That's okay, thanks anyway! Here's a sticker.",
        "Accept it and keep going with the others."
      ),
      ok(
        "No worries. If it helps, you can skip any question, or I can read it to you. Totally your call.",
        "Fine: offer help if there may be a reading or vision challenge, and accept the answer."
      ),
      no(
        "Everyone else is doing it, so you should too.",
        "Peer pressure is coercive. One no is fine."
      ),
    ],
    pick(r, ['"Count me out."', '"I\'ll pass. They can do it."'])
  );

const declineChild = (r: Rand): Step =>
  ch(
    r,
    "A parent says no for their kid. What do you say?",
    [
      ok(
        "Totally your call. Just so you know, kids are underrepresented in our sample, so their data is some of the most important we get.",
        "That's the guide's one reminder. If they still say no, accept it."
      ),
      ok(
        "No problem. Thanks for the rest of you!",
        "Fine: politely accept and carry on with the others."
      ),
      no(
        "Kids have to fill one out too, it's required.",
        "It's never required. That's coercive and untrue."
      ),
    ],
    pick(r, [
      '"We\'ll do it, but not for the little one."',
      '"Leave her out of it, please."',
    ])
  );

const camp = (r: Rand): Step =>
  ch(
    r,
    "What do you say?",
    [
      ok(
        "I'd hate to send you the wrong way. The Greeters are right ahead and they'll have answers!",
        "Census doesn't give directions. Send them on to Greeters."
      ),
      ok(
        "Census has questions, Greeters have answers! They're just up the road.",
        "That's the line from the guide."
      ),
      no(
        "Yeah, your camp's probably near 4:30. Just head left.",
        "Don't give directions, even if you think you know. A wrong answer sends them astray."
      ),
    ],
    pick(r, [
      '"Do you know where Camp Dusty Llama is?"',
      '"How do I find 7:15 and E?"',
    ])
  );

const notSelected = (r: Rand, gate: boolean): Step =>
  ch(
    r,
    "They weren't selected but want to fill one out. What do you do?",
    [
      ok(
        `We're collecting from randomly selected ${gate ? "vehicles" : "passengers"}, and you're not in this set. Please fill out our online survey after the Burn!`,
        "Right: forms only from the random set, or the sample isn't random."
      ),
      ok(
        "Sorry, it has to be random! Here's a sticker. Come visit Census Lab when you're settled in.",
        "Fine: no form, a sticker, and Census Lab for questions."
      ),
      no(
        "Sure, the more the merrier!",
        "A form from outside the random set skews the data. Never hand one out."
      ),
    ],
    pick(r, [
      '"Ooh, can we do one? We love the Census!"',
      '"Hey, I want a form too!"',
    ])
  );

const gateTurn = (r: Rand, s: GameState): Turn => {
  const vehicle = pick(r, CARS);
  const ignoreIds = ["g.ignore.le", "g.ignore.water", "g.ignore.bxb"];
  const ignoreOpen = ignoreIds.some((id) => !s.done[id]);
  const clickStep = (counted: boolean, why: string): Step =>
    ch(r, "Click it?", [
      counted ? ok("Click", why) : no("Click", why),
      counted ? no("Don't click", why) : ok("Don't click", why),
    ]);

  if (r() < (ignoreOpen ? 0.3 : 0.1)) {
    const id = choose(r, s, ignoreIds);
    const what = {
      "g.ignore.bxb": [
        "A Burner Express bus",
        "BxB buses are sampled by BxB staff, not us.",
      ],
      "g.ignore.le": [
        "A law enforcement SUV",
        "Law enforcement vehicles aren't clicked or sampled. Let them proceed, and be polite.",
      ],
      "g.ignore.water": [
        "A water truck",
        "Water trucks are road maintenance. Stay out of their way.",
      ],
    }[id]!;
    return {
      counted: false,
      scenario: id,
      scene: `${what[0]} rolls into your lane.`,
      steps: [clickStep(false, `Don't click it. ${what[1]}`)],
    };
  }

  const next = s.clicker + 1;
  const sampled = next % s.interval === 0;
  const clickWhy = "Every vehicle in your lane gets clicked, sampled or not.";
  const actStep: Step = ch(
    r,
    `Clicker shows ${next}. Interval is ${s.interval}.`,
    [
      sampled
        ? ok(
            "Stop it and sample",
            `${next} is a multiple of ${s.interval}: sample it.`
          )
        : no(
            "Stop it and sample",
            `${next} isn't a multiple of ${s.interval}. Only multiples are sampled.`
          ),
      sampled
        ? no(
            "Wave it through",
            `${next} is a multiple of ${s.interval}: that's your sample.`
          )
        : ok(
            "Wave it through",
            `${next} isn't a multiple of ${s.interval}: wave it on.`
          ),
    ]
  );
  const base = {
    counted: true,
    scene: `${vehicle[0].toUpperCase()}${vehicle.slice(1)} pulls up in lane ${s.lane}.`,
  };

  if (!sampled) {
    const id = choose(r, s, [
      "g.pass",
      "g.q.greeters",
      "g.q.camp",
      "g.notselected",
    ]);
    const steps = [clickStep(true, clickWhy), actStep];
    if (id === "g.q.greeters")
      steps.push(
        ch(
          r,
          "What do you say?",
          [
            ok(
              "We're the Black Rock City Census, gathering data! The Greeters are just up ahead.",
              "Introduce yourself as Census and point them on."
            ),
            ok(
              "Not quite, we're BRC Census. Greeters are next! Don't forget our online survey after the Burn.",
              "Fine: who we are, Greeters next, online survey."
            ),
            no(
              "Yep! Welcome home, want a hug?",
              "We're not Greeters. Don't pretend to be."
            ),
          ],
          '"Are you the Greeters?"'
        )
      );
    if (id === "g.q.camp") steps.push(camp(r));
    if (id === "g.notselected") steps.push(notSelected(r, true));
    return { ...base, scenario: id, steps };
  }

  const id = choose(r, s, [
    "g.full",
    "g.veto.full",
    "g.veto.adult",
    "g.veto.child",
    "g.skip",
    "g.q.leo",
    "g.q.ticket",
  ]);
  const people =
    id === "g.veto.child" ? 2 + Math.floor(r() * 3) : 1 + Math.floor(r() * 4);
  const k = 1 + Math.floor(r() * people);
  const form = (prompt: string, f: Partial<FormFields>): Step => ({
    expect: {
      lane: s.lane,
      mark: "",
      number: next,
      person: null,
      port: "Gate",
      shift: s.shift,
      ...f,
    },
    kind: "form",
    prompt,
  });

  if (id === "g.skip")
    return {
      ...base,
      scenario: id,
      steps: [
        clickStep(true, clickWhy),
        actStep,
        form(
          "The driver doesn't stop and drives right past you. Fill out the form for it.",
          { mark: "Skip" }
        ),
        ch(r, "Which vehicle do you sample next?", [
          ok(
            `The one at ${next + s.interval}`,
            "Keep your interval. Don't sample the car right after a skip."
          ),
          no(
            `The very next one (${next + 1})`,
            "Sampling the next car breaks the interval: the classic skip mistake."
          ),
        ]),
      ],
    };

  const steps = [clickStep(true, clickWhy), actStep, script(r, "gate")];
  if (id === "g.q.leo")
    steps.push(
      ch(
        r,
        "What do you say?",
        [
          ok(
            "Nope! We're volunteers with the Black Rock City Census, collecting confidential data.",
            "Just say who we are and carry on."
          ),
          no(
            "Ha, no, but they're parked just past Greeters, so watch your speed.",
            "Never warn about law enforcement. Stay on topic."
          ),
          no(
            "Maybe. Fill out the form and find out.",
            "Joking about being police is intimidating and misleading."
          ),
        ],
        '"Wait, are you cops?"'
      )
    );
  if (id === "g.q.ticket")
    steps.push(
      ch(
        r,
        "What do you say?",
        [
          ok(
            "You're all set with Gate! We're BRC Census, a confidential survey, totally voluntary.",
            "Explain we're not Gate, and that it's voluntary."
          ),
          no(
            "We need to check it again here.",
            "We don't check tickets. That's false and coercive."
          ),
        ],
        '"We already scanned our tickets back there!"'
      )
    );
  if (id === "g.veto.full")
    return {
      ...base,
      scenario: id,
      steps: [
        ...steps,
        declineCar(r),
        form("Fill out the form for this car.", { mark: "Vehicle Veto" }),
      ],
    };
  steps.push(consent(r));
  if (id === "g.veto.adult" || id === "g.veto.child")
    return {
      ...base,
      scenario: id,
      steps: [
        ...steps,
        id === "g.veto.adult" ? declineAdult(r) : declineChild(r),
        form(
          `There are ${people} people. The one who isn't participating gets person ${k}. Fill out that form.`,
          {
            mark: id === "g.veto.adult" ? "Adult" : "Child",
            person: [k, people],
          }
        ),
      ],
    };
  return {
    ...base,
    scenario: id,
    steps: [
      ...steps,
      formHelp(r),
      form(
        `All ${people} fill it out. Fill out the top of person ${k}'s form.`,
        {
          person: [k, people],
        }
      ),
    ],
  };
};

const airportTurn = (r: Rand, s: GameState): Turn => {
  const card = s.card + s.interval;
  const id = choose(r, s, Object.keys(SCENARIOS.airport));
  const form = (prompt: string, f: Partial<FormFields>): Step => ({
    expect: {
      lane: null,
      mark: "",
      number: card,
      person: null,
      port: "Airport",
      shift: s.shift,
      ...f,
    },
    kind: "form",
    prompt,
  });
  const ignore: Record<string, [string, string]> = {
    "a.ignore.crew": [
      '"I\'m on airport crew, just grabbing water."',
      "Airport and box office crew aren't sampled.",
    ],
    "a.ignore.le": [
      'An officer comes over: "What\'s all this?"',
      "Law enforcement isn't sampled. Be polite; your Shift Lead can explain.",
    ],
    "a.ignore.pilot": [
      '"I\'m the pilot, flying back out in an hour."',
      "Pilots who aren't entering Burning Man aren't sampled.",
    ],
    "a.ignore.returnee": [
      '"Back already! I flew out Tuesday for supplies."',
      "Returnees already entered once this burn. Don't sample them.",
    ],
    "a.ignore.vendor": [
      '"I\'m delivering ice for the vendors."',
      "Vendors aren't sampled.",
    ],
  };
  if (ignore[id])
    return {
      counted: false,
      scenario: id,
      scene: "Someone walks up to your Census table.",
      steps: [
        ch(
          r,
          "Do you sample them?",
          [
            no("Yes, sample them", ignore[id][1]),
            ok("No, they're not part of the sample. Thank them", ignore[id][1]),
          ],
          ignore[id][0]
        ),
      ],
    };
  if (id === "a.skip")
    return {
      counted: false,
      scenario: id,
      scene: `Your Shift Lead hands you interval card #${card}: "This passenger left before we could sample them. Fill out a Skip."`,
      steps: [form("Fill out the form.", { mark: "Skip" })],
    };
  if (id === "a.notselected")
    return {
      counted: false,
      scenario: id,
      scene: "A passenger without an interval card stops at your table.",
      steps: [notSelected(r, false)],
    };
  if (id === "a.q.camp")
    return {
      counted: false,
      scenario: id,
      scene: "A passenger without an interval card stops at your table.",
      steps: [camp(r)],
    };
  const steps = [script(r, "airport"), consent(r)];
  const scene = `A passenger brings interval card #${card} to your Census table.`;
  if (id === "a.veto.adult")
    return {
      counted: false,
      scenario: id,
      scene,
      steps: [
        ...steps,
        declineAdult(r),
        form("They decline. Fill out the form.", { mark: "Adult" }),
      ],
    };
  if (id === "a.veto.child")
    return {
      counted: false,
      scenario: id,
      scene: `A parent and child bring interval card #${card} to your table; the card is for the child.`,
      steps: [
        ...steps,
        declineChild(r),
        form("Fill out the form for the child.", { mark: "Child" }),
      ],
    };
  return {
    counted: false,
    scenario: id,
    scene,
    steps: [...steps, formHelp(r), form("Fill out the top of their form.", {})],
  };
};

export const nextTurn = (m: GameModule, s: GameState, r: Rand = Math.random) =>
  m === "gate" ? gateTurn(r, s) : airportTurn(r, s);

// the state after a turn, whatever was answered: the clicker / card count
// stays true, so a wrong answer is corrected rather than carried forward
export const endTurn = (
  m: GameModule,
  s: GameState,
  t: Turn,
  stepsRight: boolean[]
): GameState => {
  const allRight = stepsRight.every(Boolean);
  const usesCard = m === "airport" && /^a\.(full|veto|skip)/.test(t.scenario);
  return {
    ...s,
    answered: s.answered + stepsRight.length,
    card: usesCard ? s.card + s.interval : s.card,
    clicker: t.counted ? s.clicker + 1 : s.clicker,
    correct: s.correct + stepsRight.filter(Boolean).length,
    done: allRight
      ? { ...s.done, [t.scenario]: (s.done[t.scenario] ?? 0) + 1 }
      : s.done,
  };
};

const FIELD_WHY: Record<keyof FormFields, (e: FormFields) => string> = {
  lane: (e) => (e.lane ? `Circle lane ${e.lane}.` : "No lane at the Airport."),
  mark: (e) =>
    e.mark ? `Circle "${e.mark}".` : "Nothing to circle: everyone took part.",
  number: (e) =>
    e.port === "Gate"
      ? `Clicker # is the clicker number for this vehicle: ${e.number}.`
      : `Write the interval card number: ${e.number}.`,
  person: (e) =>
    e.person
      ? `Person counter: ${e.person[0]} of ${e.person[1]}.`
      : "Leave the person counter blank.",
  port: (e) => `Circle ${e.port} as the port of entry.`,
  shift: (e) => `Mark your shift on the calendar: ${e.shift}.`,
};

// what's wrong with a filled-in top of the form, as one hint per field. A
// blank person counter is fine on a vetoed / skipped car (guide: "no need").
export const checkForm = (expect: FormFields, got: FormFields): string[] =>
  (Object.keys(FIELD_WHY) as (keyof FormFields)[])
    .filter((f) =>
      f === "person"
        ? expect.person
          ? got.person?.[0] !== expect.person[0] ||
            got.person?.[1] !== expect.person[1]
          : expect.port === "Airport" && got.person !== null
        : got[f] !== expect[f]
    )
    .map((f) => FIELD_WHY[f](expect));

// a saved state from the client, checked before it's stored: known
// scenarios only, sane counts
export const cleanState = (m: GameModule, v: unknown): GameState | null => {
  if (!v || typeof v !== "object") return null;
  const s = v as GameState;
  const ids = Object.keys(SCENARIOS[m]);
  const n = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  if (
    ![s.answered, s.card, s.clicker, s.correct].every(n) ||
    ![2, 3].includes(s.interval) ||
    !(s.lane >= 1 && s.lane <= 5) ||
    !SHIFTS.includes(s.shift) ||
    !s.done ||
    typeof s.done !== "object" ||
    !Object.entries(s.done).every(([k, c]) => ids.includes(k) && n(c))
  ) {
    return null;
  }
  const { answered, card, clicker, correct, done, interval, lane, shift } = s;
  return { answered, card, clicker, correct, done, interval, lane, shift };
};
