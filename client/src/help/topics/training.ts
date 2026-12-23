import type { IHelpTopic } from "../types";

const TASK = "Training";

export const TRAINING_TOPICS: IHelpTopic[] = [
  {
    id: "training.list",
    title: "Find your training",
    task: TASK,
    screens: ["/training"],
    blocks: [
      {
        id: "order",
        md: `
Take **Census Welcome and Overview** first, then **Basics**, then the course for the kind of shift you signed up for. Signed in, your checklist on **Home** shows which ones you need and which are done.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
Anyone can read **Welcome** and **Basics** without signing in. To have a course counted, [sign in](help:account.sign-in) first.
`,
      },
      {
        id: "online",
        when: "!on-playa",
        md: `
### Away from the playa
Training lives in the **Census Community on Burning Man Hive**. Tap **Open the Census Community on Hive** and sign in there with your Burner Profile. This needs the internet.

**Which course do I need?** lists the courses. **Offline copies** at the bottom are the same courses inside this app.
`,
      },
      {
        id: "on-playa",
        when: "on-playa",
        md: `
### At the Lab
Hive does not load without internet, so the courses are inside this app. Tap a course card to open it. The card says how many lessons and quizzes it has.
`,
      },
      {
        id: "game",
        when: "signed-in",
        md: `
**Random Sampling practice game**: practise the clicker, the words to say, refusals and the paper form. [About the game](help:training.game).
`,
      },
    ],
    related: ["training.course", "training.confirmation"],
  },
  {
    id: "training.course",
    title: "Take a course and its quizzes",
    task: TASK,
    screens: ["/training/[slug]", "/training/[slug]/[pageId]"],
    blocks: [
      {
        id: "reading",
        md: `
A course opens as a list of pages. Tap a page to read it. They open in order: the next one unlocks when the one before is finished. A tick means done, a lock means not yet. **Your progress** says how many pages are done and about how long is left, and **Start: …** or **Resume: …** takes you to the next one.

If you have already completed the course, every page is open. Not signed in, your progress is kept only for this visit.

A banner at the top may send you to **Basics** first, or to this course on Hive.
`,
      },
      {
        id: "pages",
        md: `
### On a page
- **All pages** goes back to the list. **Back** and **Next** move one page.
- A page counts as read when you scroll to the bottom. Then **Next** works.
- Recordings play on the page. **Read the transcript: …** shows the words, which a machine wrote out.
- **Quick check**: answer from memory before going on. You see the answer right away. A wrong answer costs nothing: the question comes back later.
- **What would you do?**: tap a choice to see what would happen. Nothing is scored.
`,
      },
      {
        id: "quizzes",
        md: `
### Quizzes
Pick one answer for each question, then tap **Check answers**. You see how many were right. Fix the red ones and check again, as often as you like. **Passed: all correct.** means that quiz is done, and **Next** works.

If it says **Couldn't check. Try again.**, your connection dropped; tap **Check answers** again.
`,
      },
      {
        id: "finish",
        md: `
### Having it counted
When every page is done, **Record your completion of this course** has a button, **Record my completion**. It marks the course done on the account that is signed in, so check your initials (top right) first. [What happens next](help:training.confirmation).
`,
      },
      {
        id: "card",
        md: `
### Pocket card
Where a course has one, **Pocket card: the key points on one page** is at the bottom of its list of pages. Tap it to open it, then **Print the card**.
`,
      },
    ],
    related: ["training.list", "training.confirmation"],
  },
  {
    id: "training.confirmation",
    title: "Record that you finished a course",
    task: TASK,
    screens: ["/training/confirmation/[code]"],
    blocks: [
      {
        id: "records",
        md: `
> Opening this screen records the course **at once**, on the account that is signed in. Check your initials (top right). Not signed in, you are asked to [sign in](help:account.sign-in) and are brought back.
`,
      },
      {
        id: "result",
        md: `
- **Training confirmation** thanking you by name: it is saved. Your checklist on **Home** now shows it done.
- **Almost there: finish … first.** Nothing is recorded yet. **Still to do** names what is left. Tap **Back to the course**, finish it, then record it again.
`,
      },
    ],
    related: ["training.course", "home.checklist"],
  },
  {
    id: "training.game",
    title: "Random Sampling practice game",
    task: TASK,
    screens: ["/training/sampling-game"],
    who: "signed-in",
    blocks: [
      {
        id: "how",
        md: `
Practice only: nothing here is a real sample. Open it from [Training](/training).

1. Choose **Gate** or **Airport** at the top.
2. Read **How to play** and tap **Let's go**.
3. Each turn, choose what you would do, then what you would say, then fill in the paper form. **Hint** helps.
4. **Next vehicle** or **Next passenger** carries on.
`,
      },
      {
        id: "progress",
        md: `
- The bar shows **situations handled**, listed underneath with a tick each. A situation counts when you get it right the first time; otherwise it comes round again.
- Progress saves to your account after each vehicle or passenger. Finishing **Gate** or **Airport** is recorded.
- **Pause** stops for a moment. **Restart** asks **Start over?** and sets your meter back to zero; it cannot be undone.
`,
      },
    ],
    related: ["training.list"],
  },
];
