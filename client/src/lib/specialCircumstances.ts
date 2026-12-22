// Special Circumstances role-play (#967): short chats for everything the 2026
// Random Sampling Guide and course treat as not the usual car. Pure: the page
// plays it, the API checks completion with it. Every rule here has its guide
// section or course lesson in `cite`; add nothing they don't say.

import { type Beat, no, ok, type Option, type Person } from "./samplingGame";

export interface SceneBeat extends Beat {
  act?: boolean; // the replies are things you do, not say
  reactBy?: number; // who answers a bad reply (default: who spoke)
  then: string; // what happens after a good one
}
export interface Scene {
  beats: SceneBeat[];
  card?: number; // Airport interval card in hand
  cast: Person[];
  cite: string;
  dust?: boolean;
  extra?: string; // drawn in the lane: a tamer, a bus…
  id: string;
  leaves?: boolean; // the vehicle drives off at the end
  passes?: boolean; // it never stops
  place: "airport" | "gate";
  rule: string; // what to take away
  setup: string; // what you see
  tip: string; // the guided nudge
  title: string;
  vehicle?: "le" | "pickup" | "rv" | "sedan" | "van" | "water";
}
export interface Round {
  id: string;
  scenes: Scene[];
  title: string;
}

// speakers that aren't in the cast
export const LEAD = -1;
export const PARTNER = -2;

const b = (
  by: number,
  says: string,
  then: string,
  options: Option[],
  more: Partial<Pick<SceneBeat, "act" | "reactBy">> = {}
): SceneBeat => ({ npc: [{ by, text: says }], options, then, ...more });
const who = (face: string, name: string, kid = false): Person => ({
  face,
  name,
  ...(kid && { kid }),
});

const DECLINE = "Guide: Participants Who Decline to Be Sampled";
const CONFLICT = "Guide: Interacting with Census Volunteers";
const TAMER = "Guide: Working as a Traffic Tamer";
const QUESTIONS = "Guide: Participants With Additional Questions";
const SKIPPED = "Guide: Skipped Vehicles on Gate";
const IGNORE = "Guide: Vehicles to Ignore";
const CHILDREN = "Course: Sampling Children";

export const WORKED = {
  cite: DECLINE,
  npc: "Do we have to do this?",
  options: [
    {
      ...ok(
        "Not at all. It's voluntary and confidential, and you can skip any question. Would you like to?"
      ),
      why: "Honest and short. They know it is their choice before they make it.",
    },
    {
      ...ok("No. But some data is better than none, if you have a minute."),
      why: "One gentle, true reason is fine when they might be receptive.",
    },
    {
      ...no(
        "Yes, everyone coming in fills one out.",
        "Participation is strictly voluntary. This is untrue, and it pressures them.",
        ""
      ),
    },
  ],
  setup:
    "Your sample has stopped and you are partway through the script when the driver asks:",
};

export const ROUNDS: Round[] = [
  {
    id: "no",
    title: "They say no",
    scenes: [
      {
        beats: [
          b(
            0,
            "We've been in line for hours. We just want to get to camp.",
            "They think about it, and shake their heads.",
            [
              ok(
                "I hear you. It only takes a minute or two, and there's a wait at Greeters too, so you won't lose your place. Your call."
              ),
              ok(
                "Understood. Some data is better than none, and you can leave any question blank. Want to give it a go?"
              ),
              no(
                "It's required for everyone coming in.",
                "Participation is voluntary. Saying it's required is untrue and coercive.",
                "Required? Since when?"
              ),
              no(
                "Come on, don't be those people.",
                "It is never appropriate to tease or pressure someone who doesn't want to fill it out.",
                "Wow. Now it's definitely no."
              ),
            ]
          ),
          b(
            0,
            "Thanks, but we're going to pass.",
            "They wave and roll on toward the Greeters.",
            [
              ok(
                "No problem at all. Here's a sticker, and please look for the online survey after the Burn."
              ),
              ok(
                "That's okay, thanks for stopping. Stop by Census Lab if you have any questions about us."
              ),
              no(
                "Are you sure? Just the first page?",
                "One gentle try is the limit. Pushing again is pressure.",
                "We said no. *honk*"
              ),
              no(
                "Fine. Enjoy your Burn, I guess.",
                "Let them go with a smile. Sarcasm sends them into the city thinking badly of Census.",
                "…wow."
              ),
            ]
          ),
          b(
            PARTNER,
            "What goes on paper for that car?",
            "Your partner writes one Vehicle Veto form. The clicker keeps counting.",
            [
              ok(
                "One form, blank below: lane, shift and clicker number, with Vehicle Veto circled."
              ),
              no(
                "One form each, with Adult circled on all of them.",
                "When everyone declines it is one form for the whole vehicle, with Vehicle Veto circled.",
                "Two forms for a car that said no?"
              ),
              no(
                "Nothing. They didn't take part.",
                "Data Entry has to see that the vehicle was sampled. Fill in one form and circle Vehicle Veto.",
                "Then that clicker number goes missing from our stack."
              ),
              no(
                "One blank form with Skip circled.",
                "Skip is when your Shift Lead has you let a sample pass. These people said no: that's a Vehicle Veto.",
                "But nobody told us to skip them."
              ),
            ]
          ),
        ],
        cast: [who("🧔", "Dusty"), who("👩‍🦱", "Sage")],
        cite: `${DECLINE}; Full Car Vetoes; Course: Burners Who Decline`,
        id: "carveto",
        leaves: true,
        place: "gate",
        rule: "One gentle, honest nudge at most. If the whole vehicle declines: thank them, let them pass, one blank form with Vehicle Veto circled.",
        setup:
          "Your sample has stopped. You have given the script and asked if they are willing to participate.",
        tip: "They may listen to one gentle, honest reason. More than that is pressure.",
        title: "The whole car says no",
        vehicle: "sedan",
      },
      {
        beats: [
          b(
            0,
            "I'd love to, but my glasses are packed somewhere in the back. I'll have to pass.",
            "You read, they answer, and a complete form goes in the bag.",
            [
              ok(
                "I can read the questions out loud and write your answers, if you like."
              ),
              ok(
                "If you'd like, I'll read them to you and mark what you say. No names go on it."
              ),
              no(
                "No worries, I'll fill it in from what I can see. No need to ask you.",
                "Only their answers go on the form, and they need to understand the consent information. Offer to read it to them.",
                "You're going to guess the year I was born?"
              ),
              no(
                "Come on, squint. It's only a minute.",
                "Pressure, and it doesn't solve the problem. Offer to read the questions aloud.",
                "I said I can't read it."
              ),
            ]
          ),
        ],
        cast: [who("👵", "Marigold")],
        cite: DECLINE,
        id: "help",
        leaves: true,
        place: "gate",
        rule: "If eyesight, language or writing is behind a no and you can help, offer to read the questions aloud and write their answers.",
        setup:
          "A driver on their own holds the form at arm's length, squinting.",
        tip: "The trouble might not be the survey itself.",
        title: "They want to, but can't read it",
        vehicle: "van",
      },
      {
        beats: [
          b(
            0,
            "I don't fill out surveys. Who even gets this stuff?",
            "They hear you out, and still decline.",
            [
              ok(
                "Fair question. It's voluntary and confidential, no identifying information is collected, and you can skip any question."
              ),
              ok(
                "Census data plays a part in Burning Man getting its permits each year. It's voluntary and confidential, so it's your call."
              ),
              no(
                "Relax, nobody can trace it to you. Just fill it out.",
                "It brushes off their concern and skips that taking part is their choice.",
                "“Relax”? No thanks."
              ),
              no(
                "If you don't, your whole camp goes uncounted.",
                "A guilt trip is pressure. Participation is strictly voluntary.",
                "Don't guilt me."
              ),
            ]
          ),
          b(0, "I'm still going to pass.", "They take the sticker and nod.", [
            ok(
              "No worries. Here's a sticker and a data sheet, and Census Lab can answer anything else."
            ),
            ok(
              "That's fine. If you want the details, stop by Census Lab once you're settled. Sticker?"
            ),
            no(
              "No survey, no sticker.",
              "Stickers and data sheets are still offered to people who decline.",
              "Keep your sticker."
            ),
            no(
              "One more try: it's a civic duty, you know.",
              "You have made your case. A second push is pressure.",
              "I said no."
            ),
          ]),
          b(
            0,
            "Can I keep a copy of that privacy bit, though?",
            "You hand over a blank form, then circle Adult on the form for their card. At the Airport you never use Vehicle Veto.",
            [
              ok(
                "Sure. It's printed on the form, so here's a blank one to keep."
              ),
              no(
                "Sorry, forms are only for people in the sample.",
                "The information is printed on every form, and anyone who wants a copy can have a blank one.",
                "So I can't even read what I said no to?"
              ),
              no(
                "Keep the one with your card number on it, I don't need it now.",
                "That form is your record of the card: circle the veto and keep it. Give them a fresh blank one.",
                "It has a number written on it."
              ),
            ]
          ),
        ],
        cast: [who("🧑‍🎤", "Rook")],
        cite: `${DECLINE}; Basic Sampler's Script`,
        card: 23,
        id: "concern",
        place: "airport",
        rule: "Don't argue. Answer honestly, offer a sticker and data sheet even to someone who declines, and give a blank form to anyone who wants the consent information.",
        setup:
          "A passenger stops at your Airport table, interval card in hand and arms folded.",
        tip: "There is nothing to win here. What can you still offer someone who says no?",
        title: "“I don't trust surveys”",
      },
      {
        beats: [
          b(
            1,
            "You two go ahead. I'm not doing it.",
            "The other two fill out their forms.",
            [
              ok(
                "That's completely fine. Two forms for you two, front and back."
              ),
              ok(
                "No problem. Here are forms for the two of you, and thanks for taking part."
              ),
              no(
                "Then none of you can do it. Sorry.",
                "A partial veto is fine: collect from everyone who wants to take part.",
                "Wait, what? I wanted to."
              ),
              no(
                "Everybody in the car has to fill one out.",
                "Participation is voluntary for each person.",
                "No, I really don't."
              ),
            ],
            { reactBy: 0 }
          ),
          b(
            PARTNER,
            "Tops of the forms: what do we write?",
            "Three forms, folded together, go in the bag.",
            [
              ok(
                "Three forms: 1, 2 and 3 of 3. Circle Adult on the one for the person who declined."
              ),
              no(
                "Two forms, 1 of 2 and 2 of 2. The third doesn't count.",
                "In a partial veto there is one form for every person in the vehicle, including whoever declined.",
                "Then Data Entry sees a two-person car."
              ),
              no(
                "One Vehicle Veto form, since somebody said no.",
                "Vehicle Veto is only for when everyone declines.",
                "But two of them filled it out."
              ),
              no(
                "Three forms with Adult circled on all three.",
                "Circle Adult only for the person who declined. The others give their year of birth on the form.",
                "They're all vetoes now?"
              ),
            ]
          ),
        ],
        cast: [who("🧔", "Wombat"), who("👱", "Juniper"), who("🧑🏾", "Ziggy")],
        cite: "Guide: Partial Car Vetoes; Throughout the Shift",
        id: "partial",
        leaves: true,
        place: "gate",
        rule: "Partial veto: one form per person, numbered out of the whole vehicle, with Adult or Child circled only for whoever declined.",
        setup: "Your sample has three people. Two are in; one is not.",
        tip: "Someone who declines still gets a form, which you fill in.",
        title: "One of three says no",
        vehicle: "rv",
      },
    ],
  },
  {
    id: "kids",
    title: "Kids",
    scenes: [
      {
        beats: [
          b(
            0,
            "I'll do one, but leave my kid out of it.",
            "The parent thinks, and still says no for the child.",
            [
              ok(
                "Of course, your call. Just so you know, children are underrepresented in our sample, so their answers are some of the most important we collect."
              ),
              ok(
                "Understood. We don't hear from many kids, so theirs really counts, if that changes anything. Either way is fine."
              ),
              no(
                "Sorry, kids have to fill one out.",
                "It is never required. A child needs a parent or guardian's consent, and the parent can say no.",
                "Excuse me? Have to?"
              ),
              no(
                "I'll just ask them myself. Hey, want to do a survey?",
                "A child needs a parent or guardian's consent. Don't go around the parent.",
                "Don't talk past me to my kid."
              ),
            ]
          ),
          b(
            0,
            "Still a no for the little one.",
            "The parent fills out their own form. You write a second one for the child and circle Child.",
            [
              ok("No problem. Here's your form, and thanks for taking part."),
              no(
                "But kids' answers matter so much. Are you really sure?",
                "If they still choose not to, politely accept it. Saying it again is pressure.",
                "I said no. Are we done?"
              ),
              no(
                "Okay, then none of you need to bother.",
                "Keep collecting from the rest of the vehicle.",
                "I was going to do mine."
              ),
            ]
          ),
        ],
        cast: [who("👩‍🦱", "Nova"), who("🧒", "Pickles", true)],
        cite: `${DECLINE}; ${CHILDREN}`,
        id: "parentno",
        leaves: true,
        place: "gate",
        rule: "Tell them once why children's answers matter. If it's still no, accept it, collect from everyone else, and circle Child on the child's form.",
        setup: "Your sample has a parent driving and a child in the back.",
        tip: "There is one thing worth telling them about children's answers, once.",
        title: "A parent says no for their child",
        vehicle: "sedan",
      },
      {
        beats: [
          b(
            0,
            "She's only four. Can she even be in a survey?",
            "The parent fills out a second form for her. No Adult or Child circle: the year of birth says it.",
            [
              ok(
                "There's no minimum age. If you're happy for her to, you can fill hers out for her."
              ),
              ok(
                "Yes, with your consent. For little ones a parent fills it out."
              ),
              no(
                "No, it's for grown-ups only.",
                "There is no minimum age. Children can be sampled, with a parent's consent.",
                "Oh. She wanted to help."
              ),
              no(
                "Only if she can fill it out herself.",
                "A parent or guardian fills out the form for a younger child.",
                "She can't read yet."
              ),
            ]
          ),
        ],
        cast: [who("👩🏻‍🦳", "Sage"), who("👧🏽", "Moonbeam", true)],
        cite: CHILDREN,
        id: "kidyes",
        leaves: true,
        place: "gate",
        rule: "No minimum age. With a parent or guardian's consent, the parent fills out a young child's form. No veto circle: the child took part.",
        setup:
          "A parent is filling out a form while a small child watches from the passenger seat.",
        tip: "Is there a youngest age?",
        title: "Is she old enough?",
        vehicle: "pickup",
      },
      {
        beats: [
          b(
            1,
            "I want to do one too. Give me a pencil.",
            "The parent nods, and you hand over a second form.",
            [
              ok(
                "Love the enthusiasm. (To the driver) Are you okay with your child filling one out?"
              ),
              ok(
                "That's up to your grown-up. (To the driver) Is it all right with you if they take part?"
              ),
              no(
                "Here you go. Start at the first question.",
                "A child needs a parent or guardian's consent to take part. Ask the parent first.",
                "Hang on, you didn't ask me."
              ),
              no(
                "Sorry, surveys are for adults.",
                "Children can take part, with consent, and their answers are some of the most important we collect.",
                "Well, there goes their afternoon."
              ),
            ],
            { reactBy: 0 }
          ),
        ],
        cast: [who("🧑🏽‍🦲", "Disco Dan"), who("👦🏻", "Tumbleweed", true)],
        cite: CHILDREN,
        id: "kidasks",
        leaves: true,
        place: "gate",
        rule: "A child needs a parent or guardian's consent before they get a form.",
        setup:
          "You're talking with the driver when a child leans over with a hand out for a pencil.",
        tip: "Who needs to say yes?",
        title: "The child asks first",
        vehicle: "van",
      },
      {
        beats: [
          b(
            PARTNER,
            "Adult or Child on that one? Should we ask how old they are?",
            "Your partner circles Adult.",
            [
              ok(
                "Don't ask. Nothing makes it obvious and nobody said they're under 18, so circle Adult."
              ),
              no(
                "Ask them their age, then circle the right one.",
                "We can't ask people their age, least of all someone who has declined.",
                "That feels nosy."
              ),
              no(
                "Circle Child, to be safe.",
                "Circle Child when it is obvious they're under 18, or someone tells you so. If you're not sure, it's Adult.",
                "They might well be 20."
              ),
              no(
                "Leave both blank.",
                "Anyone who declines gets Adult or Child circled.",
                "Then it looks like they took part."
              ),
            ]
          ),
        ],
        cast: [who("🧔", "Ziggy"), who("🧑‍🦰", "Nova")],
        cite: `${CHILDREN}; Form Entries, Gate`,
        id: "teen",
        leaves: true,
        place: "gate",
        rule: "Never ask a decliner's age. If it isn't obvious and nobody says they're under 18, circle Adult.",
        setup:
          "A passenger said no thanks. You honestly can't tell whether they are 16 or 20, and nobody has said.",
        tip: "They declined. What are you allowed to ask?",
        title: "Teenager or adult?",
        vehicle: "pickup",
      },
      {
        beats: [
          b(
            1,
            "They gave me this card.",
            "The parent says yes, and helps with the answers.",
            [
              ok(
                "(To the parent) Your child was picked for our voluntary, confidential survey. Are you okay with them taking part?"
              ),
              ok(
                "Hi to you both. It's up to you as their parent: may they take our voluntary, confidential survey?"
              ),
              no(
                "Great. Take a seat and start at question one.",
                "If a minor is selected, their parent or guardian must be the one to consent.",
                "Hold on. What is my child signing up for?"
              ),
              no(
                "Kids don't count. You take the card and fill it out about yourself.",
                "The child was selected. A parent consents and can help, but doesn't take their place.",
                "So who's in the survey, me?"
              ),
            ],
            { reactBy: 0 }
          ),
        ],
        cast: [who("👩‍🦱", "Marigold"), who("👦🏻", "Pickles", true)],
        cite: `${CHILDREN} (Airport)`,
        card: 17,
        id: "airportminor",
        place: "airport",
        rule: "Airport: when a minor is selected, their parent or guardian is the one who consents.",
        setup:
          "A child hands you an interval card at your table. Their parent is right behind them.",
        tip: "The card went to the child. Who decides?",
        title: "The card went to a child",
      },
      {
        beats: [
          b(
            0,
            "No thanks, I don't want to.",
            "You circle Adult on the form for their card.",
            [
              ok("No problem. Here's a sticker, and have a great Burn."),
              ok("That's fine, thanks. Enjoy your Burn."),
              no(
                "How old are you? I need to know before you can say no.",
                "We can't ask their age. Proceed as normal.",
                "Why do you need that?"
              ),
              no(
                "I can't take a no without a parent here.",
                "Anyone can decline. Someone who comes up alone is treated like anyone else.",
                "I have to go find someone so I can say no?"
              ),
            ]
          ),
        ],
        cast: [who("🧑‍🦰", "Juniper")],
        cite: `${CHILDREN} (Airport)`,
        card: 5,
        id: "airportalone",
        place: "airport",
        rule: "Airport: someone who might be a minor but comes alone is treated as normal; a decline is circled Adult.",
        setup:
          "Someone who might be 17 walks up alone with an interval card, hears your script and declines.",
        tip: "They came by themselves. Treat them how?",
        title: "Young, and on their own",
      },
    ],
  },
  {
    id: "questions",
    title: "More questions",
    scenes: [
      {
        beats: [
          b(
            0,
            "Quick one: where's 7:15 and E?",
            "They head for the Greeters.",
            [
              ok(
                "Census has questions, Greeters have answers. They're just up ahead."
              ),
              ok("I'd hate to send you the wrong way. The Greeters will know."),
              no(
                "Head left at the Esplanade and count streets.",
                "Census doesn't give directions, even when you're sure. Send them to the Greeters.",
                "Left at the… wait, which way?"
              ),
              no(
                "Hang on, I'll go find a map.",
                "It isn't our job, and traffic needs to keep moving.",
                "Uh, there's a line behind us."
              ),
            ]
          ),
        ],
        cast: [who("👱", "Sparkle Pony")],
        cite: `${QUESTIONS}; Representing BRC Census`,
        id: "directions",
        leaves: true,
        place: "gate",
        rule: "Questions that aren't about Census go to the Greeters, even when you know the answer.",
        setup:
          "Your sample has handed back the form, and now wants directions.",
        tip: "Even if you know the answer.",
        title: "Directions",
        vehicle: "van",
      },
      {
        beats: [
          b(
            0,
            "So how do you pick the cars? What happens to the data? Can I volunteer?",
            "They promise to drop by, and pull forward.",
            [
              ok(
                "Great questions. Come by Census Lab at 6:30 & A once you're settled. For now I need to keep traffic moving."
              ),
              ok(
                "That wasn't all covered in my training and I don't want to tell you something wrong. Census Lab can answer it."
              ),
              no(
                "Sure, let me start back in 2002…",
                "Balance friendly with efficient: don't hold up the line. Point them to Census Lab.",
                "Oh. We're going to be here a while."
              ),
              no(
                "No idea. Move along.",
                "Be polite, and tell them where the answers are.",
                "Okay, rude."
              ),
            ]
          ),
        ],
        cast: [who("🧔", "Captain Glitter")],
        cite: QUESTIONS,
        id: "manyq",
        leaves: true,
        place: "gate",
        rule: "Be friendly and brief, and send people with lots of questions to Census Lab at 6:30 & A.",
        setup:
          "The form is done, the questions keep coming, and cars are queuing.",
        tip: "Friendly and efficient, both.",
        title: "So many questions",
        vehicle: "rv",
      },
      {
        beats: [
          b(
            0,
            "I have a real problem with one of these questions. Why is it on here?",
            "Your Shift Lead walks over to talk it through.",
            [
              ok(
                "You can leave that one blank. I'll flag down my Shift Lead to talk with you."
              ),
              ok(
                "I don't want to guess at the reason. Let me get my Shift Lead."
              ),
              no(
                "Probably so they can track camps. Just skip it.",
                "Don't make up answers. Concerns about the form go to a Shift Lead.",
                "Track camps?"
              ),
              no(
                "Every question has to be answered, sorry.",
                "Any question can be skipped, and concerns go to a Shift Lead.",
                "Then I'm not doing it."
              ),
            ]
          ),
        ],
        cast: [who("👨🏿", "Sage")],
        cite: QUESTIONS,
        id: "formconcern",
        place: "gate",
        rule: "Concerns about the sampling form: flag down a Shift Lead. Any question can be left blank.",
        setup: "Halfway through, someone looks up from the form, frowning.",
        tip: "Whose call is a concern about the form itself?",
        title: "A problem with the form",
        vehicle: "sedan",
      },
      {
        beats: [
          b(
            0,
            "Any cops up ahead we should know about?",
            "They ease off toward the Greeters.",
            [
              ok(
                "That's not something I can help with. Drive safely, and have a great Burn."
              ),
              ok("I only do surveys. Remember the speed limit, and enjoy."),
              no(
                "Yeah, a couple just past the Greeters. Take it slow.",
                "Census volunteers never give warnings about law enforcement.",
                "Good looking out. Wait, are you allowed to say that?"
              ),
              no(
                "Nope, all clear. Floor it.",
                "That isn't ours to say, and the road is full of people.",
                "Floor it?"
              ),
            ]
          ),
        ],
        cast: [who("🧑‍🎤", "Moonbeam")],
        cite: QUESTIONS,
        id: "cops",
        leaves: true,
        place: "gate",
        rule: "Never warn about law enforcement. A polite safety reminder as they drive away is fine.",
        setup:
          "The forms are in. As the driver shifts into gear, they lean out.",
        tip: "Stay on topic. A safety reminder is fine; a heads-up is not.",
        title: "“Any cops ahead?”",
        vehicle: "pickup",
      },
      {
        beats: [
          b(
            0,
            "We love the Census. Can we fill one out?",
            "They take it well and drive on.",
            [
              ok(
                "We're collecting from randomly selected vehicles and yours isn't in the set, so go straight to the Greeters. Please do the online survey after the Burn."
              ),
              ok(
                "It has to be random, so not this time. Here's a sticker: look for the online survey after the Burn."
              ),
              no(
                "Sure, the more the merrier.",
                "Only the random set fills out forms, even when others ask. Extras skew the sample.",
                "Really? Is that allowed?"
              ),
              no(
                "Take a blank one to camp and drop it off later.",
                "Nobody outside the random set fills out a form.",
                "Cool, I'll pass it around camp."
              ),
            ]
          ),
        ],
        cast: [who("👵", "Dusty"), who("🧔", "Rook")],
        cite: "Guide: Non-Sampled Vehicles / Passengers",
        id: "notselected",
        leaves: true,
        place: "gate",
        rule: "Never sample outside the random set. Explain, offer a sticker, point to the online survey.",
        setup: "A vehicle that isn't your sample stops anyway.",
        tip: "Random means random.",
        title: "Not picked, but keen",
        vehicle: "van",
      },
      {
        beats: [
          b(
            0,
            "I need to know what you're doing in this lane. Who's running things?",
            "They walk over to your Shift Lead.",
            [
              ok(
                "We're Black Rock City Census. My Shift Lead can help you, right over there."
              ),
              ok("Let me point you to our Shift Lead, who has what you need."),
              no(
                "We're allowed. Don't worry about it.",
                "Politely direct anyone in uniform with a question to your Shift Leads.",
                "That isn't what I asked."
              ),
              no(
                "Sure. Let me walk you through the whole sampling method.",
                "It's the Shift Lead's conversation, and you have cars to count.",
                "I don't have that long."
              ),
            ]
          ),
        ],
        cast: [who("👮", "Someone in uniform")],
        cite: "Guide: Interacting with Other Departments",
        extra: "👮",
        id: "uniform",
        place: "gate",
        rule: "Anyone in uniform with a question: politely direct them to a Shift Lead.",
        setup: "Someone in another department's uniform walks up between cars.",
        tip: "Who speaks for the team?",
        title: "Someone in uniform",
      },
    ],
  },
  {
    id: "tamer",
    title: "Traffic Tamer",
    scenes: [
      {
        beats: [
          b(
            0,
            "Hey there. What are you doing?",
            "They grin and creep forward toward the samplers.",
            [
              ok(
                "Stay silent, make a big friendly sweep with your prop, and wave them on."
              ),
              ok("Give them a little dance and wave them forward."),
              no(
                "Walk to the window and explain what Census is.",
                "Tamers are silent performers who don't interact with the people in the vehicle. Wave them on.",
                "Oh, so you're the survey?"
              ),
              no(
                "Turn your back until they drive off.",
                "Stay visible, and never turn away from oncoming traffic.",
                "Hello? Anyone?"
              ),
            ],
            { act: true }
          ),
          b(
            0,
            "Seriously, hang on. Where's Center Camp?",
            "They drive on, already curious.",
            [
              ok(
                "“Census has questions, Greeters have answers.” Then wave them on."
              ),
              no(
                "“Straight ahead, then hang a right at the Man.”",
                "If they insist, keep it very short, and send questions that aren't about Census to the Greeters.",
                "Right at the… what?"
              ),
              no(
                "“Great question. Let me tell you about our survey first.”",
                "Keep any interaction as brief as possible. Explaining is the samplers' job.",
                "We've got all day, apparently."
              ),
            ]
          ),
        ],
        cast: [who("👱", "Disco Dan")],
        cite: TAMER,
        extra: "🕺",
        id: "tamerstop",
        leaves: true,
        place: "gate",
        rule: "Tamers are silent and wave cars on. If someone insists, keep it very short: Census has questions, Greeters have answers.",
        setup:
          "You're a Traffic Tamer out in front of the samplers, prop in hand. A car slows beside you and the window comes down.",
        tip: "Tamers are a silent position.",
        title: "A car stops to chat",
        vehicle: "sedan",
      },
      {
        beats: [
          b(
            0,
            "Psst. Turn around, you have to see this hat.",
            "You keep your eyes on the road. The hat can wait.",
            [
              ok("Keep facing Gate and chat over your shoulder."),
              ok(
                "Stay facing the oncoming cars and say you'll look at the break."
              ),
              no(
                "Turn around for a quick look.",
                "Always face oncoming traffic, towards Gate, even while talking to someone beside you.",
                "Great hat, right? Also, was that an RV?"
              ),
              no(
                "Walk back to them down the lane.",
                "It isn't safe to move forward or back along Gate Road in the lanes. Cross out to the DataBeast side first.",
                "You're walking in the lane."
              ),
            ],
            { act: true }
          ),
        ],
        cast: [who("💃", "Another Tamer")],
        cite: `${TAMER}; Gate Safety Considerations`,
        extra: "🕺 💃",
        id: "tamerface",
        place: "gate",
        rule: "Always face towards Gate, and don't walk up or down the lanes.",
        setup:
          "Another Tamer, standing behind you toward the Greeters, calls over.",
        tip: "Which way do you face?",
        title: "Look at this hat",
      },
      {
        beats: [
          b(
            0,
            "I can't see the third cone down anymore.",
            "You wait outside the flags, near the DataBeast.",
            [
              ok(
                "Move to the safe zone: outside the Gate Road flags, on the DataBeast side, until it clears."
              ),
              no(
                "Stay put and wave your light harder.",
                "If you can't see traffic 3 or more cones ahead, move to the safe zone until conditions improve.",
                "They can't see you either."
              ),
              no(
                "Cross to the far side past lane 10, away from the samplers.",
                "The safe zone is on the DataBeast side. Exiting traffic may be moving on the other side.",
                "Cars are leaving the city over there."
              ),
            ],
            { act: true }
          ),
          b(
            0,
            "Whiteout. Now I can't even tell where the lanes are.",
            "You hold your spot until you can see again.",
            [
              ok(
                "Stay between lanes by a sign, or failing that a delineator or a cone."
              ),
              no(
                "Run for the DataBeast.",
                "If you can't move safely, don't. Stay between lanes: near a sign (best), a delineator (good) or a cone (okay).",
                "Run into what, though?"
              ),
              no(
                "Stand in the middle of the lane holding your light up.",
                "Stay between lanes, not in them, next to something that marks your spot.",
                "That's where the cars go."
              ),
            ],
            { act: true }
          ),
        ],
        cast: [who("💃", "Another Tamer")],
        cite: TAMER,
        dust: true,
        extra: "🕺",
        id: "tamerdust",
        place: "gate",
        rule: "Can't see 3+ cones: go to the safe zone (outside the flags, DataBeast side). Can't move safely: stay between lanes by a sign, delineator or cone.",
        setup: "You're out taming and the dust is coming up fast.",
        tip: "How far can you see, and where is safe?",
        title: "Dust",
      },
      {
        beats: [
          b(
            LEAD,
            "We're short a sampler. Can you put the props down and take lane 2?",
            "You grab a sampling bag.",
            [
              ok("Sure. Who am I joining, and what's the interval?"),
              ok("Happy to. Can you give me the lane and interval?"),
              no(
                "I signed up to dance, not to do paperwork.",
                "Tamers need to know how to sample, because roles may switch. Follow your Shift Lead's instruction.",
                "I really do need you."
              ),
              no(
                "Only if I can stay silent while sampling.",
                "Samplers give the script. It's the Tamer position that is silent.",
                "Then who asks them?"
              ),
            ]
          ),
        ],
        cast: [],
        cite: `${TAMER}; Interacting with Census Volunteers`,
        extra: "🕺 📋",
        id: "tamerswap",
        place: "gate",
        rule: "Tamers and samplers know both jobs; roles can switch when the team is short.",
        setup: "Your Shift Lead walks out to your spot.",
        tip: "Tamers are expected to know this job too.",
        title: "Switching roles",
      },
    ],
  },
  {
    id: "skips",
    title: "Skips and drive-bys",
    scenes: [
      {
        beats: [
          b(
            LEAD,
            "Skip your next sample, please. We need to keep traffic moving.",
            "Clicked, waved through, one Skip form.",
            [
              ok(
                "Click it as usual, wave it through, and fill in one form with Skip circled."
              ),
              no(
                "Sample the car right after it instead.",
                "That's the common error: the clicker numbers stop matching the interval. Wait for the next multiple.",
                "That number isn't a multiple of our interval."
              ),
              no(
                "Don't click it, so the count stays even.",
                "A skipped vehicle is still clicked. Only ignored vehicles aren't.",
                "Your clicker's a car behind now."
              ),
              no(
                "Wave it through and leave the paperwork alone.",
                "A skipped sample gets one form with lane, clicker number, shift and Skip, so no form looks missing.",
                "Where's the form for that one?"
              ),
            ],
            { act: true }
          ),
          b(
            PARTNER,
            "So which car do we sample next?",
            "You keep clicking until the next multiple.",
            [
              ok("The next time the clicker hits a multiple of our interval."),
              no(
                "The very next one, to make up for it.",
                "Don't disturb the interval: sample the next multiple.",
                "That breaks our count."
              ),
              no(
                "Zero the clicker and start over.",
                "Never reset the clicker during a shift.",
                "We'd lose the whole count."
              ),
            ]
          ),
        ],
        cast: [who("🧔", "Wombat")],
        cite: SKIPPED,
        id: "leadskip",
        leaves: true,
        place: "gate",
        rule: "Skipped sample: click it, one form with lane, shift, clicker number and Skip. Then sample the next multiple, not the next car.",
        setup:
          "Traffic is backing up toward Gate. The vehicle coming up would be your sample.",
        tip: "The clicker never stops counting.",
        title: "“Skip this one”",
        vehicle: "van",
      },
      {
        beats: [
          b(
            PARTNER,
            "Oh no, that one was ours.",
            "One Skip form for 6. Your next sample is 9.",
            [
              ok(
                "It's been clicked. Fill in one Skip form for 6 and sample again at 9."
              ),
              no(
                "Sample car 7 to make up for it.",
                "Form numbers must match multiples of the interval. Sample the next multiple.",
                "7 isn't a multiple of 3."
              ),
              no(
                "Chase it down the road.",
                "Never go along Gate Road after a vehicle; let it go.",
                "Please don't run down Gate Road."
              ),
            ],
            { act: true }
          ),
        ],
        cast: [who("👱", "Nova")],
        cite: `${SKIPPED}; Gate Safety Considerations`,
        id: "missed",
        leaves: true,
        place: "gate",
        rule: "Missed one by accident: it still gets clicked, one Skip form, and you sample the next multiple.",
        setup:
          "You were collecting forms when your sample rolled past. Your clicker reads 6 and your interval is 3.",
        tip: "Same rule as any skipped vehicle.",
        title: "One got past you",
        vehicle: "sedan",
      },
      {
        beats: [
          b(
            PARTNER,
            "They're not stopping.",
            "The vehicle rolls by.",
            [
              ok("Step clear and let them pass."),
              ok("Give them room and let them go."),
              no(
                "Step in front with your hand up until they stop.",
                "If a car refuses to stop, let it pass. Never put yourself in its way.",
                "Look out!"
              ),
              no(
                "Shout and go after them.",
                "Let them go, and stay near your sampling point.",
                "Come back to the cone."
              ),
            ],
            { act: true }
          ),
          b(
            PARTNER,
            "And on paper?",
            "One Vehicle Veto form goes in the stack.",
            [
              ok("It's clicked. One form for it, with Vehicle Veto circled."),
              no(
                "Nothing. We never talked to them.",
                "A sampled vehicle always leaves one form behind, or its clicker number looks lost.",
                "Then that number vanishes."
              ),
              no(
                "One form, with Skip circled.",
                "A Skip is our choice, not based on who is inside. This driver made the choice, which could bias the sample, so it is a Vehicle Veto.",
                "But we never got to ask them."
              ),
              no(
                "Sample the next car in its place.",
                "Keep the interval: the next sample is the next multiple.",
                "The next one isn't a multiple."
              ),
            ]
          ),
        ],
        cast: [who("🧔", "Pickles")],
        cite: "Guide: Gate Safety Considerations; Full Car Vetoes",
        id: "wontstop",
        passes: true,
        place: "gate",
        rule: "A sample that won't stop: let it pass. It is clicked and gets one Vehicle Veto form, not a Skip. The driver made that choice, which could bias the sample. A Skip is our choice, not based on who is inside, so it adds no bias.",
        setup:
          "Your sample doesn't slow down. The driver stares ahead and keeps rolling.",
        tip: "Safety first, then the paperwork.",
        title: "It won't stop",
        vehicle: "pickup",
      },
      {
        beats: [
          b(
            LEAD,
            "Card 14. We skipped that passenger to keep things moving.",
            "A Skip form for card 14 goes in your bag.",
            [
              ok("I'll fill out a form with 14 on it and circle Skip."),
              no(
                "I'll hand card 14 to the next person who walks up.",
                "Only the passenger dealt a card is sampled. A skipped card gets a Skip form.",
                "That person wasn't picked."
              ),
              no(
                "I'll circle Adult, since nobody filled it out.",
                "Adult and Child are for people who declined. A skipped passenger is a Skip.",
                "They never said no."
              ),
            ]
          ),
        ],
        cast: [],
        cite: "Guide: Skipped Airport Passengers",
        extra: "📋 🎫",
        id: "airportskip",
        place: "airport",
        rule: "Airport skip: one form with the card number and Skip circled.",
        setup:
          "The Airport line is long. Your Shift Lead hands you an interval card with no passenger attached.",
        tip: "A card always ends up on a form.",
        title: "A card with no passenger",
      },
      {
        beats: [
          b(0, "I'll pass, thanks.", "They head off to find their ride.", [
            ok("No problem. Here's a sticker, and have a great Burn."),
            ok("That's okay. Look for the online survey after the Burn."),
            no(
              "You were picked, so you really have to.",
              "Participation is voluntary.",
              "Watch me not."
            ),
          ]),
          b(LEAD, "How did you mark that card?", "The form is complete.", [
            ok("Airport, the date, the card number, and Adult circled."),
            no(
              "Vehicle Veto.",
              "There are no vehicles at the Airport: Vehicle Veto is never used there.",
              "What vehicle?"
            ),
            no(
              "Airport, the date, the card number and lane 1.",
              "Lane numbers are for Gate only, and a decline needs Adult or Child circled.",
              "There are no lanes in here."
            ),
            no(
              "I didn't. They didn't take part.",
              "A decline still gets a form with the card number and Adult or Child circled.",
              "Then that card is missing."
            ),
          ]),
        ],
        cast: [who("🧔", "Ziggy")],
        cite: "Guide: Airport Vetos; Course: Form Entries, Airport",
        card: 8,
        id: "airportveto",
        place: "airport",
        rule: "Airport decline: circle Adult or Child. Never Vehicle Veto, never a lane.",
        setup: "A passenger with card 8 listens to your script at your table.",
        tip: "No vehicle, no lane.",
        title: "A decline at the Airport",
      },
    ],
  },
  {
    id: "ignore",
    title: "Leave them be",
    scenes: [
      {
        beats: [
          b(
            PARTNER,
            "Click that?",
            "It trundles past. Your count stays put.",
            [
              ok("No click, no sample. Get out of its way and let it work."),
              no(
                "Click it like any other vehicle.",
                "Water trucks are ignored completely: don't click or sample them.",
                "Now our count is off."
              ),
              no(
                "Stop it if it's our multiple.",
                "Ignore it: it's road maintenance, not a participant.",
                "It's not stopping, and it's wet."
              ),
            ],
            { act: true }
          ),
        ],
        cast: [who("🧑‍🦰", "Driver")],
        cite: IGNORE,
        id: "water",
        leaves: true,
        place: "gate",
        rule: "Water trucks, law enforcement and Burner Express buses: no click, no sample.",
        setup: "A water truck rumbles into your lane, wetting the road.",
        tip: "Is this a vehicle you count?",
        title: "Water truck",
        vehicle: "water",
      },
      {
        beats: [
          b(
            0,
            "Afternoon. What is it you're doing out here?",
            "They nod and carry on.",
            [
              ok(
                "We're Black Rock City Census, running a voluntary survey of people arriving. I can flag down my Shift Lead if you'd like more."
              ),
              ok(
                "Census volunteers, collecting a short confidential survey. My Shift Lead can tell you more."
              ),
              no(
                "Put it in park, please: you've been randomly selected.",
                "Law enforcement vehicles aren't clicked or sampled.",
                "Excuse me?"
              ),
              no(
                "Say nothing and look away until they leave.",
                "Ignored means not clicked or sampled, not snubbed. Be polite and answer.",
                "Hello?"
              ),
            ]
          ),
        ],
        cast: [who("👮", "Officer")],
        cite: IGNORE,
        id: "leo",
        leaves: true,
        place: "gate",
        rule: "Don't click or sample law enforcement. If they ask, be polite: answer, or flag down a Shift Lead.",
        setup:
          "A law enforcement vehicle pauses beside you and the window comes down.",
        tip: "Not counted, but still a person asking.",
        title: "Law enforcement",
        vehicle: "le",
      },
      {
        beats: [
          b(
            PARTNER,
            "That bus is full of people. Jackpot?",
            "The bus moves along. Its riders are sampled by a different process.",
            [
              ok(
                "Ignore it: no click, no sample. Bus riders are sampled separately."
              ),
              no(
                "Click it once and sample everyone on board.",
                "Burner Express buses are ignored in our lanes; their passengers are sampled by a different process.",
                "That's a lot of pencils."
              ),
              no(
                "Click it, but don't stop it.",
                "Don't click it at all.",
                "Now the count is off by one."
              ),
            ],
            { act: true }
          ),
        ],
        cast: [],
        cite: IGNORE,
        extra: "🚌",
        id: "bus",
        place: "gate",
        rule: "A Burner Express bus in your lane is ignored: no click, no sample.",
        setup: "A Burner Express bus has somehow ended up in your lane.",
        tip: "Who samples bus riders?",
        title: "A Burner Express bus",
      },
      {
        beats: [
          b(
            0,
            "We're just back from a supply run. We first came in on Sunday.",
            "They roll on through.",
            [
              ok(
                "Welcome back. You've been counted as arriving already, so head on through."
              ),
              ok(
                "Thanks for telling me. We only sample first arrivals, so off you go."
              ),
              no(
                "Great, here's a form anyway.",
                "People who already entered Black Rock City this year aren't sampled.",
                "I filled one out on Sunday."
              ),
              no(
                "Can I see your ticket, to check?",
                "There is nothing to check. When they tell you they're returning, that's enough.",
                "My ticket? Really?"
              ),
            ]
          ),
          b(
            PARTNER,
            "We already clicked them. Now what?",
            "The next vehicle takes their place in the sample.",
            [
              ok(
                "Sample the next vehicle without advancing the clicker, so the sample still lands on the multiple."
              ),
              no(
                "Fill out a Skip form for them.",
                "At Gate a returnee is ignored, not skipped: no form.",
                "Nobody asked us to skip."
              ),
              no(
                "Wait for the next multiple.",
                "The sample moves to the next vehicle: sample it without advancing the clicker.",
                "Then we're a sample short."
              ),
            ]
          ),
        ],
        cast: [who("👩‍🦱", "Sage")],
        cite: "Course: Counting Vehicles, Passengers to Ignore",
        id: "returnee",
        leaves: true,
        place: "gate",
        rule: "Returnees, vendors and Gate or Box Office crew returning from shift: wave through with no form, and sample the next vehicle without advancing the clicker.",
        setup: "Your sample stops at the cone, and the driver speaks first.",
        tip: "Some people in a vehicle are not ours to count.",
        title: "Already came in once",
        vehicle: "pickup",
      },
      {
        beats: [
          b(
            0,
            "Airport crew, just on my break. What's the survey?",
            "They wander back to work.",
            [
              ok(
                "It's the Census survey for people arriving. Working crew aren't sampled, but the online survey is out after the Burn."
              ),
              ok(
                "We're Black Rock City Census. Crew aren't part of the sample, but here's a sticker."
              ),
              no(
                "Have a seat, here's a form.",
                "Airport and box office crew are not sampled, and nobody without a card is.",
                "I've got five minutes, tops."
              ),
              no(
                "Fill one out and I'll mark it Skip.",
                "No card and on crew: there is nothing to fill out.",
                "Why would I?"
              ),
            ]
          ),
        ],
        cast: [who("🧑🏽‍🦲", "Crew member")],
        cite: "Guide: Airport Passengers to Ignore",
        id: "crew",
        place: "airport",
        rule: "Airport: pilots not entering Burning Man, returnees, vendors, law enforcement and airport or box office crew are not sampled.",
        setup: "Someone in a crew shirt wanders over to your table. No card.",
        tip: "Who is the sample made of?",
        title: "Crew at the table",
      },
      {
        beats: [
          b(
            0,
            "Do I still do this? I already came in once this week.",
            "They're on their way. The card is still in your hand.",
            [
              ok("No, you're all set. Welcome back."),
              ok("Not a second time, thanks. Enjoy your Burn."),
              no(
                "You've got a card, so yes.",
                "Returnees aren't sampled, even if a card reached them.",
                "I did one already."
              ),
              no(
                "Give your card to the person behind you.",
                "The card stays with you, set aside for the Shift Lead.",
                "That's allowed?"
              ),
            ]
          ),
          b(
            LEAD,
            "What did you do with card 10?",
            "Card 10 is accounted for.",
            [
              ok("I set it aside, and filled out a Skip form for it."),
              no(
                "Tossed it. There was nothing to record.",
                "Keep the interval card separately and fill out a Skip form when you can.",
                "Then card 10 is a hole in the count."
              ),
              no(
                "Marked it as an Adult veto.",
                "They didn't decline; they aren't in the sample. At the Airport that goes down as a Skip.",
                "They didn't say no."
              ),
            ]
          ),
        ],
        cast: [who("👱", "Tumbleweed")],
        cite: "Course: Form Entries, Airport",
        card: 10,
        id: "returneecard",
        place: "airport",
        rule: "Airport: an ignored passenger who reaches you with a card isn't sampled. Set the card aside and fill out a Skip.",
        setup:
          "A passenger hands you interval card 10, then mentions they flew out for a part and are just getting back.",
        tip: "They have a card. Are they in the sample?",
        title: "A returnee with a card",
      },
    ],
  },
  {
    id: "team",
    title: "Team trouble",
    scenes: [
      {
        beats: [
          b(
            PARTNER,
            "Can you let me finish a sentence for once?",
            "Your partner's shoulders drop a little.",
            [
              ok(
                "Sorry. Want to take the script while I do forms and the clicker?"
              ),
              ok(
                "Fair. Let's sort it out calmly, and get a Shift Lead if we can't."
              ),
              no(
                "Maybe talk faster, then.",
                "Handle it calmly. If you can't settle it between you, bring in a Shift Lead.",
                "Wow."
              ),
              no(
                "Walk off and join another lane.",
                "Stay with your team. A Shift Lead can re-assign you if needed.",
                "Where are you going?"
              ),
            ]
          ),
          b(
            PARTNER,
            "Honestly, I don't think this pairing is working.",
            "A Shift Lead rotates you both.",
            [
              ok(
                "Let's flag down a Shift Lead. They can re-assign us, or one of us may just need a break."
              ),
              no(
                "Tough it out. Shift Leads are too busy.",
                "Let a Shift Lead know. They're trained in conflict resolution and can re-assign partners.",
                "All shift like this?"
              ),
            ]
          ),
        ],
        cast: [],
        cite: `${CONFLICT}; Course: Conflicts During a Shift`,
        extra: "🧑‍🦰 💢",
        id: "partner",
        place: "gate",
        rule: "A disagreement you can't settle: tell a Shift Lead. They can re-assign partners or give you a break.",
        setup: "Between cars, your partner snaps.",
        tip: "Stay calm, and know who can help.",
        title: "Partner friction",
      },
      {
        beats: [
          b(
            PARTNER,
            "No, last year we did it the other way. I'm sure.",
            "Your Shift Lead settles it on the next round.",
            [
              ok(
                "Let's ask a Shift Lead, and set aside any form that might be wrong."
              ),
              ok(
                "We may both be remembering it differently. Let's flag a Shift Lead and note what happened."
              ),
              no(
                "I've done this longer. My way.",
                "Handle it calmly until a Shift Lead can be flagged down; they will find the answer.",
                "Says you."
              ),
              no(
                "Let's each do it our own way.",
                "Consistency matters. Ask a Shift Lead.",
                "So our forms won't match?"
              ),
            ]
          ),
        ],
        cast: [],
        cite: `${CONFLICT}; Throughout the Shift`,
        extra: "🧑‍🦰 ❓",
        id: "method",
        place: "gate",
        rule: "Unsure or disagreeing about method: ask a Shift Lead, and set aside forms that might have errors.",
        setup:
          "You and your partner remember an obscure point of method differently, and a car is coming.",
        tip: "You don't have to win this one.",
        title: "Two memories",
      },
      {
        beats: [
          b(
            LEAD,
            "I'm swapping you out for a bit. Head to the side, please.",
            "You hand over and step off the road.",
            [
              ok("Okay. Anything I should hand over first?"),
              ok("Sure. The clicker reads 21, passing it on."),
              no(
                "I'm fine. I'll stay.",
                "Follow a Shift Lead's direct instruction, even without a reason. They may know something you don't.",
                "Please. I need you off the lane."
              ),
              no(
                "Explain why first. Right here.",
                "Give them the benefit of the doubt, and don't hold a long talk between the lanes.",
                "Not in the lane."
              ),
            ]
          ),
        ],
        cast: [],
        cite: CONFLICT,
        extra: "📋",
        id: "instruction",
        place: "gate",
        rule: "Follow a Shift Lead's instruction, even when you don't see the reason.",
        setup: "You feel fine and you're on a roll.",
        tip: "They may know something you don't.",
        title: "“Head to the side”",
      },
      {
        beats: [
          b(
            LEAD,
            "Go stand out past the flags on the far side and wave them in.",
            "Someone covers your lane while the two of you talk at the side.",
            [
              ok(
                "Can someone cover my spot so we can talk about that off to the side?"
              ),
              ok(
                "That seems unsafe to me. Can we get my post covered and talk it through away from the lanes?"
              ),
              no(
                "No way. And here's why, at length, right now.",
                "Ask to have your post covered and talk it over away from the traffic.",
                "We can't do this out here."
              ),
              no(
                "Go, and say nothing.",
                "If you truly think an instruction is unsafe, raise it: ask for cover and step aside with your Shift Lead.",
                "You look uneasy."
              ),
            ]
          ),
        ],
        cast: [],
        cite: CONFLICT,
        extra: "📋 ⚠️",
        id: "unsafe",
        place: "gate",
        rule: "An instruction that seems inappropriate, unfair or unsafe: ask for your post to be covered and talk it over to the side.",
        setup: "An instruction from your Shift Lead strikes you as unsafe.",
        tip: "Disagree, but not in the traffic.",
        title: "An instruction that worries you",
      },
      {
        beats: [
          b(
            PARTNER,
            "You've been quiet since we got back. Everything okay?",
            "You set up a conversation with leadership.",
            [
              ok(
                "Something bothered me. I'd like to talk with a Volunteer Coordinator, or the Manager or Assistant Manager."
              ),
              ok(
                "Not really. I'll ask a Shift Lead how to reach a Volunteer Coordinator."
              ),
              no(
                "It's nothing. Not worth bothering anyone.",
                "Census always wants to know when something makes a volunteer uncomfortable.",
                "You sure?"
              ),
              no(
                "The shift's over, so it's too late.",
                "You can ask for a conversation with leadership after your shift, and off playa too.",
                "Is it, though?"
              ),
            ]
          ),
        ],
        cast: [],
        cite: CONFLICT,
        extra: "🧑‍🦰",
        id: "after",
        place: "gate",
        rule: "Anything that left you uncomfortable: you can always ask Census leadership for a conversation.",
        setup:
          "Back at Census Lab, something you overheard on shift is still bothering you.",
        tip: "Who wants to hear this?",
        title: "It's still bothering you",
      },
    ],
  },
];

export const SCENES: Scene[] = ROUNDS.flatMap((r) => r.scenes);
export const sceneById = (id: string) => SCENES.find((s) => s.id === id)!;

// what's saved: the scenes handled right the first time, and the slips
export interface SpecialState {
  done: string[];
  missed: Record<string, number>;
}
export const newSpecial = (): SpecialState => ({ done: [], missed: {} });

export const cleanSpecial = (v: unknown): SpecialState | null => {
  if (!v || typeof v !== "object") return null;
  const { done, missed } = v as SpecialState;
  if (!Array.isArray(done) || !missed || typeof missed !== "object")
    return null;
  if (!Object.values(missed).every((n) => Number.isInteger(n) && n >= 0))
    return null;
  const known = new Set(SCENES.map((s) => s.id));
  return {
    done: [...new Set(done.filter((id) => known.has(id)))],
    missed: Object.fromEntries(
      Object.entries(missed).filter(([id]) => known.has(id))
    ),
  };
};
export const specialComplete = (s: SpecialState) =>
  SCENES.every((x) => s.done.includes(x.id));

// right the first time counts; a slip is noted and the scene comes back
export const record = (
  s: SpecialState,
  id: string,
  right: boolean
): SpecialState =>
  right
    ? { ...s, done: s.done.includes(id) ? s.done : [...s.done, id] }
    : { ...s, missed: { ...s.missed, [id]: (s.missed[id] ?? 0) + 1 } };

// a round plays what's left in it, or all of it again once it's done
export const roundQueue = (round: Round, s: SpecialState) => {
  const left = round.scenes.filter((x) => !s.done.includes(x.id));
  return (left.length ? left : round.scenes).map((x) => x.id);
};
export const nextQueue = (queue: string[], right: boolean) =>
  right ? queue.slice(1) : [...queue.slice(1), queue[0]];

// the mixed round: the ones you've slipped on most, topped up at random
export const MIXED = 6;
export const mixedQueue = (s: SpecialState, r: () => number = Math.random) =>
  SCENES.map((x) => ({ id: x.id, n: s.missed[x.id] ?? 0, tie: r() }))
    .sort((a, b) => b.n - a.n || a.tie - b.tie)
    .slice(0, MIXED)
    .map((x) => x.id);
